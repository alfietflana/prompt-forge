// ---------------------------------------------------------------------------
// Core domain types shared across the app.
// ---------------------------------------------------------------------------

export type ModeId =
  | 'general'
  | 'image'
  | 'coding'
  | 'marketing'
  | 'research'
  | 'writing'
  | 'saas';

/**
 * Which quality dimension a field feeds. `null` means the field only
 * contributes to global specificity, not to a dedicated dimension.
 */
export type QualityFactor =
  | 'objective'
  | 'context'
  | 'audience'
  | 'constraints'
  | 'output'
  | null;

/**
 * How a filled field is turned into a fragment of the finished prompt.
 * - `identity`  → leading "You are …" style sentence
 * - `directive` → the main instruction ("Your task is to …")
 * - `audience`  → "This is written for …"
 * - `tone`      → trailing "Write in a … tone." sentence
 * - `context`   → a headed paragraph block
 * - `block`     → a headed free-form block (uses `heading`)
 * - `list`      → a headed bullet list (input split on newlines)
 * - `inline`    → mode-specific, handled by a custom composer (e.g. images)
 */
export type ProseRole =
  | 'identity'
  | 'directive'
  | 'audience'
  | 'tone'
  | 'context'
  | 'block'
  | 'list'
  | 'inline';

export type FieldType = 'short' | 'long' | 'list';

export interface FieldDef {
  id: string;
  label: string;
  placeholder: string;
  /** Short helper shown under the label. */
  hint?: string;
  /** A concrete example the user can insert with one click. */
  example?: string;
  type: FieldType;
  role: ProseRole;
  /** Heading used when role is `block`/`context`/`list`. */
  heading?: string;
  /** Ordering within the composed prompt. */
  order: number;
  /** Which quality dimension this field feeds. */
  factor: QualityFactor;
}

export interface ModeDef {
  id: ModeId;
  label: string;
  tagline: string;
  /** Single glyph key rendered by the Icon component. */
  icon: string;
  fields: FieldDef[];
}

export interface Variable {
  id: string;
  /** Normalised token name, e.g. TARGET_AUDIENCE. */
  name: string;
  description?: string;
}

export interface PromptDraft {
  id: string;
  title: string;
  mode: ModeId;
  /** field id → value */
  values: Record<string, string>;
  variables: Variable[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedPrompt extends PromptDraft {
  favorite: boolean;
  savedAt: number;
}

// --- Quality model --------------------------------------------------------

export interface FactorScore {
  key: 'objective' | 'context' | 'specificity' | 'constraints' | 'output';
  label: string;
  score: number; // 0..100
  weight: number;
  detail: string;
}

export interface Suggestion {
  id: string;
  factor: FactorScore['key'] | 'variables' | 'general';
  severity: 'high' | 'medium' | 'low';
  message: string;
}

export interface QualityReport {
  overall: number; // 0..100
  band: 'weak' | 'fair' | 'good' | 'strong';
  factors: FactorScore[];
  suggestions: Suggestion[];
  wordCount: number;
}
