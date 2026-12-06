import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type EdgeMarker,
  type NodeChangeset,
  type NodeTypes,
  type XYPosition,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { getNodeDefinition } from '../nodes/registry'
import type { FlowEdge, FlowJSON, NodeStatusMap } from '../types'
import { getTypeColor } from '../utils/color'
import { createEmptyFlow } from '../utils/flowJson'
import { isConnectionAllowed } from '../utils/graph'
import { isRecord } from '../utils/guard'
import { createId } from '../utils/id'
import { DAG_NODE_TYPE, DRAG_MIME_TYPE, NODE_SIZE } from './constants'
import { DagNodeView, type DagFlowNode } from './DagNode'
import { NodePalette } from './NodePalette'

export interface DagEditorProps {
  /**
   * 受控的流程数据。
   * 当外部传入一份「内容不同」的新数据（例如导入、清空、撤销）时，画布会同步更新。
   */
  value?: FlowJSON
  /** 非受控模式下的初始流程 */
  defaultValue?: FlowJSON
  /** 画布内容发生变化时触发，参数是可以直接保存或运行的流程数据 */
  onChange?: (flow: FlowJSON) => void
  /** 每个节点的运行状态，用于在画布上高亮。可以直接传 useFlowRunner 返回的 nodeStatus */
  nodeStatus?: NodeStatusMap
  /** 是否显示左侧的节点面板，默认 true */
  showPalette?: boolean
  /** 是否显示右下角的小地图，默认 true */
  showMiniMap?: boolean
  /** 只读模式：不能拖动、连线、删除 */
  readOnly?: boolean
  className?: string
}

/** React Flow 要求 nodeTypes 对象保持引用稳定，所以定义在组件外面 */
const NODE_TYPES: NodeTypes = { [DAG_NODE_TYPE]: DagNodeView }

// ---------------------------------------------------------------------------
// FlowJSON（流程数据）与 React Flow 内部数据之间的转换
// ---------------------------------------------------------------------------

/** 流程数据 → React Flow 节点 */
function toCanvasNodes(flow: FlowJSON): DagFlowNode[] {
  return flow.nodes.map((node) => ({
    id: node.id,
    type: DAG_NODE_TYPE,
    position: node.position,
    data: { nodeType: node.type, config: node.data ?? {} },
  }))
}

/** 连线末端箭头的样式。颜色跟随变量，方便换肤 */
const ARROW_MARKER: EdgeMarker = {
  type: MarkerType.ArrowClosed,
  color: 'var(--dag-edge)',
  width: 18,
  height: 18,
}

/**
 * 流程数据 → React Flow 连线。
 * 画布上的连线统一使用平滑折线 + 末端箭头，不管是导入的还是新连的。
 */
function toCanvasEdge(edge: FlowEdge): Edge {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
    ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
    type: 'smoothstep',
    markerEnd: ARROW_MARKER,
  }
}

function toCanvasEdges(flow: FlowJSON): Edge[] {
  return flow.edges.map(toCanvasEdge)
}

/**
 * React Flow 内部数据 → 流程数据。
 * 只保留协议里定义的字段，选中态、尺寸测量结果这些界面状态都不会被保存。
 */
function toFlowJSON(nodes: DagFlowNode[], edges: Edge[]): FlowJSON {
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      type: node.data.nodeType,
      // 坐标取整，导出的 JSON 更整洁
      position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
      // 配置为空对象时不写入，保持 JSON 简洁
      ...(Object.keys(node.data.config).length > 0 ? { data: { ...node.data.config } } : {}),
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
      ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
    })),
  }
}

/** 用户在画布上连出一条线之后，把它变成一条连线 */
function createCanvasEdge(connection: Connection): Edge {
  return toCanvasEdge({
    id: createId('e'),
    source: connection.source,
    target: connection.target,
    ...(connection.sourceHandle ? { sourceHandle: connection.sourceHandle } : {}),
    ...(connection.targetHandle ? { targetHandle: connection.targetHandle } : {}),
  })
}

