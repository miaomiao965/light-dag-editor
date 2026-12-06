/**
 * 流程数据模型与执行相关的公共类型。
 * 这个文件只有类型，没有任何运行时代码，可以被单独引用。
 */

// ---------------------------------------------------------------------------
// 流程数据（可 JSON 序列化，用于保存 / 导出 / 运行）
// ---------------------------------------------------------------------------

/** 节点配置：节点自己的参数，执行时原样透传给节点的执行函数 */
export type FlowNodeData = Record<string, unknown>

/** 画布坐标 */
export interface FlowPosition {
  x: number
  y: number
}

/** 流程节点 */
export interface FlowNode {
  /** 节点唯一标识 */
  id: string
  /** 节点类型，对应节点注册表里的 type，例如 'hello' / 'print' */
  type: string
  /** 节点在画布上的位置 */
  position: FlowPosition
  /** 节点配置 */
  data?: FlowNodeData
}

/** 连线：表示「source 节点的输出」流向「target 节点的输入」 */
export interface FlowEdge {
  /** 连线唯一标识 */
  id: string
  source: string
  target: string
  /** 连接点 id（可选） */
  sourceHandle?: string | null
  targetHandle?: string | null
}

/** 一份完整的流程。保存、导出、运行都用这个结构 */
export interface FlowJSON {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

/**
 * 执行引擎需要的最小结构。
 * 执行只关心「谁连谁」，不关心节点画在哪里，所以 FlowJSON 可以直接传入，
 * 手写一个不含坐标的对象也可以。
 */
export interface ExecutableNode extends Pick<FlowNode, 'id' | 'type'> {
  data?: FlowNodeData
}

export interface ExecutableEdge extends Pick<FlowEdge, 'source' | 'target'> {
  sourceHandle?: string | null
  targetHandle?: string | null
}

export interface ExecutableFlow {
  nodes: ExecutableNode[]
  edges: ExecutableEdge[]
}

// ---------------------------------------------------------------------------
// 节点定义与执行上下文
// ---------------------------------------------------------------------------

/** 节点执行上下文：执行函数能拿到的所有信息 */
export interface NodeContext<TConfig extends object = FlowNodeData> {
  /** 当前节点 id */
  id: string
  /** 当前节点类型 */
  type: string
  /** 当前节点的配置（节点默认配置 + 流程里保存的配置） */
  config: TConfig
  /** 上游节点的输出，key 为上游节点 id */
  inputs: Record<string, unknown>
  /** 取消信号：调用方取消运行后 aborted 变为 true */
  signal: AbortSignal
}

/** 节点执行函数，同步、异步都可以。返回值就是该节点的输出 */
export type NodeExecutor<TConfig extends object = FlowNodeData, TOutput = unknown> = (
  ctx: NodeContext<TConfig>,
) => TOutput | Promise<TOutput>

/** 注册一个节点类型需要提供的全部信息 */
export interface NodeDefinition<TConfig extends object = FlowNodeData, TOutput = unknown> {
  /** 类型标识，全局唯一 */
  type: string
  /** 在节点面板上显示的名称 */
  label: string
  /** 说明文字（可选） */
  description?: string
  /** 新建节点时的默认配置（可选） */
  defaultConfig?: TConfig
  /** 节点的执行逻辑 */
  execute: NodeExecutor<TConfig, TOutput>
}

// ---------------------------------------------------------------------------
// 运行
// ---------------------------------------------------------------------------

/** 节点的运行状态 */
export type NodeRunStatus = 'running' | 'success' | 'error' | 'skipped'

/** 每个节点 id 对应的运行状态 */
export type NodeStatusMap = Record<string, NodeRunStatus>

/** 单个节点的执行结果 */
export interface NodeRunInfo {
  status: NodeRunStatus
  /** 节点输出（status 为 success 时存在） */
  output?: unknown
  /** 执行失败的错误对象（status 为 error 时存在） */
  error?: unknown
  /** 执行耗时（毫秒） */
  durationMs: number
}

/** 运行过程中发出的事件（node-skip 表示该节点因为前面的节点失败或运行被取消而没有执行） */
export type RunEvent =
  | { type: 'node-start'; nodeId: string }
  | { type: 'node-success'; nodeId: string; output: unknown; durationMs: number }
  | { type: 'node-error'; nodeId: string; error: unknown; durationMs: number }
  | { type: 'node-skip'; nodeId: string }

export interface RunOptions {
  /** 取消运行 */
  signal?: AbortSignal
  /** 运行事件的回调，可用于在画布上高亮「正在执行」的节点、打印日志等 */
  onEvent?: (event: RunEvent) => void
}

/** 一次成功运行的结果 */
export interface RunResult {
  /** 实际执行顺序（拓扑序） */
  order: string[]
  /** 每个节点的输出，key 为节点 id */
  outputs: Record<string, unknown>
  /** 每个节点的执行详情 */
  nodes: Record<string, NodeRunInfo>
}
