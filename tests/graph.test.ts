import { describe, expect, it } from 'vitest'
import { isConnectionAllowed, wouldCreateCycle } from '../src'
import { makeEdge } from './helpers'

describe('wouldCreateCycle', () => {
  const edges = [makeEdge('a', 'b'), makeEdge('b', 'c')]

  it('顺着现有方向连线不会形成环', () => {
    expect(wouldCreateCycle(edges, 'c', 'd')).toBe(false)
    expect(wouldCreateCycle(edges, 'a', 'c')).toBe(false)
  })

  it('从下游连回上游会形成环', () => {
    expect(wouldCreateCycle(edges, 'c', 'a')).toBe(true)
    expect(wouldCreateCycle(edges, 'b', 'a')).toBe(true)
  })

  it('节点连接自己是环', () => {
    expect(wouldCreateCycle(edges, 'a', 'a')).toBe(true)
    expect(wouldCreateCycle([], 'a', 'a')).toBe(true)
  })

  it('没有连通的节点之间怎么连都不会形成环', () => {
    expect(wouldCreateCycle(edges, 'x', 'a')).toBe(false)
    expect(wouldCreateCycle(edges, 'c', 'x')).toBe(false)
  })
})

describe('isConnectionAllowed', () => {
  const edges = [makeEdge('a', 'b')]

  it('允许普通的、不重复、不成环的连线', () => {
    expect(isConnectionAllowed({ source: 'b', target: 'c' }, edges)).toBe(true)
  })

  it('两端不全时不允许（例如把线拖到空白处）', () => {
    expect(isConnectionAllowed({ source: 'a', target: '' }, edges)).toBe(false)
    expect(isConnectionAllowed({ source: '', target: 'b' }, edges)).toBe(false)
  })

  it('不允许重复的连线', () => {
    expect(isConnectionAllowed({ source: 'a', target: 'b', sourceHandle: null, targetHandle: null }, edges)).toBe(
      false,
    )
  })

  it('连接点不同时不算重复', () => {
    expect(isConnectionAllowed({ source: 'a', target: 'b', sourceHandle: 'out-2' }, edges)).toBe(true)
  })

  it('不允许连出环', () => {
    expect(isConnectionAllowed({ source: 'b', target: 'a' }, edges)).toBe(false)
    expect(isConnectionAllowed({ source: 'a', target: 'a' }, edges)).toBe(false)
  })
})
