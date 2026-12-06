/**
 * 内置节点在这里统一注册。
 * 新增节点类型时：在 nodes/ 下新建一个文件导出节点定义，然后加到 builtinNodes 数组即可。
 */
import { helloNode } from './hello'
import { printNode } from './print'
import { getNodeDefinition, registerNode, type AnyNodeDefinition } from './registry'

/** 所有内置节点 */
export const builtinNodes: readonly AnyNodeDefinition[] = [helloNode, printNode]

export type { HelloConfig } from './hello'
export type { PrintConfig } from './print'
export { helloNode } from './hello'
export { printNode } from './print'
export { getNodeDefinition, hasNodeType, listNodeDefinitions, unregisterNode } from './registry'
export type { AnyNodeDefinition } from './registry'
export { registerNode }

for (const node of builtinNodes) {
  // 加一层判断，避免重复注册报错（例如测试里手动注册过同名节点）
  if (!getNodeDefinition(node.type)) {
    registerNode(node)
  }
}
