import { MODES } from '../lib/modes';
import type { ModeId } from '../types';
import { Icon, type IconName } from './Icon';

interface Props {
  active: ModeId;
  onSelect: (mode: ModeId) => void;
}

export function ModeSelector({ active, onSelect }: Props) {
  return (
    <div className="mode-bar">
      <div className="mode-bar-label">Quick modes</div>
      <div className="mode-list" role="tablist" aria-label="Prompt mode">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            role="tab"
            aria-selected={mode.id === active}
            className={`mode-chip ${mode.id === active ? 'is-active' : ''}`}
            onClick={() => onSelect(mode.id)}
            title={mode.tagline}
          >
            <Icon name={mode.icon as IconName} size={15} className="mode-chip-icon" />
            {mode.label}
          </button>
        ))}
      </div>
    </div>
  );
}
