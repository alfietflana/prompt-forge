import { create } from 'zustand';
import type { ModeId, PromptDraft, SavedPrompt, Variable } from '../types';
import { getMode } from '../lib/modes';
import { uid } from '../lib/id';
import {
  loadDraft,
  loadLibrary,
  saveDraft,
  saveLibrary,
} from '../lib/storage';

// ---------------------------------------------------------------------------
// Application state. The store owns the working draft, the saved library, and
// the coarse view flags. It delegates all prompt logic to the lib/ modules and
// syncs to localStorage on every meaningful change.
// ---------------------------------------------------------------------------

export type View = 'builder' | 'library';

function newDraft(mode: ModeId = 'general'): PromptDraft {
  const now = Date.now();
  return {
    id: uid('p_'),
    title: '',
    mode,
    values: {},
    variables: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Stable snapshot used to detect unsaved changes. */
function snapshot(draft: PromptDraft): string {
  return JSON.stringify({ mode: draft.mode, title: draft.title, values: draft.values, variables: draft.variables });
}

function firstFilledLine(draft: PromptDraft): string {
  const mode = getMode(draft.mode);
  const primary = mode.fields.find((f) => f.factor === 'objective') ?? mode.fields[0];
  const val = (draft.values[primary.id] ?? '').trim();
  return val.split('\n')[0].slice(0, 60);
}

/** A sensible display title even when the user hasn't named the prompt. */
export function draftTitle(draft: PromptDraft): string {
  const t = draft.title.trim();
  if (t) return t;
  const line = firstFilledLine(draft);
  return line || 'Untitled prompt';
}

interface StoreState {
  draft: PromptDraft;
  library: SavedPrompt[];
  view: View;
  /** Snapshot of the draft as last saved, for dirty detection. */
  savedSnapshot: string | null;

  // derived
  isDirty: () => boolean;
  isPersisted: () => boolean;

  // draft mutations
  setMode: (mode: ModeId) => void;
  setValue: (fieldId: string, value: string) => void;
  setTitle: (title: string) => void;

  // variables
  addVariable: (v: Variable) => void;
  updateVariable: (id: string, patch: Partial<Variable>) => void;
  removeVariable: (id: string) => void;

  // improve
  applyDraftPatch: (patch: Partial<PromptDraft>) => void;

  // lifecycle
  newPrompt: (mode?: ModeId) => void;
  resetBuilder: () => void;
  loadIntoBuilder: (saved: SavedPrompt) => void;

  // library
  saveCurrent: () => SavedPrompt;
  duplicatePrompt: (id: string) => void;
  deletePrompt: (id: string) => void;
  toggleFavorite: (id: string) => void;

  setView: (view: View) => void;
}

function touch(draft: PromptDraft): PromptDraft {
  return { ...draft, updatedAt: Date.now() };
}

export const usePromptStore = create<StoreState>((set, get) => {
  const persisted = loadDraft();
  const initialDraft = persisted ?? newDraft();

  return {
    draft: initialDraft,
    library: loadLibrary(),
    view: 'builder',
    savedSnapshot: null,

    isDirty: () => {
      const { draft, savedSnapshot } = get();
      const empty = !Object.values(draft.values).some((v) => v.trim());
      if (empty && !savedSnapshot) return false;
      return snapshot(draft) !== savedSnapshot;
    },
    isPersisted: () => {
      const { draft, library } = get();
      return library.some((p) => p.id === draft.id);
    },

    setMode: (mode) =>
      set((s) => {
        const next = touch({ ...s.draft, mode });
        saveDraft(next);
        return { draft: next };
      }),

    setValue: (fieldId, value) =>
      set((s) => {
        const next = touch({ ...s.draft, values: { ...s.draft.values, [fieldId]: value } });
        saveDraft(next);
        return { draft: next };
      }),

    setTitle: (title) =>
      set((s) => {
        const next = touch({ ...s.draft, title });
        saveDraft(next);
        return { draft: next };
      }),

    addVariable: (v) =>
      set((s) => {
        if (s.draft.variables.some((x) => x.name === v.name)) return {};
        const next = touch({ ...s.draft, variables: [...s.draft.variables, v] });
        saveDraft(next);
        return { draft: next };
      }),

    updateVariable: (id, patch) =>
      set((s) => {
        const next = touch({
          ...s.draft,
          variables: s.draft.variables.map((v) => (v.id === id ? { ...v, ...patch } : v)),
        });
        saveDraft(next);
        return { draft: next };
      }),

    removeVariable: (id) =>
      set((s) => {
        const next = touch({ ...s.draft, variables: s.draft.variables.filter((v) => v.id !== id) });
        saveDraft(next);
        return { draft: next };
      }),

    applyDraftPatch: (patch) =>
      set((s) => {
        const next = touch({ ...s.draft, ...patch });
        saveDraft(next);
        return { draft: next };
      }),

    newPrompt: (mode) =>
      set((s) => {
        const next = newDraft(mode ?? s.draft.mode);
        saveDraft(next);
        return { draft: next, savedSnapshot: null, view: 'builder' };
      }),

    resetBuilder: () =>
      set((s) => {
        const next = newDraft(s.draft.mode);
        saveDraft(next);
        return { draft: next, savedSnapshot: null };
      }),

    loadIntoBuilder: (saved) =>
      set(() => {
        const draft: PromptDraft = {
          id: saved.id,
          title: saved.title,
          mode: saved.mode,
          values: { ...saved.values },
          variables: saved.variables.map((v) => ({ ...v })),
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        };
        saveDraft(draft);
        return { draft, savedSnapshot: snapshot(draft), view: 'builder' };
      }),

    saveCurrent: () => {
      const { draft, library } = get();
      const existing = library.find((p) => p.id === draft.id);
      const now = Date.now();
      const saved: SavedPrompt = {
        ...draft,
        title: draftTitle(draft),
        favorite: existing?.favorite ?? false,
        savedAt: now,
        updatedAt: now,
        createdAt: existing?.createdAt ?? draft.createdAt,
      };
      const nextLibrary = existing
        ? library.map((p) => (p.id === saved.id ? saved : p))
        : [saved, ...library];
      saveLibrary(nextLibrary);
      const nextDraft = { ...draft, title: saved.title };
      saveDraft(nextDraft);
      set({ library: nextLibrary, draft: nextDraft, savedSnapshot: snapshot(nextDraft) });
      return saved;
    },

    duplicatePrompt: (id) =>
      set((s) => {
        const src = s.library.find((p) => p.id === id);
        if (!src) return {};
        const now = Date.now();
        const copy: SavedPrompt = {
          ...src,
          id: uid('p_'),
          title: `${draftTitle(src)} (copy)`,
          favorite: false,
          createdAt: now,
          updatedAt: now,
          savedAt: now,
          variables: src.variables.map((v) => ({ ...v, id: uid('v_') })),
          values: { ...src.values },
        };
        const nextLibrary = [copy, ...s.library];
        saveLibrary(nextLibrary);
        return { library: nextLibrary };
      }),

    deletePrompt: (id) =>
      set((s) => {
        const nextLibrary = s.library.filter((p) => p.id !== id);
        saveLibrary(nextLibrary);
        return { library: nextLibrary };
      }),

    toggleFavorite: (id) =>
      set((s) => {
        const nextLibrary = s.library.map((p) =>
          p.id === id ? { ...p, favorite: !p.favorite } : p,
        );
        saveLibrary(nextLibrary);
        return { library: nextLibrary };
      }),

    setView: (view) => set({ view }),
  };
});
