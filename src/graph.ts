import type { Edge, Node } from 'reactflow';
import type { FlowSchemaV1, ValidationIssue } from './types';

export type FlowNodeData = {
  name: string;
  description: string;
  invalid?: boolean;
  isStart?: boolean;
};

export type FlowEdgeData = {
  condition: string;
  parameters?: Record<string, string>;
};

export function nextNodeId(existingIds: Set<string>) {
  let n = existingIds.size + 1;
  while (existingIds.has(`node_${n}`)) n++;
  return `node_${n}`;
}

export function edgeId(source: string, target: string, nonce: number) {
  return `e_${source}__${target}__${nonce}`;
}

export function buildSchemaFromReactFlow(args: {
  startNodeId: string;
  nodes: Node<FlowNodeData>[];
  edges: Edge<FlowEdgeData>[];
}): FlowSchemaV1 {
  const { startNodeId, nodes, edges } = args;
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const outgoingBySource = new Map<string, Edge<FlowEdgeData>[]>();

  for (const e of edges) {
    const list = outgoingBySource.get(e.source) ?? [];
    list.push(e);
    outgoingBySource.set(e.source, list);
  }

  return {
    version: 1,
    start_node_id: startNodeId,
    nodes: nodes.map((n) => {
      const outgoing = outgoingBySource.get(n.id) ?? [];
      return {
        id: n.id,
        name: n.data?.name ?? n.id,
        description: n.data?.description ?? '',
        edges: outgoing.map((e) => ({
          to_node_id: e.target,
          condition: e.data?.condition ?? (typeof e.label === 'string' ? e.label : '') ?? '',
          parameters: e.data?.parameters,
        })),
      };
    }),
  };
}

export function buildReactFlowFromSchema(schema: FlowSchemaV1): {
  startNodeId: string;
  nodes: Node<FlowNodeData>[];
  edges: Edge<FlowEdgeData>[];
  issues: ValidationIssue[];
} {
  const issues: ValidationIssue[] = [];
  const nodeIds = new Set<string>();
  const nodes: Node<FlowNodeData>[] = [];
  const edges: Edge<FlowEdgeData>[] = [];
  const baseX = 80;
  const baseY = 80;
  const colW = 240;
  const rowH = 150;

  schema.nodes.forEach((n, i) => {
    if (nodeIds.has(n.id)) {
      issues.push({
        path: `nodes[${i}].id`,
        message: `Duplicate node id: "${n.id}"`,
        severity: 'error',
      });
      return;
    }
    nodeIds.add(n.id);
    nodes.push({
      id: n.id,
      type: 'flowNode',
      position: { x: baseX + (i % 2) * colW, y: baseY + Math.floor(i / 2) * rowH },
      data: { name: n.name, description: n.description },
    });
  });

  let nonce = 1;
  for (const n of schema.nodes) {
    for (const e of n.edges ?? []) {
      edges.push({
        id: edgeId(n.id, e.to_node_id, nonce++),
        source: n.id,
        target: e.to_node_id,
        label: e.condition,
        data: { condition: e.condition, parameters: e.parameters },
        type: 'default',
      });
    }
  }

  return { startNodeId: schema.start_node_id, nodes, edges, issues };
}

export function computeReachableNodeIds(args: {
  startNodeId: string;
  nodes: Node[];
  edges: Edge[];
}): Set<string> {
  const { startNodeId, nodes, edges } = args;
  const nodeIds = new Set(nodes.map((n) => n.id));
  const reachable = new Set<string>();
  if (!nodeIds.has(startNodeId)) return reachable;

  const outgoing = new Map<string, string[]>();
  for (const e of edges) {
    const list = outgoing.get(e.source) ?? [];
    list.push(e.target);
    outgoing.set(e.source, list);
  }

  const q: string[] = [startNodeId];
  reachable.add(startNodeId);
  while (q.length) {
    const cur = q.shift()!;
    for (const nxt of outgoing.get(cur) ?? []) {
      if (!reachable.has(nxt) && nodeIds.has(nxt)) {
        reachable.add(nxt);
        q.push(nxt);
      }
    }
  }
  return reachable;
}