/** 判断一批 React Flow 变更里，是否有会真正影响流程数据的 */
function affectsFlowData(changes: NodeChangeset | EdgeChangeset): boolean {
  for (const change of changes) {
    switch (change.type) {
      case 'select':
      case 'dimensions':
        // 纯界面状态，不需要保存
        break
      case 'position':
        // 拖动过程中不触发 onChange，等松手（dragging 为 false）后再通知一次
        if (!change.dragging) {
          return true
        }
        break
      default:
        // add / remove / replace / update / data
        return true
    }
  }
  return false
}

/** 小地图保持引用稳定，避免 React Flow 重复计算 */
const MINIMAP_STYLE = { width: 168, height: 110 }

const miniMapNodeColor = (node: { data?: unknown }): string =>
  getTypeColor(isRecord(node.data) && typeof node.data.nodeType === 'string' ? node.data.nodeType : 'node')

/** DagEditor 的主体。放在 ReactFlowProvider 里面，才能使用 useReactFlow */
function DagEditorInner({
  value,
  defaultValue,
  onChange,
  nodeStatus,
  showPalette = true,
  showMiniMap = true,
  readOnly = false,
}: DagEditorProps) {
  const [initialCanvas] = useState(() => {
    const flow = value ?? defaultValue ?? createEmptyFlow()
    return { nodes: toCanvasNodes(flow), edges: toCanvasEdges(flow) }
  })
  const [nodes, setNodes] = useNodesState<DagFlowNode>(initialCanvas.nodes)
  const [edges, setEdges] = useEdgesState<Edge>(initialCanvas.edges)
  const { screenToFlowPosition, fitView } = useReactFlow()
  const canvasRef = useRef<HTMLDivElement>(null)

  // 最近一次通过 onChange 通知出去的流程，用来识别外部传入的 value 是不是自己刚发出去的那份
  const emittedRef = useRef<{ json: string } | null>(value ? { json: JSON.stringify(value) } : null)
  // 画布内容是否有变化还没有通知出去
  const dirtyRef = useRef(false)
  const valueJson = value ? JSON.stringify(value) : null

  // 外部传入了一份内容不同的流程（导入、清空、撤销）→ 同步到画布
  useEffect(() => {
    if (!value || !valueJson || valueJson === emittedRef.current?.json) {
      return
    }
    setNodes(toCanvasNodes(value))
    setEdges(toCanvasEdges(value))
    emittedRef.current = { json: valueJson }
    dirtyRef.current = false
    // fitView 会等节点测量完成后再调整视野。
    // 空流程不要调用：否则这次调用会一直挂起，等用户添加第一个节点时突然把视野跳走。
    if (value.nodes.length > 0) {
      void fitView({ padding: 0.25, maxZoom: 1 })
    }
  }, [valueJson, fitView, setNodes, setEdges])

  // 画布内容变化后，把流程数据通知出去
  useEffect(() => {
    if (!dirtyRef.current) {
      return
    }
    dirtyRef.current = false
    const flow = toFlowJSON(nodes, edges)
    emittedRef.current = { json: JSON.stringify(flow) }
    onChange?.(flow)
  }, [nodes, edges, onChange])

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<DagFlowNode>) => {
      setNodes((current) => changes.applyTo(current))
      if (affectsFlowData(changes)) {
        dirtyRef.current = true
      }
    },
    [setNodes],
  )

  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => {
      setEdges((current) => changes.applyTo(current))
      if (affectsFlowData(changes)) {
        dirtyRef.current = true
      }
    },
    [setEdges],
  )

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!isConnectionAllowed(connection, edges)) {
        return
      }
      setEdges((current) => current.concat(createCanvasEdge(connection)))
      dirtyRef.current = true
    },
    [edges, setEdges],
  )

  /** 判断一条连线是否允许建立。React Flow 在拖出连线的过程中会实时调用它 */
  const isValidConnection = useCallback(
    (connection: Connection | Edge) => isConnectionAllowed(connection, edges),
    [edges],
  )

  /** 添加一个节点。没有指定位置（点击添加）时放在当前可视区域的中间 */
  const addNode = useCallback(
    (nodeType: string, position?: XYPosition) => {
      const definition = getNodeDefinition(nodeType)
      if (!definition) {
        return
      }

      let origin = position
      if (!origin) {
        const rect = canvasRef.current?.getBoundingClientRect()
        const center = screenToFlowPosition({
          x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2,
          y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2,
        })
        origin = { x: center.x - NODE_SIZE.width / 2, y: center.y - NODE_SIZE.height / 2 }
      }
      // 连续添加时依次错开一点，避免节点完全叠在一起
      const stagger = (nodes.length % 6) * 24

      const node: DagFlowNode = {
        id: createId('n'),
        type: DAG_NODE_TYPE,
        position: { x: Math.round(origin.x + stagger), y: Math.round(origin.y + stagger) },
        data: { nodeType, config: { ...definition.defaultConfig } },
      }
      setNodes((current) => current.concat(node))
      dirtyRef.current = true
    },
    [nodes.length, screenToFlowPosition, setNodes],
  )

  // ----- 从节点面板拖拽节点到画布 -----
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragOver(false)
    const nodeType = event.dataTransfer.getData(DRAG_MIME_TYPE)
    if (!nodeType) {
      return
    }
    // 把鼠标位置换算成画布坐标，并让节点中心落在鼠标处
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    addNode(nodeType, { x: position.x - NODE_SIZE.width / 2, y: position.y - NODE_SIZE.height / 2 })
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    // 必须 preventDefault，否则浏览器不允许在这里 drop
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(DRAG_MIME_TYPE)) {
      setIsDragOver(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    // 在画布内部的子元素之间移动时也会触发 dragleave，只有真正离开画布才取消高亮
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false)
    }
  }

  // ----- 把运行状态合并到节点上，用于高亮显示 -----
  const displayNodes = useMemo(() => {
    if (!nodeStatus) {
      return nodes
    }
    return nodes.map((node) => {
      const status = nodeStatus[node.id]
      return status === node.data.status ? node : { ...node, data: { ...node.data, status } }
    })
  }, [nodes, nodeStatus])

  return (
    <>
      {showPalette && !readOnly && <NodePalette onAdd={(type) => addNode(type)} />}

      <div
        ref={canvasRef}
        className={`dag-editor__canvas${isDragOver ? ' is-drag-over' : ''}`}
        onDrop={readOnly ? undefined : handleDrop}
        onDragOver={readOnly ? undefined : handleDragOver}
        onDragEnter={readOnly ? undefined : handleDragEnter}
        onDragLeave={readOnly ? undefined : handleDragLeave}
      >
        <ReactFlow
          nodes={displayNodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          isValidConnection={isValidConnection}
          fitView
          fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
          minZoom={0.2}
          maxZoom={2}
          deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
          nodesDraggable={!readOnly}
          nodesConnectable={!readOnly}
          elementsSelectable={!readOnly}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} />
          <Controls showInteractive={false} />
          {showMiniMap && nodes.length > 0 && (
            <MiniMap pannable zoomable nodeColor={miniMapNodeColor} style={MINIMAP_STYLE} />
          )}
          {!readOnly && (
            <Panel position="bottom-center" className="dag-editor__hint">
              拖动圆点连线 · 选中后按 Delete 删除 · 滚轮缩放 · 拖动空白处平移
            </Panel>
          )}
        </ReactFlow>

        {nodes.length === 0 && (
          <div className="dag-editor__empty">
            <strong>画布是空的</strong>
            {!readOnly && <div>从左侧点击或拖拽节点到画布，开始编排流程</div>}
          </div>
        )}
      </div>
    </>
  )
}

/**
 * DAG 画布：左侧节点面板 + 可拖拽、可连线、可缩放平移的画布。
 *
 * - 画布内容以 FlowJSON 的形式通过 onChange 同步给外部，可以直接保存或运行；
 * - 外部通过 value 传入一份新的流程时，画布会同步更新。
 */
export function DagEditor({ className, ...props }: DagEditorProps) {
  return (
    <div className={className ? `dag-editor ${className}` : 'dag-editor'}>
      <ReactFlowProvider>
        <DagEditorInner {...props} />
      </ReactFlowProvider>
    </div>
  )
}
