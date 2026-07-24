import type { Variable } from '../types';
import { uid } from './id';

// ---------------------------------------------------------------------------
// Prompt variables — reusable placeholders like (PRODUCT) or (TARGET_AUDIENCE)
// that a user fills in before running the finished prompt.
// ---------------------------------------------------------------------------

// A variable token: uppercase letters/digits/underscore, 2+ chars, in parens.
const TOKEN_RE = /\(([A-Z0-9][A-Z0-9_]*)\)/g;

/** Normalise a raw name into a token, e.g. "target audience" → TARGET_AUDIENCE. */
export function normalizeVarName(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function makeVariable(rawName: string, description = ''): Variable {
  return { id: uid('v_'), name: normalizeVarName(rawName), description: description.trim() };
}

/** All distinct variable names actually present in the text, in order. */
export function extractTokens(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of text.matchAll(TOKEN_RE)) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out;
}

export interface Segment {
  text: string;
  isVar: boolean;
}

/** Split text into plain and variable segments for highlighted rendering. */
export function segmentText(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ text: text.slice(last, start), isVar: false });
    segments.push({ text: match[0], isVar: true });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), isVar: false });
  return segments;
}

/**
 * Reconcile declared variables against what's used in the finished prompt.
 * Returns declared variables plus any used-but-undeclared tokens (as "loose"),
 * and the names that are declared but never used.
 */
export function reconcileVariables(
  declared: Variable[],
  usedNames: string[],
): { active: Variable[]; loose: string[]; unused: string[] } {
  const declaredByName = new Map(declared.map((v) => [v.name, v]));
  const usedSet = new Set(usedNames);

  const active: Variable[] = [];
  const loose: string[] = [];

  for (const name of usedNames) {
    const found = declaredByName.get(name);
    if (found) active.push(found);
    else loose.push(name);
  }

  const unused = declared.filter((v) => !usedSet.has(v.name)).map((v) => v.name);
  return { active, loose, unused };
}
