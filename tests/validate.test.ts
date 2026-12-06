import { describe, expect, it } from 'vitest'
import { FlowError } from '../src'
import { validateFlow } from '../src/runner'
import { catchError, makeEdge, makeNode } from './helpers'

describe('validateFlow 流程校验', () => {
  it('合法的流程返回拓扑顺序', () => {
    const order = validateFlow({
      nodes: [makeNode('t', 'b'), makeNode('t', 'a')],
      edges: [makeEdge('a', 'b')],
    })
    expect(order).toEqual(['a', 'b'])
  })

  it.each([
    ['不是对象', null],
    ['缺少 edges', { nodes: [] }],
    ['nodes 不是数组', { nodes: {}, edges: [] }],
    ['节点缺少 type', { nodes: [{ id: 'a' }], edges: [] }],
    ['连线缺少 target', { nodes: [{ id: 'a', type: 't' }], edges: [{ source: 'a' }] }],
  ])('%s 时报 INVALID_FLOW', (_name, input) => {
    expect(catchError(() => validateFlow(input))).toMatchObject({
      name: 'FlowError',
      code: 'INVALID_FLOW',
    })
  })

  it('节点 id 重复时报错', () => {
    const error = catchError(() =>
      validateFlow({ nodes: [makeNode('t', 'a'), makeNode('t', 'a')], edges: [] }),
    )
    expect(error).toMatchObject({ code: 'INVALID_FLOW' })
    expect((error as FlowError).message).toContain('重复')
  })

  it('节点 id 不能使用 __proto__（它会破坏以节点 id 为 key 的运行结果）', () => {
    const error = catchError(() =>
      validateFlow({ nodes: [makeNode('t', '__proto__')], edges: [] }),
    )
    expect(error).toMatchObject({ code: 'INVALID_FLOW' })
  })

  it('连线引用了不存在的节点时报错', () => {
    const error = catchError(() =>
      validateFlow({ nodes: [makeNode('t', 'a')], edges: [makeEdge('a', 'ghost')] }),
    )
    expect(error).toMatchObject({ code: 'INVALID_FLOW' })
    expect((error as FlowError).message).toContain('ghost')
  })

  it('重复的连线会报错', () => {
    const nodes = [makeNode('t', 'a'), makeNode('t', 'b')]
    expect(() => validateFlow({ nodes, edges: [makeEdge('a', 'b'), makeEdge('a', 'b')] })).toThrowError(FlowError)
  })

  it('两端相同但连接点不同的连线不算重复', () => {
    const nodes = [makeNode('t', 'a'), makeNode('t', 'b')]
    const edges = [
      { id: 'e1', source: 'a', target: 'b', targetHandle: 'x' },
      { id: 'e2', source: 'a', target: 'b', targetHandle: 'y' },
    ]
    expect(validateFlow({ nodes, edges })).toEqual(['a', 'b'])
  })

  it('有环时报 CYCLE 错误', () => {
    const error = catchError(() =>
      validateFlow({
        nodes: [makeNode('t', 'a'), makeNode('t', 'b')],
        edges: [makeEdge('a', 'b'), makeEdge('b', 'a')],
      }),
    )
    expect(error).toMatchObject({ code: 'CYCLE' })
  })
})
