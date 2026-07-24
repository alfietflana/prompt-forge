import type {
  FactorScore,
  FieldDef,
  PromptDraft,
  QualityReport,
  Suggestion,
} from '../types';
import { getMode } from './modes';
import { extractTokens } from './variables';

// ---------------------------------------------------------------------------
// Quality evaluation.
//
// A deterministic scoring model. Every number is derived from what the user
// actually typed — there is no randomness. The five dimensions are weighted
// into an overall score, and each weak dimension yields a specific, actionable
// suggestion explaining WHY it is weak.
// ---------------------------------------------------------------------------

const VAGUE_WORDS = [
  'good',
  'nice',
  'great',
  'better',
  'best',
  'stuff',
  'things',
  'something',
  'anything',
  'some',
  'a lot',
  'etc',
  'and so on',
  'modern',
  'clean',
  'cool',
  'awesome',
  'amazing',
  'high quality',
  'professional',
];

const ACTION_VERBS = [
  'write',
  'create',
  'build',
  'design',
  'analyze',
  'analyse',
  'summarize',
  'summarise',
  'generate',
  'produce',
  'draft',
  'implement',
  'explain',
  'compare',
  'review',
  'plan',
  'outline',
  'refactor',
  'translate',
  'rewrite',
  'evaluate',
  'investigate',
  'recommend',
  'make',
  'add',
  'fix',
  'improve',
];

