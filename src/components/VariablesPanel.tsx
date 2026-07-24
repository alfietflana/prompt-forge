import { useState } from 'react';
import type { Variable } from '../types';
import { makeVariable, normalizeVarName } from '../lib/variables';
import { Icon } from './Icon';
import { usePromptStore } from '../store/usePromptStore';
import { toast } from '../hooks/useToast';

interface Props {
  variables: Variable[];
  usedNames: string[];
}

export function VariablesPanel({ variables, usedNames }: Props) {
  const addVariable = usePromptStore((s) => s.addVariable);
  const updateVariable = usePromptStore((s) => s.updateVariable);
  const removeVariable = usePromptStore((s) => s.removeVariable);
  const [draftName, setDraftName] = useState('');

  const usedSet = new Set(usedNames);
  // Surface tokens typed directly into fields but not yet registered.
  const looseNames = usedNames.filter((n) => !variables.some((v) => v.name === n));

  const submit = () => {
    const name = normalizeVarName(draftName);
    if (!name) return;
    if (variables.some((v) => v.name === name)) {
      toast(`(${name}) already exists`);
      setDraftName('');
      return;
    }
    addVariable(makeVariable(name));
    setDraftName('');
  };

  return (
    <div className="section-block">
      <div className="section-block-head">
        <div className="section-block-title">
          <Icon name="braces" size={15} />
          Variables
          {variables.length > 0 && <span className="count-badge">{variables.length}</span>}
        </div>
      </div>
      <div className="section-block-body">
        <p className="section-desc">
          Reusable placeholders you fill in before running the prompt. Add one below, or type it
          directly into any field — e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>(PRODUCT)</code>.
        </p>

        <div className="var-add">
          <div className="prefix-control">
            <span>(</span>
            <input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Name a variable, e.g. TARGET_AUDIENCE"
              aria-label="New variable name"
            />
            <span style={{ paddingRight: 10, paddingLeft: 0 }}>)</span>
          </div>
          <button className="btn btn-sm" onClick={submit} disabled={!normalizeVarName(draftName)}>
            <Icon name="plus" size={14} /> Add
          </button>
        </div>

        {variables.length === 0 && looseNames.length === 0 ? (
          <div className="hint-inline">No variables yet. They make a prompt reusable across inputs.</div>
        ) : (
          <div className="var-list">
            {variables.map((v) => (
              <div className="var-row" key={v.id}>
                <span className="var-token">({v.name})</span>
                <input
                  className="var-desc-input"
                  value={v.description ?? ''}
                  placeholder="Describe what to fill in here (optional)"
                  onChange={(e) => updateVariable(v.id, { description: e.target.value })}
                />
                <span className={`var-used ${usedSet.has(v.name) ? 'used' : 'unused'}`}>
                  {usedSet.has(v.name) ? 'in use' : 'unused'}
                </span>
                <button
                  className="card-icon-btn danger"
                  onClick={() => removeVariable(v.id)}
                  title="Remove variable"
                  aria-label={`Remove ${v.name}`}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
            {looseNames.map((name) => (
              <div className="var-row" key={`loose-${name}`}>
                <span className="var-token">({name})</span>
                <span className="var-desc-input" style={{ color: 'var(--muted)' }}>
                  Used in a field but not registered
                </span>
                <button className="btn btn-sm" onClick={() => addVariable(makeVariable(name))}>
                  <Icon name="plus" size={13} /> Register
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
