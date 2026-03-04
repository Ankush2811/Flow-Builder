export type EdgeSchema = {
  to_node_id: string;
  condition: string;
  parameters?: Record<string, string>;
};

export type NodeSchema = {
  id: string;
  name: string;
  description: string;
  edges: EdgeSchema[];
};

export type FlowSchemaV1 = {
  version: 1;
  start_node_id: string;
  nodes: NodeSchema[];
};

export type ValidationIssue = {
  path: string;
  message: string;
  severity: 'error' | 'warning';
};

