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

/** 当前内置节点占用的类型。记下来是为了内置节点有增减时能清理干净 */
let builtinTypes: string[] = []

/**
 * 注册（或替换）全部内置节点，供 nodes/index.ts 使用。
 *
 * 开发时 nodes/index.ts 会被开发服务器反复重新加载：每次都调用这个函数，
 * 新的节点定义会覆盖同名的旧定义，已经删除的内置类型会被注销。
 * 这样修改内置节点的代码后，不用刷新页面就能生效。
 *
 * 和 registerNode 不同，这里同名不报错，而是直接覆盖。
 */
export function registerBuiltinNodes(definitions: readonly AnyNodeDefinition[]): void {
  const types = definitions.map((definition) => definition.type)

  for (const type of builtinTypes) {
    if (!types.includes(type)) {
      registry.delete(type)
    }
  }
  for (const definition of definitions) {
    registry.set(definition.type, definition)
  }

  builtinTypes = types
}
