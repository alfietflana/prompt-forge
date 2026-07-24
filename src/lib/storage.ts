import type { PromptDraft, SavedPrompt } from '../types';

// ---------------------------------------------------------------------------
// Local persistence. No backend is configured, so we persist to localStorage
// under versioned keys. All access is guarded so the app degrades gracefully
// if storage is unavailable (private mode, quota, disabled).
// ---------------------------------------------------------------------------

const LIBRARY_KEY = 'promptforge.library.v1';
const DRAFT_KEY = 'promptforge.draft.v1';
const THEME_KEY = 'promptforge.theme';

export type ThemePref = 'light' | 'dark' | 'system';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — non-fatal */
  }
}

export function loadLibrary(): SavedPrompt[] {
  const raw = safeGet(LIBRARY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.mode === 'string')
      .map((p) => ({
        favorite: false,
        savedAt: typeof p.savedAt === 'number' ? p.savedAt : Date.now(),
        title: typeof p.title === 'string' ? p.title : '',
        values: p.values && typeof p.values === 'object' ? p.values : {},
        variables: Array.isArray(p.variables) ? p.variables : [],
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
        ...p,
      })) as SavedPrompt[];
  } catch {
    return [];
  }
}

export function saveLibrary(library: SavedPrompt[]): void {
  safeSet(LIBRARY_KEY, JSON.stringify(library));
}

/** Coerce a parsed object into a well-formed draft, tolerating partial data. */
function coerceDraft(input: unknown): PromptDraft | null {
  if (!input || typeof input !== 'object') return null;
  const d = input as Partial<PromptDraft>;
  if (typeof d.id !== 'string' || typeof d.mode !== 'string') return null;
  return {
    id: d.id,
    title: typeof d.title === 'string' ? d.title : '',
    mode: d.mode,
    values: d.values && typeof d.values === 'object' ? d.values : {},
    variables: Array.isArray(d.variables) ? d.variables : [],
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : Date.now(),
  };
}

export function loadDraft(): PromptDraft | null {
  const raw = safeGet(DRAFT_KEY);
  if (!raw) return null;
  try {
    return coerceDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveDraft(draft: PromptDraft): void {
  safeSet(DRAFT_KEY, JSON.stringify(draft));
}

export function loadTheme(): ThemePref {
  const raw = safeGet(THEME_KEY);
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export function saveTheme(pref: ThemePref): void {
  safeSet(THEME_KEY, pref);
}
