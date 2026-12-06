import type { NodeDefinition } from '../types'

/** print 节点的配置 */
export interface PrintConfig {
  /** 日志前缀，默认 [print] */
  prefix?: string
}

/**
 * print 节点：把所有上游节点的输出打印到控制台。
 * 这是一个「消费上游输出」的示例 —— 通过 ctx.inputs 拿到上游结果。
 */
export const printNode: NodeDefinition<PrintConfig, unknown> = {
  type: 'print',
  label: 'Print',
  description: '打印上游节点的输出',
  defaultConfig: { prefix: '[print]' },
  execute: async ({ config, inputs }) => {
    const values = Object.values(inputs)
    console.log(config.prefix ?? '[print]', ...values)

    // 只有一个上游时原样透传；多个上游时合并成数组。这样 print 可以继续向后连接。
    return values.length === 1 ? values[0] : values
  },
}
