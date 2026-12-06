import type { NodeDefinition } from '../types'

/** hello 节点的配置 */
export interface HelloConfig {
  /** 要问候的名字，默认 World */
  name?: string
}

/**
 * hello 节点：输出一句问候语。
 * 这是一个「起始节点」的示例 —— 不依赖上游，只读取自己的配置。
 */
export const helloNode: NodeDefinition<HelloConfig, string> = {
  type: 'hello',
  label: 'Hello',
  description: '输出一句问候语',
  defaultConfig: { name: 'World' },
  execute: async ({ config }) => `Hello, ${config.name || 'World'}!`,
}
