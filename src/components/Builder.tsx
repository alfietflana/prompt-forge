import { useMemo } from 'react';
import { usePromptStore } from '../store/usePromptStore';
import { getMode } from '../lib/modes';
import { composePrompt } from '../lib/compose';
import { extractTokens } from '../lib/variables';
import type { ModeId } from '../types';
import { confirm } from '../hooks/useConfirm';
import { ModeSelector } from './ModeSelector';
import { FieldRow } from './FieldRow';
import { VariablesPanel } from './VariablesPanel';

export function Builder() {
  const draft = usePromptStore((s) => s.draft);
  const setMode = usePromptStore((s) => s.setMode);
  const setValue = usePromptStore((s) => s.setValue);

  const mode = getMode(draft.mode);

  const usedNames = useMemo(() => extractTokens(composePrompt(draft)), [draft]);

  const handleModeChange = async (next: ModeId) => {
    if (next === draft.mode) return;
    const hasContent = Object.values(draft.values).some((v) => v.trim());
    // Field ids differ per mode, so switching leaves current values orphaned in
    // the preview. Warn only when there's real content to lose visibility of.
    if (hasContent) {
      const ok = await confirm({
        title: `Switch to ${getMode(next).label}?`,
        message:
          'This mode uses different fields. Your current entries are kept, but only fields shared between modes stay visible. You can switch back anytime.',
        confirmLabel: 'Switch mode',
      });
      if (!ok) return;
    }
    setMode(next);
  };

  return (
    <>
      <ModeSelector active={draft.mode} onSelect={handleModeChange} />
      <div className="pane-scroll">
        <div className="builder">
          <div className="builder-head">
            <div className="builder-mode-name">{mode.label}</div>
            <div className="builder-mode-tag">{mode.tagline}</div>
          </div>

          {mode.fields.map((field) => (
            <FieldRow
              key={field.id}
              field={field}
              value={draft.values[field.id] ?? ''}
              onChange={(v) => setValue(field.id, v)}
            />
          ))}

          <VariablesPanel variables={draft.variables} usedNames={usedNames} />
        </div>
      </div>
    </>
  );
}
