import { useToastStore } from '../hooks/useToast';
import { Icon } from './Icon';

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.tone !== 'default' && (
            <span className="toast-icon">
              <Icon name={t.tone === 'success' ? 'check' : 'alert'} size={15} />
            </span>
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
