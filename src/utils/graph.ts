import type { TopoEdge } from '../runner/topo'

/** 连线（或正在拖出的连接）两端的信息 */
export interface ConnectionLike extends TopoEdge {
  sourceHandle?: string | null
  targetHandle?: string | null
}

const sameConnection = (a: ConnectionLike, b: ConnectionLike) =>
  a.source === b.source &&
  a.target === b.target &&
  (a.sourceHandle ?? null) === (b.sourceHandle ?? null) &&
  (a.targetHandle ?? null) === (b.targetHandle ?? null)

/**
 * 判断画布上的一条连线是否允许建立：
 * 两端必须都是节点、不能自连、不能重复、不能形成环。
 */
export function isConnectionAllowed(connection: ConnectionLike, edges: ConnectionLike[]): boolean {
  const { source, target } = connection
  if (!source || !target) {
    return false
  }
  if (edges.some((edge) => sameConnection(edge, connection))) {
    return false
  }
  return !wouldCreateCycle(edges, source, target)
}

/**
 * 判断「如果新增一条 source → target 的连线，会不会形成环」。
 * 做法：从 target 出发沿着已有连线往下走，如果能走到 source，新增连线就会闭合成环。
 *
 * 用在画布上：拖出连线时实时判断，不让用户连出一个有环的流程。
 */
export function wouldCreateCycle(edges: TopoEdge[], source: string, target: string): boolean {
  // 节点连自己也是环
  if (source === target) {
    return true
  }

  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    const targets = outgoing.get(edge.source)
    if (targets) {
      targets.push(edge.target)
    } else {
      outgoing.set(edge.source, [edge.target])
    }
  }

  const stack = [target]
  const visited = new Set<string>()
  while (stack.length > 0) {
    const current = stack.pop()!
    if (current === source) {
      return true
    }
    if (visited.has(current)) {
      continue
    }
    visited.add(current)
    stack.push(...(outgoing.get(current) ?? []))
  }

  return false
}