function words(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function clean(v: string | undefined): string {
  return (v ?? '').trim();
}

/** Count how many vague filler words appear across the given text. */
function countVague(text: string): number {
  const lower = ` ${text.toLowerCase()} `;
  let n = 0;
  for (const w of VAGUE_WORDS) {
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    const m = lower.match(re);
    if (m) n += m.length;
  }
  return n;
}

function hasActionVerb(text: string): boolean {
  const lower = text.toLowerCase();
  return ACTION_VERBS.some((v) => new RegExp(`\\b${v}\\b`).test(lower));
}

/** Detail signals: numbers, proper nouns, commas (enumeration), specifics. */
function detailSignals(text: string): number {
  let n = 0;
  if (/\d/.test(text)) n += 1;
  if (/[A-Z][a-z]{2,}/.test(text.replace(/^\W*\w/, ''))) n += 1; // an interior capitalised word
  if ((text.match(/,/g) || []).length >= 2) n += 1;
  return n;
}

/** A 0..1 curve over word count, saturating near `ideal`. */
function depth(wordCount: number, ideal: number): number {
  if (wordCount <= 0) return 0;
  return Math.min(1, wordCount / ideal);
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

// --- Per-dimension scorers -------------------------------------------------

function collect(fields: FieldDef[], values: Record<string, string>, factor: string): string {
  return fields
    .filter((f) => f.factor === factor)
    .map((f) => clean(values[f.id]))
    .filter(Boolean)
    .join('\n');
}

function scoreObjective(text: string): { score: number; detail: string } {
  if (!text) return { score: 0, detail: 'No task or objective set yet.' };
  const w = words(text);
  const vague = countVague(text);
  let s = 34; // credit for stating an objective at all
  s += depth(w, 16) * 42; // reward a specific, described objective
  if (hasActionVerb(text)) s += 20;
  s -= vague * 8; // vague phrasing undercuts clarity
  const score = clamp(s);
  let detail: string;
  if (w <= 3) detail = 'The objective is very short — the model has to guess the specifics.';
  else if (!hasActionVerb(text)) detail = 'The objective reads more like a topic than a clear instruction.';
  else if (score >= 75) detail = 'Clear, specific objective with a concrete action.';
  else detail = 'The objective is stated but could be more specific about the desired outcome.';
  return { score, detail };
}

function scoreContext(text: string): { score: number; detail: string } {
  if (!text) return { score: 0, detail: 'No background or context provided.' };
  const w = words(text);
  let s = 24 + depth(w, 34) * 58 + detailSignals(text) * 6;
  const score = clamp(s);
  const detail =
    score >= 70
      ? 'Rich context — the model understands the situation.'
      : 'Some context is present; more specifics (numbers, constraints, current state) would help.';
  return { score, detail };
}

function scoreConstraints(text: string): { score: number; detail: string } {
  if (!text) return { score: 0, detail: 'No requirements or constraints given.' };
  const items = text.split('\n').map((l) => l.trim()).filter(Boolean).length;
  let s = 35 + Math.min(items, 5) * 13;
  const score = clamp(s);
  const detail =
    items >= 3
      ? `${items} explicit requirements/constraints — good guardrails.`
      : 'A couple of requirements are set; more explicit must-haves reduce ambiguity.';
  return { score, detail };
}

function scoreOutput(text: string): { score: number; detail: string } {
  if (!text) return { score: 0, detail: 'The desired output format is not specified.' };
  const w = words(text);
  const s = clamp(44 + depth(w, 12) * 54);
  const detail =
    s >= 70
      ? 'The output format is well defined.'
      : 'An output format is given; describing structure more precisely helps.';
  return { score: s, detail };
}

function scoreSpecificity(
  fields: FieldDef[],
  values: Record<string, string>,
): { score: number; detail: string } {
  const allText = fields.map((f) => clean(values[f.id])).filter(Boolean).join('\n');
  if (!allText) return { score: 0, detail: 'Nothing entered yet.' };

  const filled = fields.filter((f) => clean(values[f.id])).length;
  const totalWords = words(allText);
  const vague = countVague(allText);
  const signals = detailSignals(allText);

  const coverage = Math.min(1, filled / Math.max(3, Math.ceil(fields.length * 0.6)));
  const wordDepth = depth(totalWords, 120);
  const concrete = Math.min(1, signals / 3);

  let s = coverage * 40 + wordDepth * 38 + concrete * 22;
  s -= vague * 6;
  const score = clamp(s);

  let detail: string;
  if (vague >= 2) detail = 'Several vague words weaken specificity — swap them for concrete detail.';
  else if (totalWords < 25) detail = 'The prompt is thin overall; more detail sharpens the result.';
  else if (score >= 75) detail = 'Detailed and concrete across multiple fields.';
  else detail = 'Reasonable detail; a few more specifics would push this higher.';
  return { score, detail };
}

// --- Suggestions -----------------------------------------------------------

function buildSuggestions(
  draft: PromptDraft,
  factors: FactorScore[],
  finalText: string,
): Suggestion[] {
  const out: Suggestion[] = [];
  const by = (k: string) => factors.find((f) => f.key === k)!;
  const mode = getMode(draft.mode);
  const allText = mode.fields.map((f) => clean(draft.values[f.id])).filter(Boolean).join('\n');

  if (by('objective').score < 55) {
    out.push({
      id: 'obj',
      factor: 'objective',
      severity: 'high',
      message:
        'Sharpen the objective. State the concrete outcome you want and start it with an action ("write", "analyze", "build"), not just a topic.',
    });
  }
  if (by('context').score < 45) {
    out.push({
      id: 'ctx',
      factor: 'context',
      severity: 'high',
      message:
        'Add context. Explain the situation, what already exists, and why it matters — the model can’t infer specifics you leave out.',
    });
  }
  if (by('constraints').score < 45) {
    out.push({
      id: 'con',
      factor: 'constraints',
      severity: 'medium',
      message: 'Add a few explicit requirements or constraints so the result stays on-target.',
    });
  }
  if (by('output').score < 45) {
    out.push({
      id: 'out',
      factor: 'output',
      severity: 'medium',
      message: 'Describe the output format — structure, length, and sections — so the response comes back usable.',
    });
  }

  const vague = countVague(allText);
  if (vague >= 2) {
    out.push({
      id: 'vague',
      factor: 'specificity',
      severity: 'medium',
      message: `Replace vague words (e.g. "good", "modern", "professional") with concrete detail — ${vague} were found.`,
    });
  }

  if (extractTokens(finalText).length === 0 && words(finalText) > 12) {
    out.push({
      id: 'vars',
      factor: 'variables',
      severity: 'low',
      message:
        'Consider adding a reusable variable (like (PRODUCT) or (AUDIENCE)) so you can reuse this prompt with different inputs.',
    });
  }

  return out;
}

const WEIGHTS = {
  objective: 0.27,
  context: 0.2,
  specificity: 0.22,
  constraints: 0.16,
  output: 0.15,
} as const;

function band(overall: number): QualityReport['band'] {
  if (overall >= 80) return 'strong';
  if (overall >= 60) return 'good';
  if (overall >= 38) return 'fair';
  return 'weak';
}

/** Evaluate a draft into a full quality report. */
export function evaluate(draft: PromptDraft, finalText: string): QualityReport {
  const mode = getMode(draft.mode);
  const f = mode.fields;
  const v = draft.values;

  const objective = scoreObjective(collect(f, v, 'objective'));
  const context = scoreContext(collect(f, v, 'context'));
  const constraints = scoreConstraints(collect(f, v, 'constraints'));
  const output = scoreOutput(collect(f, v, 'output'));
  const specificity = scoreSpecificity(f, v);

  const factors: FactorScore[] = [
    { key: 'objective', label: 'Objective clarity', score: objective.score, weight: WEIGHTS.objective, detail: objective.detail },
    { key: 'context', label: 'Context', score: context.score, weight: WEIGHTS.context, detail: context.detail },
    { key: 'specificity', label: 'Specificity', score: specificity.score, weight: WEIGHTS.specificity, detail: specificity.detail },
    { key: 'constraints', label: 'Constraints', score: constraints.score, weight: WEIGHTS.constraints, detail: constraints.detail },
    { key: 'output', label: 'Output clarity', score: output.score, weight: WEIGHTS.output, detail: output.detail },
  ];

  const overall = clamp(factors.reduce((sum, fac) => sum + fac.score * fac.weight, 0));
  const suggestions = buildSuggestions(draft, factors, finalText);

  return {
    overall,
    band: band(overall),
    factors,
    suggestions,
    wordCount: words(finalText),
  };
}
