import { useMemo, useState } from 'react';
import { usePromptStore, draftTitle } from '../store/usePromptStore';
import { getMode } from '../lib/modes';
import { composePrompt } from '../lib/compose';
import { evaluate } from '../lib/quality';
import { confirm } from '../hooks/useConfirm';
import { toast } from '../hooks/useToast';
import type { SavedPrompt } from '../types';
import { Icon, type IconName } from './Icon';

type Filter = 'all' | 'favorites';

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}

function scoreColor(score: number): string {
  if (score >= 75) return 'var(--strong)';
  if (score >= 55) return 'var(--good)';
  if (score >= 35) return 'var(--fair)';
  return 'var(--weak)';
}

export function Library() {
  const library = usePromptStore((s) => s.library);
  const loadIntoBuilder = usePromptStore((s) => s.loadIntoBuilder);
  const toggleFavorite = usePromptStore((s) => s.toggleFavorite);
  const duplicatePrompt = usePromptStore((s) => s.duplicatePrompt);
  const deletePrompt = usePromptStore((s) => s.deletePrompt);
  const setView = usePromptStore((s) => s.setView);
  const isDirty = usePromptStore((s) => s.isDirty());
  const currentDraft = usePromptStore((s) => s.draft);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const enriched = useMemo(() => {
    return library.map((p) => {
      const text = composePrompt(p);
      return { prompt: p, text, score: evaluate(p, text).overall };
    });
  }, [library]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched
      .filter(({ prompt, text }) => {
        if (filter === 'favorites' && !prompt.favorite) return false;
        if (!q) return true;
        return (
          draftTitle(prompt).toLowerCase().includes(q) ||
          text.toLowerCase().includes(q) ||
          getMode(prompt.mode).label.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.prompt.favorite) - Number(a.prompt.favorite) || b.prompt.savedAt - a.prompt.savedAt);
  }, [enriched, query, filter]);

  const openPrompt = async (saved: SavedPrompt) => {
    const editingSame = currentDraft.id === saved.id;
    if (isDirty && !editingSame && currentDraft.id !== saved.id) {
      const hasContent = Object.values(currentDraft.values).some((v) => v.trim());
      if (hasContent) {
        const ok = await confirm({
          title: 'Discard unsaved changes?',
          message: 'Your current builder has unsaved changes. Opening this prompt will replace them.',
          confirmLabel: 'Open anyway',
          danger: true,
        });
        if (!ok) return;
      }
    }
    loadIntoBuilder(saved);
  };

  const remove = async (saved: SavedPrompt) => {
    const ok = await confirm({
      title: 'Delete prompt?',
      message: `"${draftTitle(saved)}" will be permanently removed. This can’t be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) {
      deletePrompt(saved.id);
      toast('Prompt deleted');
    }
  };

  const favCount = library.filter((p) => p.favorite).length;

  return (
    <div className="library">
      <div className="library-inner">
        <div className="library-top">
          <div>
            <h1>Prompt Library</h1>
            <p>
              {library.length === 0
                ? 'Saved prompts live here — stored locally in your browser.'
                : `${library.length} saved ${library.length === 1 ? 'prompt' : 'prompts'}${
                    favCount ? ` · ${favCount} favourite${favCount === 1 ? '' : 's'}` : ''
                  }`}
            </p>
          </div>
          <div className="library-tools">
            <div className="search-box">
              <Icon name="search" size={15} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search prompts…"
                aria-label="Search prompts"
              />
            </div>
            <div className="filter-tabs">
              <button
                className={`tab ${filter === 'all' ? 'is-active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              <button
                className={`tab ${filter === 'favorites' ? 'is-active' : ''}`}
                onClick={() => setFilter('favorites')}
              >
                Favourites
              </button>
            </div>
          </div>
        </div>

        {library.length === 0 ? (
          <div className="empty" style={{ minHeight: 320 }}>
            <div className="empty-icon">
              <Icon name="library" size={22} />
            </div>
            <h3>No saved prompts yet</h3>
            <p>Build a prompt and hit Save — it’ll appear here, ready to reopen, duplicate or refine.</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setView('builder')}>
              <Icon name="plus" size={15} /> Build a prompt
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty" style={{ minHeight: 240 }}>
            <div className="empty-icon">
              <Icon name="search" size={20} />
            </div>
            <h3>No matches</h3>
            <p>
              {filter === 'favorites'
                ? 'No favourites match your search. Star a prompt to keep it close.'
                : 'Nothing matches that search. Try different words.'}
            </p>
          </div>
        ) : (
          <div className="card-grid">
            {filtered.map(({ prompt, text, score }) => (
              <article className="prompt-card" key={prompt.id}>
                <div
                  className="prompt-card-body"
                  onClick={() => openPrompt(prompt)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openPrompt(prompt);
                    }
                  }}
                >
                  <div className="prompt-card-top">
                    <span className="mode-tag">
                      <Icon name={getMode(prompt.mode).icon as IconName} size={12} />
                      {getMode(prompt.mode).label}
                    </span>
                  </div>
                  <h4>{draftTitle(prompt)}</h4>
                  <div className="prompt-card-preview">
                    {text.trim() || 'Empty prompt — reopen to add content.'}
                  </div>
                </div>
                <div className="prompt-card-foot">
                  <div className="prompt-card-meta">
                    <span className="mini-score" style={{ color: scoreColor(score) }}>
                      {score}
                    </span>
                    <span>·</span>
                    <span>{relativeTime(prompt.savedAt)}</span>
                  </div>
                  <div className="card-actions">
                    <button
                      className={`card-icon-btn ${prompt.favorite ? 'fav' : ''}`}
                      onClick={() => toggleFavorite(prompt.id)}
                      title={prompt.favorite ? 'Unfavourite' : 'Favourite'}
                      aria-label={prompt.favorite ? 'Unfavourite' : 'Favourite'}
                    >
                      <Icon name={prompt.favorite ? 'star-filled' : 'star'} size={16} />
                    </button>
                    <button
                      className="card-icon-btn"
                      onClick={() => openPrompt(prompt)}
                      title="Open in builder"
                      aria-label="Open in builder"
                    >
                      <Icon name="open" size={15} />
                    </button>
                    <button
                      className="card-icon-btn"
                      onClick={() => {
                        duplicatePrompt(prompt.id);
                        toast('Prompt duplicated', 'success');
                      }}
                      title="Duplicate"
                      aria-label="Duplicate"
                    >
                      <Icon name="copy" size={15} />
                    </button>
                    <button
                      className="card-icon-btn danger"
                      onClick={() => remove(prompt)}
                      title="Delete"
                      aria-label="Delete"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
