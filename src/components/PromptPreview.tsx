import { Fragment, useMemo } from 'react';
import type { Variable } from '../types';
import { reconcileVariables, segmentText } from '../lib/variables';
import { Icon } from './Icon';

interface Props {
  text: string;
  variables: Variable[];
}

export function PromptPreview({ text, variables }: Props) {
  const usedNames = useMemo(() => {
    const seen = new Set<string>();
    for (const seg of segmentText(text)) {
      if (seg.isVar) seen.add(seg.text.slice(1, -1));
    }
    return [...seen];
  }, [text]);

  const { active, loose } = reconcileVariables(variables, usedNames);
  const legendVars = [
    ...active,
    ...loose.map((name) => ({ id: `loose-${name}`, name } as Variable)),
  ];

  const segments = useMemo(() => segmentText(text), [text]);

  if (!text.trim()) {
    return (
      <div className="empty">
        <div className="empty-icon">
          <Icon name="sparkles" size={22} />
        </div>
        <h3>Your prompt appears here</h3>
        <p>
          Start filling in the builder on the left. Sections you leave blank are automatically left
          out, so the finished prompt always reads cleanly.
        </p>
      </div>
    );
  }

  return (
    <div className="prompt-output">
      {legendVars.length > 0 && (
        <div className="var-legend">
          <span className="var-legend-label">Replace before use</span>
          {legendVars.map((v) => (
            <span
              className="var-token"
              key={v.id}
              title={v.description || 'Fill this in before running the prompt'}
            >
              ({v.name})
            </span>
          ))}
        </div>
      )}
      <pre className="prompt-text">
        {segments.map((seg, i) =>
          seg.isVar ? (
            <span className="tok" key={i}>
              {seg.text}
            </span>
          ) : (
            <Fragment key={i}>{seg.text}</Fragment>
          ),
        )}
      </pre>
    </div>
  );
}
