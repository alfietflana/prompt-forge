import type { FieldDef, PromptDraft, Variable } from '../types';
import { getMode } from './modes';
import { makeVariable, normalizeVarName } from './variables';

// ---------------------------------------------------------------------------
// "Improve Prompt" — done honestly, locally, with no AI request.
//
// This never invents facts. It can only make safe, mechanical improvements
// (tidy list formatting) and can insert clearly-labelled placeholder variables
// for important information the user has left blank. Everything else is surfaced
// as advice for the user to act on — not silently rewritten.
// ---------------------------------------------------------------------------

export type ImproveKind = 'placeholder' | 'format' | 'advisory';

export interface ImproveAction {
  id: string;
  kind: ImproveKind;
  title: string;
  detail: string;
  /** Only applicable actions carry an `apply`. Advisories are informational. */
  apply?: (draft: PromptDraft) => Partial<PromptDraft>;
}

const clean = (v?: string) => (v ?? '').trim();
const isEmpty = (v?: string) => clean(v).length === 0;

/** Fields whose absence most hurts a prompt, and a placeholder to offer. */
const KEY_FIELD_PLACEHOLDERS: Record<string, { token: string; label: string }> = {
  audience: { token: 'TARGET_AUDIENCE', label: 'target audience' },
  users: { token: 'TARGET_USERS', label: 'target users' },
  context: { token: 'CONTEXT', label: 'context' },
  outputFormat: { token: 'OUTPUT_FORMAT', label: 'output format' },
  output: { token: 'EXPECTED_OUTPUT', label: 'expected output' },
};

function alreadyMultiLine(v: string): boolean {
  return v.includes('\n');
}

/** A run-on list field with sentence separators but no line breaks. */
function looksLikeUnsplitList(field: FieldDef, value: string): boolean {
  if (field.type !== 'list') return false;
  if (alreadyMultiLine(value)) return false;
  return /[,;]| and /i.test(value) && value.split(/[,;]| and /i).filter((s) => s.trim()).length >= 2;
}

function splitToLines(value: string): string {
  return value
    .split(/[,;]|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n');
}

function ensureVariable(vars: Variable[], token: string, description: string): Variable[] {
  const name = normalizeVarName(token);
  if (vars.some((v) => v.name === name)) return vars;
  return [...vars, makeVariable(name, description)];
}

/** Analyse a draft and return a set of concrete improvement actions. */
export function analyzeImprovements(draft: PromptDraft): ImproveAction[] {
  const mode = getMode(draft.mode);
  const actions: ImproveAction[] = [];

  // 1. Tidy run-on list fields into one-item-per-line (safe, no invention).
  for (const field of mode.fields) {
    const value = clean(draft.values[field.id]);
    if (looksLikeUnsplitList(field, value)) {
      actions.push({
        id: `fmt_${field.id}`,
        kind: 'format',
        title: `Split "${field.label}" into a clean list`,
        detail: 'Turns a run-on line into one item per line, so each becomes its own bullet.',
        apply: (d) => ({
          values: { ...d.values, [field.id]: splitToLines(value) },
        }),
      });
    }
  }

  // 2. Offer labelled placeholders for important empty fields.
  for (const field of mode.fields) {
    const spec = KEY_FIELD_PLACEHOLDERS[field.id];
    if (!spec) continue;
    if (!isEmpty(draft.values[field.id])) continue;
    actions.push({
      id: `ph_${field.id}`,
      kind: 'placeholder',
      title: `Add a placeholder for ${spec.label}`,
      detail: `Inserts (${spec.token}) into "${field.label}" and registers it as a variable — a clear reminder to fill it in, without inventing anything.`,
      apply: (d) => ({
        values: { ...d.values, [field.id]: `(${spec.token})` },
        variables: ensureVariable(d.variables, spec.token, `The ${spec.label} for this prompt`),
      }),
    });
  }

  // 3. Advisories — surfaced, never auto-applied, because acting on them would
  //    require inventing facts only the user knows.
  const objectiveField = mode.fields.find((f) => f.factor === 'objective');
  if (objectiveField) {
    const val = clean(draft.values[objectiveField.id]);
    if (val && val.split(/\s+/).length <= 4) {
      actions.push({
        id: 'adv_objective',
        kind: 'advisory',
        title: 'Expand the objective',
        detail: `"${val}" is very brief. Add the concrete outcome you want — what "done" looks like — so the model isn’t guessing.`,
      });
    }
  }

  const hasConstraints = mode.fields
    .filter((f) => f.factor === 'constraints')
    .some((f) => !isEmpty(draft.values[f.id]));
  if (!hasConstraints) {
    actions.push({
      id: 'adv_constraints',
      kind: 'advisory',
      title: 'Add at least one constraint',
      detail: 'Even one boundary (length, what to avoid, a hard requirement) meaningfully sharpens the result.',
    });
  }

  return actions;
}
