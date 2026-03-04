import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from 'reactflow';
import type { FlowEdgeData, FlowNodeData } from '../graph';
import type { ValidationIssue } from '../types';

function issuesForPath(issues: ValidationIssue[], path: string) {
  return issues.filter((i) => i.path === path && i.severity === 'error');
}

function firstError(issues: ValidationIssue[], path: string) {
  return issuesForPath(issues, path)[0]?.message;
}

export default function Sidebar(props: {
  nodes: Node<FlowNodeData>[];
  edges: Edge<FlowEdgeData>[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  startNodeId: string;
  issues: ValidationIssue[];
  onUpdateNode: (nodeId: string, patch: Partial<Pick<FlowNodeData, 'name' | 'description'>>) => void;
  onRenameNodeId: (fromId: string, toId: string) => void;
  onSetStart: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onAddOutgoingEdge: (sourceId: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<FlowEdgeData> & { target?: string }) => void;
  onRemoveEdge: (edgeId: string) => void;
}) {
  const {
    nodes,
    edges,
    selectedNodeId,
    selectedEdgeId,
    startNodeId,
    issues,
    onUpdateNode,
    onRenameNodeId,
    onSetStart,
    onDeleteNode,
    onDeleteEdge,
    onAddOutgoingEdge,
    onUpdateEdge,
    onRemoveEdge,
  } = props;

  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : undefined;
  const selectedEdge = selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) : undefined;

  const selectedNodeIndex = useMemo(() => {
    if (!selectedNode) return -1;
    return nodes.findIndex((n) => n.id === selectedNode.id);
  }, [nodes, selectedNode]);

  const [idDraft, setIdDraft] = useState('');
  useEffect(() => {
    setIdDraft(selectedNode?.id ?? '');
  }, [selectedNode?.id]);

  if (!selectedNode && !selectedEdge) {
    return (
      <div className="panelSection">
        <div className="sectionTitle">
          <h3>Inspector</h3>
        </div>
        <div className="hint">
          Click a node to edit its properties and outgoing edges. Press <span style={{ fontFamily: 'var(--mono)' }}>Del</span>{' '}
          to remove the selected node/edge.
        </div>
      </div>
    );
  }

  if (!selectedNode && selectedEdge) {
    return (
      <div className="panelSection">
        <div className="sectionTitle">
          <h3>Edge</h3>
          <button className="btn btnSmall btnDanger" onClick={() => onDeleteEdge(selectedEdge.id)}>
            Delete
          </button>
        </div>
        <div className="hint" style={{ marginBottom: 12 }}>
          {selectedEdge.source} → {selectedEdge.target}
        </div>

        <div className="field">
          <label>Condition</label>
          <input
            className="input"
            value={selectedEdge.data?.condition ?? ''}
            onChange={(e) => onUpdateEdge(selectedEdge.id, { condition: e.target.value })}
            placeholder="e.g. user.isPremium === true"
          />
        </div>
      </div>
    );
  }

  if (!selectedNode) return null;

  const outgoing = edges.filter((e) => e.source === selectedNode.id);
  const isStart = selectedNode.id === startNodeId;
  const nodeIdError = selectedNodeIndex >= 0 ? firstError(issues, `nodes[${selectedNodeIndex}].id`) : undefined;
  const nameError = selectedNodeIndex >= 0 ? firstError(issues, `nodes[${selectedNodeIndex}].name`) : undefined;
  const descriptionError =
    selectedNodeIndex >= 0 ? firstError(issues, `nodes[${selectedNodeIndex}].description`) : undefined;

  return (
    <>
      <div className="panelSection">
        <div className="sectionTitle">
          <h3>Node</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btnSmall" onClick={() => onSetStart(selectedNode.id)}>
              {isStart ? 'Start node' : 'Set as start'}
            </button>
            <button className="btn btnSmall btnDanger" onClick={() => onDeleteNode(selectedNode.id)}>
              Delete
            </button>
          </div>
        </div>

        <div className="field">
          <label>Node ID (unique)</label>
          <input
            className="input"
            value={idDraft}
            onChange={(e) => setIdDraft(e.target.value)}
            onBlur={() => onRenameNodeId(selectedNode.id, idDraft)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              (e.target as HTMLInputElement).blur();
            }}
            spellCheck={false}
          />
          {nodeIdError ? <div className="errorText">{nodeIdError}</div> : null}
        </div>

        <div className="field">
          <label>Name</label>
          <input
            className="input"
            value={selectedNode.data?.name ?? ''}
            onChange={(e) => onUpdateNode(selectedNode.id, { name: e.target.value })}
            placeholder="e.g. Ask for email"
          />
          {nameError ? <div className="errorText">{nameError}</div> : null}
        </div>

        <div className="field">
          <label>Description (required)</label>
          <textarea
            className="textarea"
            value={selectedNode.data?.description ?? ''}
            onChange={(e) => onUpdateNode(selectedNode.id, { description: e.target.value })}
            placeholder="Explain what this node does..."
          />
          {descriptionError ? <div className="errorText">{descriptionError}</div> : null}
        </div>
      </div>

      <div className="panelSection">
        <div className="sectionTitle">
          <h3>Outgoing transitions</h3>
          <button className="btn btnSmall btnPrimary" onClick={() => onAddOutgoingEdge(selectedNode.id)}>
            Add edge
          </button>
        </div>

        {outgoing.length === 0 ? <div className="hint">No outgoing edges yet.</div> : null}

        {outgoing.map((e) => {
          const edgeIndex = outgoing.indexOf(e);
          const targetError =
            selectedNodeIndex >= 0
              ? (firstError(issues, `nodes[${selectedNodeIndex}].edges[${edgeIndex}].to_node_id`) ?? undefined)
              : undefined;
          const conditionError =
            selectedNodeIndex >= 0
              ? (firstError(issues, `nodes[${selectedNodeIndex}].edges[${edgeIndex}].condition`) ?? undefined)
              : undefined;

          return (
            <div key={e.id} className="edgeRow">
              <div className="edgeRowTop">
                <select
                  className="select"
                  value={e.target}
                  onChange={(ev) => onUpdateEdge(e.id, { target: ev.target.value })}
                >
                  {nodes
                    .filter((n) => n.id !== selectedNode.id)
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.data?.name || n.id}
                      </option>
                    ))}
                </select>
                <button className="btn btnSmall btnDanger" onClick={() => onRemoveEdge(e.id)}>
                  Remove
                </button>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label>Condition</label>
                <input
                  className="input"
                  value={e.data?.condition ?? ''}
                  onChange={(ev) => onUpdateEdge(e.id, { condition: ev.target.value })}
                  placeholder="e.g. intent === 'support'"
                />
              </div>

              {targetError ? <div className="errorText">{targetError}</div> : null}
              {conditionError ? <div className="errorText">{conditionError}</div> : null}
            </div>
          );
        })}
      </div>

      <div className="panelSection">
        <div className="sectionTitle">
          <h3>Start</h3>
        </div>
        <div className="badgeStart">
          <span className="dot" />
          <span>Current start node: {startNodeId || '(none)'}</span>
        </div>
        {issuesForPath(issues, 'start_node_id').length ? (
          <div className="errorText" style={{ marginTop: 8 }}>
            {issuesForPath(issues, 'start_node_id')[0].message}
          </div>
        ) : null}
      </div>
    </>
  );
}

