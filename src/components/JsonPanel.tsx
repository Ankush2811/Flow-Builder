import type { ValidationIssue } from '../types';

function countBySeverity(issues: ValidationIssue[]) {
  let errors = 0;
  let warnings = 0;
  for (const i of issues) {
    if (i.severity === 'error') errors++;
    if (i.severity === 'warning') warnings++;
  }
  return { errors, warnings };
}

export default function JsonPanel(props: {
  json: string;
  issues: ValidationIssue[];
  onCopy: () => void;
  onDownload: () => void;
  onImport: () => void;
}) {
  const { json, issues, onCopy, onDownload, onImport } = props;
  const { errors, warnings } = countBySeverity(issues);

  return (
    <div className="panelSection">
      <div className="sectionTitle">
        <h3>Live JSON</h3>
      </div>

      <div className="jsonWrap">
        <div className="jsonToolbar">
          <div className="left">
            <span className="kpi">{errors} errors</span>
            <span className="kpi">{warnings} warnings</span>
          </div>
          <div className="right">
            <button className="btn btnSmall" onClick={onImport}>
              Import
            </button>
            <button className="btn btnSmall" onClick={onCopy}>
              Copy
            </button>
            <button className="btn btnSmall btnPrimary" onClick={onDownload}>
              Download
            </button>
          </div>
        </div>

        <div
          style={{
            background: '#f9fafb',
            padding: 10,
            fontFamily: 'var(--mono)',
            fontSize: 12,
            maxHeight: 340,
            overflow: 'auto',
            whiteSpace: 'pre',
          }}
        >
          {json}
        </div>
      </div>

      {issues.length ? (
        <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
          {issues.slice(0, 8).map((i, idx) => (
            <div key={`${i.path}-${idx}`} className={i.severity === 'error' ? 'errorText' : 'warningText'}>
              <span style={{ fontFamily: 'var(--mono)' }}>{i.path}</span> — {i.message}
            </div>
          ))}
          {issues.length > 8 ? <div className="hint">+ {issues.length - 8} more…</div> : null}
        </div>
      ) : (
        <div className="hint" style={{ marginTop: 10 }}>
          Looks good — no validation issues.
        </div>
      )}
    </div>
  );
}

