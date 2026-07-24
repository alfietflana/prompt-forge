import type { QualityReport } from '../types';
import { Icon } from './Icon';

interface Props {
  report: QualityReport;
  hasContent: boolean;
}

function bandColor(band: QualityReport['band']): string {
  switch (band) {
    case 'strong':
      return 'var(--strong)';
    case 'good':
      return 'var(--good)';
    case 'fair':
      return 'var(--fair)';
    default:
      return 'var(--weak)';
  }
}

function scoreColor(score: number): string {
  if (score >= 75) return 'var(--strong)';
  if (score >= 55) return 'var(--good)';
  if (score >= 35) return 'var(--fair)';
  return 'var(--weak)';
}

const BAND_BLURB: Record<QualityReport['band'], string> = {
  strong: 'This prompt is specific and well-structured — a model has what it needs.',
  good: 'Solid prompt. A couple of tweaks below would make it excellent.',
  fair: 'A workable start, but key details are thin. See the suggestions below.',
  weak: 'This prompt is too vague to get a reliable result. Add the essentials below.',
};

export function QualityPanel({ report, hasContent }: Props) {
  if (!hasContent) {
    return (
      <div className="empty">
        <div className="empty-icon">
          <Icon name="lightbulb" size={22} />
        </div>
        <h3>Quality feedback, live</h3>
        <p>
          As you build, PromptForge scores your prompt on objective clarity, context, specificity,
          constraints and output — and tells you exactly what to improve.
        </p>
      </div>
    );
  }

  return (
    <div className="quality">
      <div className="quality-hero">
        <div
          className="ring"
          style={
            {
              '--v': report.overall,
              '--c': bandColor(report.band),
            } as React.CSSProperties
          }
        >
          <div className="ring-inner">
            <div className="ring-num">{report.overall}</div>
            <div className="ring-max">/ 100</div>
          </div>
        </div>
        <div className="quality-hero-text">
          <h3 style={{ color: bandColor(report.band), textTransform: 'capitalize' }}>
            {report.band}
          </h3>
          <p>{BAND_BLURB[report.band]}</p>
        </div>
      </div>

      <div>
        {report.factors.map((f) => (
          <div className="factor" key={f.key}>
            <div className="factor-head">
              <span className="factor-name">{f.label}</span>
              <span className="factor-val" style={{ color: scoreColor(f.score) }}>
                {f.score}
              </span>
            </div>
            <div className="bar">
              <div
                className="bar-fill"
                style={{ width: `${Math.max(3, f.score)}%`, background: scoreColor(f.score) }}
              />
            </div>
            <div className="factor-detail">{f.detail}</div>
          </div>
        ))}
      </div>

      <div className="suggestions">
        <div className="suggestions-title">
          {report.suggestions.length > 0 ? 'How to improve' : 'Assessment'}
        </div>
        {report.suggestions.length === 0 ? (
          <div className="all-clear">
            <Icon name="check" size={17} />
            No obvious gaps — this prompt covers the essentials well.
          </div>
        ) : (
          report.suggestions.map((s) => (
            <div className="suggestion" key={s.id}>
              <span className={`suggestion-mark sev-${s.severity}`}>
                <Icon name={s.severity === 'high' ? 'alert' : 'lightbulb'} size={12} />
              </span>
              <span className="suggestion-text">{s.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
