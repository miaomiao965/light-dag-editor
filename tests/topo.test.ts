import { describe, expect, it } from 'vitest'
import { FlowError } from '../src'
import { topologicalSort } from '../src/runner'
import { catchError, makeEdge, makeNode } from './helpers'

describe('topologicalSort 拓扑排序', () => {
  it('线性流程 a → b → c 按连线顺序执行', () => {
    const order = topologicalSort(
      [makeNode('t', 'a'), makeNode('t', 'b'), makeNode('t', 'c')],
      [makeEdge('a', 'b'), makeEdge('b', 'c')],
    )
    expect(order).toEqual(['a', 'b', 'c'])
  })

  it('节点的输入顺序是乱的，也能排出正确的执行顺序', () => {
    const order = topologicalSort(
      [makeNode('t', 'c'), makeNode('t', 'a'), makeNode('t', 'b')],
      [makeEdge('a', 'b'), makeEdge('b', 'c')],
    )
    expect(order).toEqual(['a', 'b', 'c'])
  })

  it('菱形流程：a 最先执行，d 最后执行，b、c 夹在中间', () => {
    const order = topologicalSort(
      ['a', 'b', 'c', 'd'].map((id) => makeNode('t', id)),
      [makeEdge('a', 'b'), makeEdge('a', 'c'), makeEdge('b', 'd'), makeEdge('c', 'd')],
    )
    expect(order[0]).toBe('a')
    expect(order[3]).toBe('d')
    expect(order.indexOf('b')).toBeGreaterThan(order.indexOf('a'))
    expect(order.indexOf('c')).toBeGreaterThan(order.indexOf('a'))
    expect(order.indexOf('d')).toBeGreaterThan(order.indexOf('b'))
    expect(order.indexOf('d')).toBeGreaterThan(order.indexOf('c'))
  })

  it('同一层的节点保持输入顺序，结果稳定可复现', () => {
    const nodes = [makeNode('t', 'x'), makeNode('t', 'y'), makeNode('t', 'z')]
    const edges = [makeEdge('x', 'z')]
    expect(topologicalSort(nodes, edges)).toEqual(['x', 'y', 'z'])
    expect(topologicalSort(nodes, edges)).toEqual(['x', 'y', 'z'])
  })

  it('互不相连的节点按输入顺序返回', () => {
    const order = topologicalSort([makeNode('t', 'a'), makeNode('t', 'b'), makeNode('t', 'c')], [])
    expect(order).toEqual(['a', 'b', 'c'])
  })

  it('空流程返回空数组', () => {
    expect(topologicalSort([], [])).toEqual([])
  })

  it('存在环时抛出 FlowError（code 为 CYCLE），并指出涉及环节点', () => {
    const error = catchError(() =>
      topologicalSort(
        [makeNode('t', 'a'), makeNode('t', 'b'), makeNode('t', 'c'), makeNode('t', 'd')],
        [makeEdge('a', 'b'), makeEdge('b', 'c'), makeEdge('c', 'b'), makeEdge('c', 'd')],
      ),
    )

    expect(error).toBeInstanceOf(FlowError)
    expect(error).toMatchObject({ code: 'CYCLE' })
    expect((error as FlowError).message).toContain('b、c')
  })

  it('节点连接自己也是环', () => {
    expect(catchError(() => topologicalSort([makeNode('t', 'a')], [makeEdge('a', 'a')]))).toMatchObject({
      code: 'CYCLE',
    })
  })
})
