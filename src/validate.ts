import type { FlowSchemaV1 as FlowSchemaV1Type, ValidationIssue } from './types';
import { FlowSchemaV1 as FlowSchemaV1Z } from './schema';

function zodPathToString(path: ReadonlyArray<PropertyKey>) {
  if (!path.length) return '(root)';
  return path
    .map((p) => {
      if (typeof p === 'number') return `[${p}]`;
      if (typeof p === 'string') return /^[a-zA-Z_]\w*$/.test(p) ? `.${p}` : `["${p}"]`;
      // symbols or other property keys – stringify safely
      const s = String(p);
      return `["${s}"]`;
    })
    .join('')
    .replace(/^\./, '');
}

export function validateFlow(schema: FlowSchemaV1Type): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const parsed = FlowSchemaV1Z.safeParse(schema);
  if (!parsed.success) {
    for (const i of parsed.error.issues) {
      issues.push({
        path: zodPathToString(i.path),
        message: i.message,
        severity: 'error',
      });
    }
  }

  const nodeIdCounts = new Map<string, number>();
  for (const n of schema.nodes) nodeIdCounts.set(n.id, (nodeIdCounts.get(n.id) ?? 0) + 1);
  schema.nodes.forEach((n, i) => {
    if ((nodeIdCounts.get(n.id) ?? 0) > 1) {
      issues.push({
        path: `nodes[${i}].id`,
        message: `Node id must be unique (duplicate: "${n.id}")`,
        severity: 'error',
      });
    }
  });

  const nodeIds = new Set(schema.nodes.map((n) => n.id));
  if (schema.start_node_id && !nodeIds.has(schema.start_node_id)) {
    issues.push({
      path: 'start_node_id',
      message: `Start node "${schema.start_node_id}" does not exist`,
      severity: 'error',
    });
  }

  schema.nodes.forEach((n, i) => {
    n.edges.forEach((e, j) => {
      if (e.to_node_id && !nodeIds.has(e.to_node_id)) {
        issues.push({
          path: `nodes[${i}].edges[${j}].to_node_id`,
          message: `Target node "${e.to_node_id}" does not exist`,
          severity: 'error',
        });
      }
    });
  });

  if (schema.start_node_id && nodeIds.has(schema.start_node_id)) {
    const outgoing = new Map<string, string[]>();
    for (const n of schema.nodes) {
      outgoing.set(
        n.id,
        (n.edges ?? []).map((e) => e.to_node_id),
      );
    }

    const reachable = new Set<string>();
    const q: string[] = [schema.start_node_id];
    reachable.add(schema.start_node_id);
    while (q.length) {
      const cur = q.shift()!;
      for (const nxt of outgoing.get(cur) ?? []) {
        if (nodeIds.has(nxt) && !reachable.has(nxt)) {
          reachable.add(nxt);
          q.push(nxt);
        }
      }
    }

    const disconnected = schema.nodes.map((n) => n.id).filter((id) => !reachable.has(id));
    if (disconnected.length) {
      issues.push({
        path: 'nodes',
        message: `Disconnected nodes (unreachable from start): ${disconnected.join(', ')}`,
        severity: 'warning',
      });
    }
  }

  return issues;
}

