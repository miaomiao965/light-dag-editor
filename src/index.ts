/**
 * 组件库入口。外部通过 `import { ... } from 'light-dag-editor'` 使用这里的导出。
 */

// ----- 类型 -----
export type {
  ExecutableEdge,
  ExecutableFlow,
  ExecutableNode,
  FlowEdge,
  FlowJSON,
  FlowNode,
  FlowNodeData,
  FlowPosition,
  NodeContext,
  NodeDefinition,
  NodeExecutor,
  NodeRunInfo,
  NodeRunStatus,
  NodeStatusMap,
  RunEvent,
  RunOptions,
  RunResult,
} from './types'
export type { FlowErrorCode } from './errors'
export type { HelloConfig } from './nodes/hello'
export type { PrintConfig } from './nodes/print'
export type { TopoEdge, TopoNode } from './runner/topo'

// ----- 错误 -----
export { FlowError } from './errors'

// ----- 执行引擎 -----
export { runFlow, topologicalSort, validateFlow } from './runner'

// ----- 节点注册 -----
export {
  getNodeDefinition,
  hasNodeType,
  helloNode,
  listNodeDefinitions,
  printNode,
  registerNode,
  unregisterNode,
} from './nodes'
export type { AnyNodeDefinition } from './nodes'

// ----- 组件与 Hook -----
export { DagEditor, NodePalette } from './components'
export type { DagEditorProps, NodePaletteProps } from './components'
export { useFlowRunner } from './hooks/useFlowRunner'
export type { FlowRunner, FlowRunnerState, FlowRunStatus } from './hooks/useFlowRunner'

// ----- 画布连线规则（自己实现画布、需要判断连线是否合法时可以用到）-----
export { isConnectionAllowed, wouldCreateCycle } from './utils/graph'

// ----- 工具函数：流程的保存 / 导出 / 导入 -----
export {
  createEmptyFlow,
  downloadFlow,
  normalizeFlow,
  parseFlow,
  stringifyFlow,
} from './utils/flowJson'
export { getTypeColor } from './utils/color'
