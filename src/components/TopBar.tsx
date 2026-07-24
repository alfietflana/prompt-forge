import { useRef, useState } from 'react';
import { usePromptStore } from '../store/usePromptStore';
import { useTheme } from '../hooks/useTheme';
import { useClickOutside } from '../hooks/useClickOutside';
import { isDraftEmpty } from '../lib/compose';
import { Icon } from './Icon';

interface Props {
  onNew: () => void;
  onSave: () => void;
  onReset: () => void;
  onImprove: () => void;
}

export function TopBar({ onNew, onSave, onReset, onImprove }: Props) {
  const draft = usePromptStore((s) => s.draft);
  const setTitle = usePromptStore((s) => s.setTitle);
  const view = usePromptStore((s) => s.view);
  const setView = usePromptStore((s) => s.setView);
  const library = usePromptStore((s) => s.library);
  const isDirty = usePromptStore((s) => s.isDirty());
  const isPersisted = usePromptStore((s) => s.isPersisted());

  const { resolved, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);

  const empty = isDraftEmpty(draft);
  const inBuilder = view === 'builder';

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="anvil" size={17} strokeWidth={1.9} />
        </span>
        <span className="brand-name hide-sm">
          <b>Prompt</b>
          <span>Forge</span>
        </span>
      </div>

      <div className="topbar-divider hide-sm" />

      {inBuilder ? (
        <div className="title-field">
          <input
            className="title-input"
            value={draft.title}
            placeholder="Untitled prompt"
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Prompt title"
          />
          {isDirty && !empty && <span className="dirty-dot" title="Unsaved changes" />}
        </div>
      ) : (
        <div className="title-field" />
      )}

      <div className="topbar-actions">
        {inBuilder && (
          <>
            <button
              className="btn btn-ghost btn-sm"
              onClick={onImprove}
              disabled={empty}
              title="Analyse and improve this prompt"
            >
              <Icon name="wand" size={15} />
              <span className="btn-label-sm">Improve</span>
            </button>
            <button className="btn btn-sm" onClick={onNew} title="Start a new prompt">
              <Icon name="plus" size={15} />
              <span className="btn-label-sm">New</span>
            </button>
            <button className="btn btn-primary btn-sm" onClick={onSave} disabled={empty}>
              <Icon name="save" size={15} />
              <span className="btn-label-sm">{isPersisted && !isDirty ? 'Saved' : 'Save'}</span>
            </button>
          </>
        )}

        <div style={{ position: 'relative', display: 'inline-flex' }}>
          <button
            className={`icon-btn ${!inBuilder ? 'is-active' : ''}`}
            onClick={() => setView(inBuilder ? 'library' : 'builder')}
            title={inBuilder ? 'Open library' : 'Back to builder'}
            aria-label={inBuilder ? 'Open library' : 'Back to builder'}
          >
            <Icon name={inBuilder ? 'library' : 'arrow-left'} size={18} />
          </button>
          {inBuilder && library.length > 0 && (
            <span className="nav-badge">{library.length}</span>
          )}
        </div>

        <div className="menu-wrap" ref={menuRef}>
          <button
            className="icon-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More actions"
            aria-expanded={menuOpen}
          >
            <Icon name="more" size={18} />
          </button>
          {menuOpen && (
            <div className="menu" role="menu">
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  toggle();
                }}
              >
                <Icon name={resolved === 'dark' ? 'sun' : 'moon'} size={16} />
                {resolved === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
              {inBuilder && (
                <>
                  <div className="menu-sep" />
                  <button
                    className="menu-item danger"
                    role="menuitem"
                    disabled={empty}
                    onClick={() => {
                      setMenuOpen(false);
                      onReset();
                    }}
                  >
                    <Icon name="reset" size={16} />
                    Clear builder
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
