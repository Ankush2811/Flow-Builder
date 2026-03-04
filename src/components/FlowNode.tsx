import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import type { FlowNodeData } from '../graph';

export default function FlowNode(props: NodeProps<FlowNodeData>) {
  const { data, selected } = props;
  const isStart = Boolean(data?.isStart);
  const invalid = Boolean(data?.invalid);

  const classNames = [
    'react-flow__node-flowNode',
    isStart ? 'rfNodeStart' : '',
    invalid ? 'rfNodeInvalid' : '',
    selected ? 'rfNodeSelected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classNames}>
      <Handle type="target" position={Position.Left} />
      <div className="rfNodeTitle">{data?.name ?? 'Untitled'}</div>
      <div className="rfNodeSub">{isStart ? 'Start node' : props.id}</div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

