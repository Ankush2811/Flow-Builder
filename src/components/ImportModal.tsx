import { useMemo, useState } from 'react';
import { FlowSchemaV1 } from '../schema';
import type { FlowSchemaV1 as FlowSchemaV1Type, ValidationIssue } from '../types';
import { validateFlow } from '../validate';

export default function ImportModal(props: {
  onClose: () => void;
  onImport: (schema: FlowSchemaV1Type) => void;
}) {
  const { onClose, onImport } = props;
  const [text, setText] = useState('');

  const parsed = useMemo((): { schema: FlowSchemaV1Type | null; issues: ValidationIssue[] } => {
    if (!text.trim()) return { schema: null, issues: [] };

    try {
      const json = JSON.parse(text) as unknown;
      const res = FlowSchemaV1.safeParse(json);
      if (!res.success) {
        return {
          schema: null,
          issues: res.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
            severity: 'error',
          })),
        };
      }
      const fullIssues = validateFlow(res.data);
      const hasErrors = fullIssues.some((i) => i.severity === 'error');
      return { schema: hasErrors ? null : res.data, issues: fullIssues };
    } catch {
      return { schema: null, issues: [{ path: '(root)', message: 'Invalid JSON', severity: 'error' }] };
    }
  }, [text]);

  return (
    <div className="modalBackdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modalHeader">
          <h3>Import flow JSON</h3>
          <button className="btn btnSmall" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="modalBody">
          <div className="hint">
            Paste a JSON export here. This will replace the current canvas content if it validates.
          </div>
          <textarea
            className="textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            style={{ minHeight: 260, fontFamily: 'var(--mono)', fontSize: 12 }}
            placeholder='{"version":1,"start_node_id":"node_1","nodes":[...]}'
          />

          {parsed.issues.length ? (
            <div style={{ display: 'grid', gap: 6 }}>
              {parsed.issues.map((i, idx) => (
                <div key={idx} className={i.severity === 'error' ? 'errorText' : 'warningText'}>
                  <span style={{ fontFamily: 'var(--mono)' }}>{i.path}</span> — {i.message}
                </div>
              ))}
            </div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn btnPrimary"
              disabled={!parsed.schema}
              onClick={() => {
                if (!parsed.schema) return;
                onImport(parsed.schema);
                onClose();
              }}
            >
              Import
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

