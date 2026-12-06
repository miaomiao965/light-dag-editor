import type { NodeDefinition } from '../types'

/**
 * 注册表里存放的节点定义是「任意配置类型」的，统一擦除泛型。
 * 节点配置在执行时以 unknown 记录的形式传入，由各节点自己的执行函数理解。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyNodeDefinition = NodeDefinition<any, any>

/** 全局节点注册表：type → 节点定义 */
const registry = new Map<string, AnyNodeDefinition>()

/**
 * 注册一个节点类型。
 * 注册后，节点面板会自动出现这个节点，执行引擎也能找到它的执行函数。
 *
 * @example
 * registerNode({
 *   type: 'uppercase',
 *   label: '转大写',
 *   execute: ({ inputs }) => String(Object.values(inputs)[0]).toUpperCase(),
 * })
 */
export function registerNode<TConfig extends object, TOutput>(
  definition: NodeDefinition<TConfig, TOutput>,
): NodeDefinition<TConfig, TOutput> {
  const { type } = definition

  if (!type || typeof type !== 'string') {
    throw new TypeError('注册节点时必须提供非空的字符串 type')
  }
  if (registry.has(type)) {
    throw new Error(`节点类型「${type}」已经注册过了，请换一个 type，或先调用 unregisterNode('${type}')`)
  }

  registry.set(type, definition as AnyNodeDefinition)
  return definition
}

/** 注销一个节点类型。返回是否真的注销了（type 不存在时返回 false） */
export function unregisterNode(type: string): boolean {
  return registry.delete(type)
}

/** 按 type 查找节点定义，找不到返回 undefined */
export function getNodeDefinition(type: string): AnyNodeDefinition | undefined {
  return registry.get(type)
}

/** 判断某个节点类型是否已注册 */
export function hasNodeType(type: string): boolean {
  return registry.has(type)
}

/** 列出所有已注册的节点定义（按注册顺序） */
export function listNodeDefinitions(): AnyNodeDefinition[] {
  return [...registry.values()]
}
