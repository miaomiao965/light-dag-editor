import type { RunResult } from './types'

/**
 * 错误码：方便调用方按类型分别处理
 * - INVALID_FLOW    流程结构不合法：重复 id、悬空连线、JSON 格式错误等
 * - CYCLE           流程中存在环
 * - UNKNOWN_NODE_TYPE 流程里出现了没有注册过的节点类型
 * - NODE_FAILED     某个节点的执行函数抛出了错误
 * - ABORTED         运行被取消
 */
export type FlowErrorCode = 'INVALID_FLOW' | 'CYCLE' | 'UNKNOWN_NODE_TYPE' | 'NODE_FAILED' | 'ABORTED'

/** 流程相关的统一错误类型。调用方可以用 `error.code` 判断错误种类 */
export class FlowError extends Error {
  /** 错误码 */
  code: FlowErrorCode
  /** 与错误相关的节点 id（没有则为 undefined） */
  nodeId?: string
  /** 运行中断时，已经执行过的那部分结果 */
  result?: RunResult

  constructor(
    code: FlowErrorCode,
    message: string,
    options?: { cause?: unknown; nodeId?: string; result?: RunResult },
  ) {
    super(message, options)
    this.name = 'FlowError'
    this.code = code
    this.nodeId = options?.nodeId
    this.result = options?.result
  }
}
