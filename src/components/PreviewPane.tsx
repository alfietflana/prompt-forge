import { useMemo, useState } from 'react';
import { usePromptStore } from '../store/usePromptStore';
import { composePrompt } from '../lib/compose';
import { evaluate } from '../lib/quality';
import { copyToClipboard } from '../lib/clipboard';
import { toast } from '../hooks/useToast';
import { Icon } from './Icon';
import { PromptPreview } from './PromptPreview';
import { QualityPanel } from './QualityPanel';

type Tab = 'prompt' | 'quality';

function bandDot(overall: number): string {
  if (overall >= 80) return 'var(--strong)';
  if (overall >= 60) return 'var(--good)';
  if (overall >= 38) return 'var(--fair)';
  return 'var(--weak)';
}

export function PreviewPane() {
  const draft = usePromptStore((s) => s.draft);
  const [tab, setTab] = useState<Tab>('prompt');
  const [copied, setCopied] = useState(false);

  const finalText = useMemo(() => composePrompt(draft), [draft]);
  const report = useMemo(() => evaluate(draft, finalText), [draft, finalText]);
  const hasContent = finalText.trim().length > 0;

  const handleCopy = async () => {
    if (!hasContent) {
      toast('Nothing to copy yet');
      return;
    }
    const ok = await copyToClipboard(finalText);
    if (ok) {
      setCopied(true);
      toast('Copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 1600);
    } else {
      toast('Copy failed — select and copy manually', 'danger');
    }
  };

  return (
    <>
      <div className="preview-head">
        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'prompt'}
            className={`tab ${tab === 'prompt' ? 'is-active' : ''}`}
            onClick={() => setTab('prompt')}
          >
            Prompt
          </button>
          <button
            role="tab"
            aria-selected={tab === 'quality'}
            className={`tab ${tab === 'quality' ? 'is-active' : ''}`}
            onClick={() => setTab('quality')}
          >
            Quality
            {hasContent && report.suggestions.length > 0 && (
              <span className="tab-badge">{report.suggestions.length}</span>
            )}
          </button>
        </div>

        <div className="preview-head-spacer" />

        {hasContent && (
          <div className="score-chip" title={`Quality score: ${report.overall}/100`}>
            <span className="score-dot" style={{ background: bandDot(report.overall) }} />
            <span className="score-num">{report.overall}</span>
            <span className="score-band">{report.band}</span>
          </div>
        )}

        <button className="btn btn-sm btn-primary" onClick={handleCopy} disabled={!hasContent}>
          <Icon name={copied ? 'check' : 'copy'} size={14} />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {tab === 'prompt' ? (
        <PromptPreview text={finalText} variables={draft.variables} />
      ) : (
        <QualityPanel report={report} hasContent={hasContent} />
      )}
    </>
  );
}
