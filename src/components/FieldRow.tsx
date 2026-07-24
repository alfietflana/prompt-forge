import { useRef } from 'react';
import type { FieldDef } from '../types';

interface Props {
  field: FieldDef;
  value: string;
  onChange: (value: string) => void;
}

export function FieldRow({ field, value, onChange }: Props) {
  const ref = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  const applyExample = () => {
    if (field.example) onChange(field.example);
    ref.current?.focus();
  };

  const showCount = field.type !== 'short' && value.trim().length > 0;
  const lineCount = field.type === 'list' ? value.split('\n').filter((l) => l.trim()).length : 0;

  return (
    <div className="field">
      <div className="field-head">
        <label className="field-label" htmlFor={`f-${field.id}`}>
          {field.label}
          {field.hint && <span className="field-hint">{field.hint}</span>}
        </label>
        {field.example && !value.trim() && (
          <button type="button" className="field-example-btn" onClick={applyExample}>
            Use example
          </button>
        )}
      </div>

      {field.type === 'short' ? (
        <input
          id={`f-${field.id}`}
          ref={ref as React.RefObject<HTMLInputElement>}
          className="control"
          type="text"
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          spellCheck
        />
      ) : (
        <textarea
          id={`f-${field.id}`}
          ref={ref as React.RefObject<HTMLTextAreaElement>}
          className={`control ${field.type === 'list' ? 'list-control' : ''}`}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          rows={field.type === 'list' ? 3 : 3}
          spellCheck
        />
      )}

      {showCount && (
        <div className="field-count">
          {field.type === 'list'
            ? `${lineCount} ${lineCount === 1 ? 'item' : 'items'}`
            : `${value.trim().split(/\s+/).length} words`}
        </div>
      )}
    </div>
  );
}
