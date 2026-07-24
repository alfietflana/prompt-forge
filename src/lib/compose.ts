import type { FieldDef, PromptDraft } from '../types';
import { getMode } from './modes';

// ---------------------------------------------------------------------------
// Prompt composition.
//
// Turns the structured builder inputs into a coherent, natural-reading prompt.
// Empty fields are omitted entirely. Rather than dumping "ROLE: … TASK: …",
// leading fields become real sentences and heavier fields (context,
// requirements, output) become conventionally-headed blocks the way a
// well-written prompt actually looks.
// ---------------------------------------------------------------------------

function clean(v: string | undefined): string {
  return (v ?? '').trim();
}

function has(v: string | undefined): boolean {
  return clean(v).length > 0;
}

/** Lowercase the first character only (for embedding a fragment mid-sentence). */
function lcFirst(s: string): string {
  return s ? s[0].toLowerCase() + s.slice(1) : s;
}

/** Ensure a sentence ends with terminal punctuation. */
function endSentence(s: string): string {
  const t = s.trim();
  if (!t) return t;
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}

/** Normalise a directive so it reads after "Your task is to …". */
function asDirectiveTail(v: string): string {
  let t = lcFirst(v.trim());
  t = t.replace(/^to\s+/i, ''); // avoid "to to"
  return t;
}

function toBullets(v: string): string[] {
  return v
    .split('\n')
    .map((line) => line.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
}

// --- Standard prose composer (general, coding, marketing, …) ---------------

function composeProse(fields: FieldDef[], values: Record<string, string>): string {
  const filled = fields
    .filter((f) => has(values[f.id]))
    .sort((a, b) => a.order - b.order);

  const lead: string[] = [];
  const blocks: string[] = [];
  let toneSentence = '';

  for (const f of filled) {
    const value = clean(values[f.id]);
    switch (f.role) {
      case 'identity':
        lead.push(endSentence(`You are ${value}`));
        break;
      case 'directive':
        // If a role established a persona, phrase the task as an instruction to it.
        if (lead.length > 0) {
          lead.push(endSentence(`Your task is to ${asDirectiveTail(value)}`));
        } else {
          lead.push(endSentence(value));
        }
        break;
      case 'audience':
        lead.push(endSentence(`This is written for ${lcFirst(value)}`));
        break;
      case 'tone':
        toneSentence = endSentence(`Write in a ${lcFirst(value)} tone`);
        break;
      case 'context':
      case 'block': {
        const heading = f.heading ?? f.label;
        blocks.push(`${heading}:\n${value}`);
        break;
      }
      case 'list': {
        const bullets = toBullets(value);
        if (bullets.length === 0) break;
        const heading = f.heading ?? f.label;
        blocks.push(`${heading}:\n${bullets.map((b) => `- ${b}`).join('\n')}`);
        break;
      }
      default:
        break;
    }
  }

  const parts: string[] = [];
  if (lead.length) parts.push(lead.join(' '));
  parts.push(...blocks);
  if (toneSentence) parts.push(toneSentence);

  return parts.join('\n\n').trim();
}

// --- Image composer --------------------------------------------------------
// Image models respond best to a dense descriptive phrase, not prose sentences.

function composeImage(values: Record<string, string>): string {
  const phrase: string[] = [];
  const push = (id: string) => {
    if (has(values[id])) phrase.push(clean(values[id]));
  };

  push('subject');
  push('composition');
  push('style');
  push('lighting');
  push('environment');
  push('mood');
  push('palette');
  push('camera');

  let out = phrase.join(', ');

  if (has(values.aspectRatio)) {
    out += `${out ? ' ' : ''}--ar ${clean(values.aspectRatio)}`;
  }
  if (has(values.exclusions)) {
    const excl = toBullets(values.exclusions).join(', ') || clean(values.exclusions);
    out += `${out ? '\n\n' : ''}Avoid: ${excl}.`;
  }

  return out.trim();
}

/** Build the finished prompt text for a draft. */
export function composePrompt(draft: Pick<PromptDraft, 'mode' | 'values'>): string {
  const mode = getMode(draft.mode);
  if (mode.id === 'image') return composeImage(draft.values);
  return composeProse(mode.fields, draft.values);
}

/** True when a draft has no meaningful content yet. */
export function isDraftEmpty(draft: Pick<PromptDraft, 'values'>): boolean {
  return !Object.values(draft.values).some((v) => has(v));
}
