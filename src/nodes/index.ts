/**
 * 内置节点在这里统一注册。
 * 新增节点类型时：在 nodes/ 下新建一个文件导出节点定义，然后加到 builtinNodes 数组即可。
 */
import { helloNode } from './hello'
import { printNode } from './print'
import { registerBuiltinNodes, registerNode, type AnyNodeDefinition } from './registry'

/** 所有内置节点 */
export const builtinNodes: readonly AnyNodeDefinition[] = [helloNode, printNode]

export type { HelloConfig } from './hello'
export type { PrintConfig } from './print'
export { helloNode } from './hello'
export { printNode } from './print'
export { getNodeDefinition, hasNodeType, listNodeDefinitions, unregisterNode } from './registry'
export type { AnyNodeDefinition } from './registry'
export { registerNode }

// 开发时这个模块会被热更新反复加载，registerBuiltinNodes 会用新定义覆盖旧定义
registerBuiltinNodes(builtinNodes)
