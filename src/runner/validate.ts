import { FlowError } from '../errors'
import { isRecord } from '../utils/guard'
import { topologicalSort, type TopoEdge, type TopoNode } from './topo'

/**
 * 校验流程结构是否合法，并返回拓扑顺序。
 * 在执行任何节点之前调用，可以把问题一次性暴露出来。
 *
 * 检查项：节点 id 是否合法 / 重复、连线是否引用了不存在的节点、
 * 是否有重复连线或自环、流程中是否存在环。
 *
 * @param flow 待校验的流程，可以是从 JSON 解析出来的任意数据
 * @returns 节点 id 的执行顺序
 * @throws FlowError（code 为 INVALID_FLOW 或 CYCLE）
 */
export function validateFlow(flow: unknown): string[] {
  if (!isRecord(flow) || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) {
    throw new FlowError('INVALID_FLOW', '流程数据必须是一个包含 nodes 和 edges 数组的对象')
  }

  const nodeIds = new Set<string>()
  for (const node of flow.nodes) {
    if (!isRecord(node) || typeof node.id !== 'string' || !node.id) {
      throw new FlowError('INVALID_FLOW', '流程中存在缺少 id 的节点')
    }
    if (typeof node.type !== 'string' || !node.type) {
      throw new FlowError('INVALID_FLOW', `节点「${node.id}」缺少 type（节点类型）`)
    }
    if (nodeIds.has(node.id)) {
      throw new FlowError('INVALID_FLOW', `节点 id 重复：${node.id}`)
    }
    // 运行结果会用「节点 id」作为对象的 key，__proto__ 在普通对象上会失效
    if (node.id === '__proto__') {
      throw new FlowError('INVALID_FLOW', '节点 id 不能使用 __proto__')
    }
    nodeIds.add(node.id)
  }

  const edgeKeys = new Set<string>()
  for (const edge of flow.edges) {
    if (!isRecord(edge)) {
      throw new FlowError('INVALID_FLOW', '流程中存在格式不正确的连线')
    }
    const { source, target } = edge
    if (typeof source !== 'string' || typeof target !== 'string') {
      throw new FlowError('INVALID_FLOW', '连线必须包含 source 和 target')
    }
    if (!nodeIds.has(source) || !nodeIds.has(target)) {
      throw new FlowError('INVALID_FLOW', `连线 ${source} → ${target} 引用了不存在的节点`)
    }
    if (source === target) {
      throw new FlowError('INVALID_FLOW', `节点「${source}」不能连接自己`)
    }

    const key = [source, edge.sourceHandle ?? '', target, edge.targetHandle ?? ''].join('|')
    if (edgeKeys.has(key)) {
      throw new FlowError('INVALID_FLOW', `重复的连线：${source} → ${target}`)
    }
    edgeKeys.add(key)
  }

  // 走到这里数据已经确认合法，断言成拓扑排序需要的类型
  return topologicalSort(flow.nodes as TopoNode[], flow.edges as TopoEdge[])
}
