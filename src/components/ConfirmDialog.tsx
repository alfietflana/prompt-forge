import { useEffect } from 'react';
import { useConfirmStore } from '../hooks/useConfirm';
import { Icon } from './Icon';

export function ConfirmDialog() {
  const { open, options, respond } = useConfirmStore();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') respond(false);
      if (e.key === 'Enter') respond(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, respond]);

  if (!open || !options) return null;

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && respond(false)}>
      <div className="modal" role="alertdialog" aria-modal="true" style={{ maxWidth: 440 }}>
        <div className="modal-head">
          <div
            className="modal-head-icon"
            style={
              options.danger
                ? { background: 'color-mix(in srgb, var(--weak) 14%, transparent)', color: 'var(--weak)' }
                : undefined
            }
          >
            <Icon name={options.danger ? 'alert' : 'info'} size={19} />
          </div>
          <div className="modal-head-text">
            <h2>{options.title}</h2>
            <p>{options.message}</p>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={() => respond(false)} autoFocus>
            {options.cancelLabel ?? 'Cancel'}
          </button>
          <button
            className={`btn ${options.danger ? '' : 'btn-primary'}`}
            style={
              options.danger
                ? { background: 'var(--weak)', borderColor: 'var(--weak)', color: '#fff' }
                : undefined
            }
            onClick={() => respond(true)}
          >
            {options.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
