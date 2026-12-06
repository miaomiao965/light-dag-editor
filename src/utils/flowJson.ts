import { FlowError } from '../errors'
import { validateFlow } from '../runner/validate'
import type { FlowEdge, FlowJSON, FlowPosition } from '../types'
import { isRecord } from './guard'
import { createId } from './id'

/** 创建一个空流程 */
export function createEmptyFlow(): FlowJSON {
  return { nodes: [], edges: [] }
}

/** 把流程序列化成格式化的 JSON 字符串 */
export function stringifyFlow(flow: FlowJSON, space = 2): string {
  return JSON.stringify({ nodes: flow.nodes, edges: flow.edges }, null, space)
}

/**
 * 把任意数据（通常是 JSON.parse 的结果）转换成规范的 FlowJSON。
 *
 * 会做两件事：
 * 1. 校验结构，不合法时抛出 FlowError；
 * 2. 只保留协议里定义的字段，丢掉选中态之类的界面状态；缺少坐标的节点按顺序错开摆放。
 *
 * @throws FlowError（code 为 INVALID_FLOW 或 CYCLE）
 */
export function normalizeFlow(input: unknown): FlowJSON {
  // 先完整校验一遍，有问题会带着具体原因抛出
  validateFlow(input)
  const raw = input as { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] }

  const nodes = raw.nodes.map((node, index) => {
    const position = toPosition(node.position, index)
    // data 只接受普通对象，其它值一律丢弃
    const data = isRecord(node.data) ? { data: { ...node.data } } : {}
    return { id: node.id as string, type: node.type as string, position, ...data }
  })

  const edges: FlowEdge[] = raw.edges.map((edge) => {
    const id = typeof edge.id === 'string' && edge.id ? edge.id : createId('e')
    const sourceHandle = pickHandle(edge.sourceHandle)
    const targetHandle = pickHandle(edge.targetHandle)
    return {
      id,
      source: edge.source as string,
      target: edge.target as string,
      ...(sourceHandle ? { sourceHandle } : {}),
      ...(targetHandle ? { targetHandle } : {}),
    }
  })

  return { nodes, edges }
}

/** 解析 JSON 文本并转换成规范的 FlowJSON */
export function parseFlow(text: string): FlowJSON {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (cause) {
    throw new FlowError('INVALID_FLOW', 'JSON 格式有误，无法解析', { cause })
  }
  return normalizeFlow(parsed)
}

/** 在浏览器里把流程下载成 .json 文件 */
export function downloadFlow(flow: FlowJSON, filename = 'flow.json'): void {
  const blob = new Blob([stringifyFlow(flow)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

/** 坐标必须是 { x, y } 且都是数字，否则给一个按顺序错开的默认位置 */
function toPosition(value: unknown, index: number): FlowPosition {
  if (isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number') {
    return { x: Math.round(value.x), y: Math.round(value.y) }
  }
  return { x: 80 + (index % 5) * 40, y: 80 + index * 32 }
}

/** 连接点 id 只接受非空字符串 */
function pickHandle(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}
