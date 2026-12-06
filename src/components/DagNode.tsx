import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { memo, type CSSProperties } from 'react'
import { getNodeDefinition } from '../nodes/registry'
import type { FlowNodeData, NodeRunStatus } from '../types'
import { getTypeColor } from '../utils/color'
import { DAG_NODE_TYPE } from './constants'

/** 画布内部使用的节点数据。由 DagEditor 在 FlowNode 和 React Flow 节点之间互相转换 */
export interface DagNodeData extends FlowNodeData {
  /** 节点类型，例如 hello / print */
  nodeType: string
  /** 节点配置 */
  config: FlowNodeData
  /** 运行状态，没有运行过时为 undefined */
  status?: NodeRunStatus
}

export type DagFlowNode = Node<DagNodeData, typeof DAG_NODE_TYPE>

const STATUS_LABEL: Record<NodeRunStatus, string> = {
  running: '运行中',
  success: '成功',
  error: '失败',
  skipped: '跳过',
}

/** 节点在画布上的外观：类型图标 + 名称 + 说明 + 左右两个连接点 */
export const DagNodeView = memo(function DagNodeView({ id, data, selected }: NodeProps<DagFlowNode>) {
  const definition = getNodeDefinition(data.nodeType)
  // 没有注册过的类型也能显示出来（方便打开别人导出的流程），但会给出提示
  const label = definition?.label ?? data.nodeType
  const description = definition?.description ?? `未注册的节点类型：${data.nodeType}`

  return (
    <div
      className="dag-node"
      data-selected={selected || undefined}
      data-status={data.status}
      style={{ '--dag-accent': getTypeColor(data.nodeType) } as CSSProperties}
      title={`id: ${id}`}
    >
      <Handle type="target" position={Position.Left} className="dag-handle" />

      <div className="dag-node__header">
        <span className="dag-node__badge">{label.slice(0, 1).toUpperCase()}</span>
        <span className="dag-node__label">{label}</span>
        {data.status && (
          <span className="dag-node__status" data-status={data.status}>
            {STATUS_LABEL[data.status]}
          </span>
        )}
      </div>
      <div className="dag-node__meta">{description}</div>

      <Handle type="source" position={Position.Right} className="dag-handle" />
    </div>
  )
})
