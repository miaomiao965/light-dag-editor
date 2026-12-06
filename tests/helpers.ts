import { FlowError } from '../src/errors'
import type { FlowEdge, FlowNode } from '../src/types'

let sequence = 0

/** 造一个测试用的节点。坐标固定为 (0, 0)，执行引擎不关心坐标 */
export function makeNode(type: string, id = `n${++sequence}`): FlowNode {
  return { id, type, position: { x: 0, y: 0 } }
}

/** 造一条测试用的连线 */
export function makeEdge(source: string, target: string): FlowEdge {
  return { id: `${source}->${target}`, source, target }
}

/** 等待指定毫秒 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 等待 promise 失败，并把它抛出的错误作为 FlowError 返回。如果 promise 成功了，测试直接失败 */
export async function failureOf(promise: Promise<unknown>): Promise<FlowError> {
  try {
    await promise
  } catch (error) {
    return error as FlowError
  }
  throw new Error('期望这个 promise 被拒绝，但它成功了')
}

/** 运行 fn 并把它抛出的错误返回出来，方便对错误做断言（没有抛错时返回 undefined） */
export function catchError(fn: () => unknown): unknown {
  try {
    fn()
    return undefined
  } catch (error) {
    return error
  }
}
