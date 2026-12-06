import { FlowError } from '../errors'

/** 拓扑排序只关心节点的 id */
export interface TopoNode {
  id: string
}

/** 拓扑排序只关心连线的两端 */
export interface TopoEdge {
  source: string
  target: string
}

/**
 * 拓扑排序（Kahn 算法，按入度层层消解）。
 *
 * 1. 统计每个节点的入度（有多少条线连进来）；
 * 2. 入度为 0 的节点没有任何上游，可以最先执行；
 * 3. 每取出一个节点，就把它的下游节点入度减 1，减到 0 时加入队列；
 * 4. 如果最后还有节点的入度 > 0，说明这些节点处在一个环里，无法排序。
 *
 * @returns 节点 id 的执行顺序。同一层内保持输入顺序，结果稳定可复现
 * @throws FlowError（code 为 CYCLE）当流程中存在环
 */
export function topologicalSort(nodes: TopoNode[], edges: TopoEdge[]): string[] {
  const inDegree = new Map<string, number>()
  const outgoing = new Map<string, string[]>()

  for (const node of nodes) {
    inDegree.set(node.id, 0)
    outgoing.set(node.id, [])
  }
  for (const edge of edges) {
    outgoing.get(edge.source)?.push(edge.target)
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
  }

  // 队列里始终是「当前入度为 0」的节点
  const queue = nodes.filter((node) => inDegree.get(node.id) === 0).map((node) => node.id)
  const order: string[] = []

  while (queue.length > 0) {
    // 从队首取出，保证是广度优先，同层节点的相对顺序与输入一致
    const id = queue.shift()!
    order.push(id)

    for (const next of outgoing.get(id) ?? []) {
      const remaining = (inDegree.get(next) ?? 0) - 1
      inDegree.set(next, remaining)
      if (remaining === 0) {
        queue.push(next)
      }
    }
  }

  if (order.length !== nodes.length) {
    const cyclic = nodes.filter((node) => (inDegree.get(node.id) ?? 0) > 0).map((node) => node.id)
    throw new FlowError('CYCLE', `流程中存在环，无法确定执行顺序。涉及节点：${cyclic.join('、')}`)
  }

  return order
}
