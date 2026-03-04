import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type Node,
} from 'reactflow';
import FlowNode from './components/FlowNode';
import ImportModal from './components/ImportModal';
import JsonPanel from './components/JsonPanel';
import Sidebar from './components/Sidebar';
import {
  buildReactFlowFromSchema,
  buildSchemaFromReactFlow,
  computeReachableNodeIds,
  edgeId,
  nextNodeId,
  type FlowEdgeData,
  type FlowNodeData,
} from './graph';
import type { FlowSchemaV1 } from './types';
import { validateFlow } from './validate';

const nodeTypes = { flowNode: FlowNode };

function isTypingInInput() {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable) return true;
  return false;
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [nodes, setNodes] = useState<Node<FlowNodeData>[]>([
    {
      id: 'node_1',
      type: 'flowNode',
      position: { x: 120, y: 120 },
      data: { name: 'Start', description: 'Entry point for this flow.' },
    },
  ]);
  const [edges, setEdges] = useState<Edge<FlowEdgeData>[]>([]);
  const [startNodeId, setStartNodeId] = useState('node_1');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('node_1');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);

  const edgeNonce = useRef(1);

  const schema: FlowSchemaV1 = useMemo(() => {
    return buildSchemaFromReactFlow({ startNodeId, nodes, edges });
  }, [startNodeId, nodes, edges]);

  const issues = useMemo(() => validateFlow(schema), [schema]);

  const json = useMemo(() => JSON.stringify(schema, null, 2), [schema]);

  const nodeIdCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of nodes) m.set(n.id, (m.get(n.id) ?? 0) + 1);
    return m;
  }, [nodes]);

  const reachable = useMemo(() => computeReachableNodeIds({ startNodeId, nodes, edges }), [startNodeId, nodes, edges]);

  const invalidNodeIds = useMemo(() => {
    const invalid = new Set<string>();
    for (const n of nodes) {
      if ((nodeIdCounts.get(n.id) ?? 0) > 1) invalid.add(n.id);
    }
    for (const i of issues) {
      if (i.severity !== 'error') continue;
      const m = /^nodes\[(\d+)\]/.exec(i.path);
      if (!m) continue;
      const idx = Number(m[1]);
      const id = schema.nodes[idx]?.id;
      if (id) invalid.add(id);
    }
    return invalid;
  }, [issues, nodeIdCounts, nodes, schema.nodes]);

  const displayNodes = useMemo(() => {
    return nodes.map((n) => ({
      ...n,
      data: {
        ...n.data,
        isStart: n.id === startNodeId,
        invalid: invalidNodeIds.has(n.id),
      },
      style: reachable.size && !reachable.has(n.id) ? { opacity: 0.65 } : undefined,
    }));
  }, [invalidNodeIds, nodes, reachable, startNodeId]);

  const addNode = useCallback(() => {
    setNodes((prev) => {
      const id = nextNodeId(new Set(prev.map((n) => n.id)));
      const pos = { x: 120 + prev.length * 30, y: 120 + prev.length * 20 };
      return [
        ...prev,
        {
          id,
          type: 'flowNode',
          position: pos,
          data: { name: `Step ${prev.length + 1}`, description: '' },
        },
      ];
    });
  }, []);

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => {
        const next = prev.filter((n) => n.id !== nodeId);
        setStartNodeId((cur) => (cur === nodeId ? next[0]?.id ?? '' : cur));
        return next;
      });
      setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setSelectedNodeId((cur) => (cur === nodeId ? null : cur));
      setSelectedEdgeId(null);
    },
    [],
  );

  const deleteEdge = useCallback((edgeIdToDelete: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeIdToDelete));
    setSelectedEdgeId((cur) => (cur === edgeIdToDelete ? null : cur));
  }, []);

  const onConnect = useCallback((params: Connection) => {
    if (!params.source || !params.target) return;
    const id = edgeId(params.source, params.target, edgeNonce.current++);
    setEdges((prev) => [
      ...prev,
      {
        id,
        source: params.source!,
        target: params.target!,
        label: 'true',
        data: { condition: 'true' },
      },
    ]);
  }, []);

  const updateNode = useCallback((nodeId: string, patch: Partial<Pick<FlowNodeData, 'name' | 'description'>>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    );
  }, []);

  const renameNodeId = useCallback(
    (fromId: string, toIdRaw: string) => {
      const toId = toIdRaw.trim();
      if (!toId) return;
      if (toId === fromId) return;
      if (nodes.some((n) => n.id === toId)) return;

      setNodes((prev) => prev.map((n) => (n.id === fromId ? { ...n, id: toId } : n)));
      setEdges((prev) =>
        prev.map((e) => ({
          ...e,
          source: e.source === fromId ? toId : e.source,
          target: e.target === fromId ? toId : e.target,
        })),
      );
      setStartNodeId((cur) => (cur === fromId ? toId : cur));
      setSelectedNodeId((cur) => (cur === fromId ? toId : cur));
    },
    [nodes],
  );

  const addOutgoingEdge = useCallback(
    (sourceId: string) => {
      const candidates = nodes.filter((n) => n.id !== sourceId);
      if (!candidates.length) return;
      const targetId = candidates[0].id;
      const id = edgeId(sourceId, targetId, edgeNonce.current++);
      setEdges((prev) => [
        ...prev,
        {
          id,
          source: sourceId,
          target: targetId,
          label: 'true',
          data: { condition: 'true' },
        },
      ]);
    },
    [nodes],
  );

  const updateEdge = useCallback(
    (edgeIdToUpdate: string, patch: Partial<FlowEdgeData> & { target?: string }) => {
      setEdges((prev) =>
        prev.map((e) => {
          if (e.id !== edgeIdToUpdate) return e;
          const { target, ...dataPatch } = patch;
          const nextTarget = target ?? e.target;
          const nextCondition = dataPatch.condition ?? e.data?.condition ?? '';
          return {
            ...e,
            target: nextTarget,
            label: nextCondition,
            data: { ...(e.data ?? { condition: '' }), ...dataPatch, condition: nextCondition },
          };
        }),
      );
    },
    [],
  );

  const removeEdge = useCallback((edgeIdToRemove: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeIdToRemove));
    setSelectedEdgeId((cur) => (cur === edgeIdToRemove ? null : cur));
  }, []);

  useEffect(() => {
    const handler = (ev: KeyboardEvent) => {
      if (ev.key !== 'Delete' && ev.key !== 'Backspace') return;
      if (isTypingInInput()) return;

      if (selectedEdgeId) {
        ev.preventDefault();
        deleteEdge(selectedEdgeId);
        return;
      }
      if (selectedNodeId) {
        ev.preventDefault();
        deleteNode(selectedNodeId);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [deleteEdge, deleteNode, selectedEdgeId, selectedNodeId]);

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      // ignore
    }
  }, [json]);

  const onDownload = useCallback(() => {
    downloadText('flow.json', json);
  }, [json]);

  const onImport = useCallback((s: FlowSchemaV1) => {
    const { startNodeId: importedStart, nodes: importedNodes, edges: importedEdges } = buildReactFlowFromSchema(s);
    setNodes(importedNodes);
    setEdges(importedEdges);
    setStartNodeId(importedStart);
    setSelectedNodeId(importedNodes[0]?.id ?? null);
    setSelectedEdgeId(null);
  }, []);

  return (
    <div className="appShell">
      <div className="topbar">
        <div className="brand">
          <span>Visual Flow Builder</span>
        </div>
        <div className="toolbar">
          <button className="btn btnPrimary" onClick={addNode}>
            Add node
          </button>
          <button className="btn" onClick={() => setShowImport(true)}>
            Import JSON
          </button>
          <button className="btn" onClick={onCopy}>
            Copy JSON
          </button>
          <button className="btn" onClick={onDownload}>
            Download JSON
          </button>
        </div>
      </div>

      <div className="main">
        <ReactFlow
          nodes={displayNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onConnect={onConnect}
          onNodesChange={(changes) => {
            setNodes((prev) => applyNodeChanges(changes, prev));
          }}
          onEdgesChange={(changes) => {
            setEdges((prev) => applyEdgeChanges(changes, prev));
          }}
          onSelectionChange={(sel) => {
            const nodeId = sel.nodes[0]?.id ?? null;
            const edgeId = sel.edges[0]?.id ?? null;
            setSelectedNodeId(nodeId);
            setSelectedEdgeId(nodeId ? null : edgeId);
          }}
          onPaneClick={() => {
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }}
          fitView
        >
          <Background />
          <MiniMap
            nodeColor={(n) => {
              const d = n.data as FlowNodeData | undefined;
              if (d?.isStart) return '#00d4ff';
              if (d?.invalid) return '#ff4d6d';
              return 'rgba(255,255,255,0.35)';
            }}
          />
          <Controls />
        </ReactFlow>
      </div>

      <div className="rightPanel">
        <Sidebar
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          selectedEdgeId={selectedEdgeId}
          startNodeId={startNodeId}
          issues={issues}
          onUpdateNode={updateNode}
          onRenameNodeId={renameNodeId}
          onSetStart={(id) => setStartNodeId(id)}
          onDeleteNode={deleteNode}
          onDeleteEdge={deleteEdge}
          onAddOutgoingEdge={addOutgoingEdge}
          onUpdateEdge={updateEdge}
          onRemoveEdge={removeEdge}
        />

        <JsonPanel json={json} issues={issues} onCopy={onCopy} onDownload={onDownload} onImport={() => setShowImport(true)} />
      </div>

      {showImport ? (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImport={(s) => {
            onImport(s);
          }}
        />
      ) : null}
    </div>
  );
}

