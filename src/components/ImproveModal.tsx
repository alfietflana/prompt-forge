import { useEffect, useMemo, useState } from 'react';
import { usePromptStore } from '../store/usePromptStore';
import { analyzeImprovements, type ImproveAction } from '../lib/improve';
import { toast } from '../hooks/useToast';
import { Icon } from './Icon';

interface Props {
  onClose: () => void;
}

export function ImproveModal({ onClose }: Props) {
  const draft = usePromptStore((s) => s.draft);
  const applyDraftPatch = usePromptStore((s) => s.applyDraftPatch);
  const [applied, setApplied] = useState<Set<string>>(new Set());

  const actions = useMemo(() => analyzeImprovements(draft), [draft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const applicable = actions.filter((a) => a.apply);
  const advisories = actions.filter((a) => !a.apply);

  const apply = (action: ImproveAction) => {
    if (!action.apply) return;
    applyDraftPatch(action.apply(draft));
    setApplied((prev) => new Set(prev).add(action.id));
    toast('Improvement applied', 'success');
  };

  const applyAll = () => {
    let d = draft;
    let count = 0;
    for (const a of applicable) {
      if (applied.has(a.id) || !a.apply) continue;
      const patch = a.apply(d);
      d = { ...d, ...patch };
      count += 1;
    }
    if (count === 0) return;
    // Re-run each apply against the store so variables/values merge correctly.
    applyDraftPatch({ values: d.values, variables: d.variables });
    setApplied(new Set(applicable.map((a) => a.id)));
    toast(`Applied ${count} ${count === 1 ? 'improvement' : 'improvements'}`, 'success');
  };

  const nothing = actions.length === 0;

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" role="dialog" aria-modal="true" aria-label="Improve prompt">
        <div className="modal-head">
          <div className="modal-head-icon">
            <Icon name="wand" size={19} />
          </div>
          <div className="modal-head-text">
            <h2>Improve prompt</h2>
            <p>Concrete ways to strengthen this prompt, based on what you’ve written.</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="improve-note">
            <Icon name="info" size={15} />
            <span>
              PromptForge analyses your prompt locally — no AI request is made and no external
              service is called. It never invents facts: missing details become clearly-labelled
              placeholders for you to fill, and judgement calls are surfaced as advice rather than
              silently rewritten.
            </span>
          </div>

          {nothing && (
            <div className="all-clear" style={{ margin: 0 }}>
              <Icon name="check" size={17} />
              This prompt is already in good shape — nothing to auto-improve right now.
            </div>
          )}

          {applicable.length > 0 && (
            <>
              <div className="improve-group-title">Ready to apply</div>
              {applicable.map((a) => {
                const done = applied.has(a.id);
                return (
                  <div className="improve-item" key={a.id}>
                    <span className="improve-item-icon">
                      <Icon name={a.kind === 'placeholder' ? 'braces' : 'reset'} size={14} />
                    </span>
                    <div className="improve-item-main">
                      <h5>{a.title}</h5>
                      <p>{a.detail}</p>
                    </div>
                    <div className="improve-item-action">
                      {done ? (
                        <span className="applied-tag">
                          <Icon name="check" size={14} /> Applied
                        </span>
                      ) : (
                        <button className="btn btn-sm" onClick={() => apply(a)}>
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {advisories.length > 0 && (
            <>
              <div className="improve-group-title">Worth considering</div>
              {advisories.map((a) => (
                <div className="improve-item advisory" key={a.id}>
                  <span className="improve-item-icon">
                    <Icon name="lightbulb" size={14} />
                  </span>
                  <div className="improve-item-main">
                    <h5>{a.title}</h5>
                    <p>{a.detail}</p>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="modal-foot">
          <span className="spacer" />
          <button className="btn btn-ghost" onClick={onClose}>
            Done
          </button>
          {applicable.some((a) => !applied.has(a.id)) && (
            <button className="btn btn-primary" onClick={applyAll}>
              <Icon name="wand" size={14} /> Apply all
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
