import { z } from 'zod';

export const EdgeSchema = z.object({
  to_node_id: z.string().min(1, 'Target node is required'),
  condition: z.string().min(1, 'Condition is required'),
  parameters: z.record(z.string(), z.string()).optional(),
});

export const NodeSchema = z.object({
  id: z.string().min(1, 'Node id is required'),
  name: z.string().min(1, 'Node name is required'),
  description: z.string().min(1, 'Description is required'),
  edges: z.array(EdgeSchema),
});

export const FlowSchemaV1 = z.object({
  version: z.literal(1),
  start_node_id: z.string().min(1, 'Start node is required'),
  nodes: z.array(NodeSchema).min(1, 'At least one node is required'),
});

export type FlowSchemaV1 = z.infer<typeof FlowSchemaV1>;

