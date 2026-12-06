import { describe, expect, it } from 'vitest'
import { createEmptyFlow, normalizeFlow, parseFlow, stringifyFlow, type FlowJSON } from '../src'
import { catchError } from './helpers'

const flow: FlowJSON = {
  nodes: [
    { id: 'a', type: 'hello', position: { x: 80, y: 120 }, data: { name: 'World' } },
    { id: 'b', type: 'print', position: { x: 400, y: 200 } },
  ],
  edges: [{ id: 'e1', source: 'a', target: 'b' }],
}

describe('流程的 JSON 序列化与解析', () => {
  it('createEmptyFlow 创建一个空流程', () => {
    expect(createEmptyFlow()).toEqual({ nodes: [], edges: [] })
  })

  it('stringifyFlow 输出带缩进的 JSON，只包含 nodes 和 edges', () => {
    const text = stringifyFlow(flow)

    expect(text).toMatch(/^\{\n {2}"nodes": \[\n {4}\{\n {6}"id": "a"/)
    expect(JSON.parse(text)).toEqual(flow)
  })

  it('parseFlow 把 JSON 文本还原成流程：导出的内容可以原样再导入', () => {
    const roundTrip = parseFlow(stringifyFlow(flow))

    expect(roundTrip).toEqual(flow)
    expect(stringifyFlow(roundTrip)).toBe(stringifyFlow(flow))
  })

  it('normalizeFlow 丢掉界面状态等多余字段，只保留协议里定义的内容', () => {
    const normalized = normalizeFlow({
      nodes: [
        { id: 'a', type: 'hello', position: { x: 1, y: 2 }, selected: true, measured: { width: 184 } },
        { id: 'b', type: 'print', position: { x: 3, y: 4 }, data: '不是对象，应被丢弃' },
      ],
      edges: [{ source: 'a', target: 'b', selected: true, animated: true }],
    })

    expect(normalized).toEqual({
      nodes: [
        { id: 'a', type: 'hello', position: { x: 1, y: 2 } },
        { id: 'b', type: 'print', position: { x: 3, y: 4 } },
      ],
      edges: [{ id: expect.any(String), source: 'a', target: 'b' }],
    })
  })

  it('缺少坐标和连线 id 时自动补上', () => {
    const normalized = normalizeFlow({
      nodes: [{ id: 'a', type: 'hello' }, { id: 'b', type: 'print' }],
      edges: [{ source: 'a', target: 'b' }],
    })

    expect(normalized.nodes.map((node) => node.position)).toEqual([
      { x: 80, y: 80 },
      { x: 120, y: 112 },
    ])
    expect(normalized.edges[0].id).toBeTruthy()
  })

  it('坐标取整，保持 JSON 整洁', () => {
    const normalized = normalizeFlow({
      nodes: [{ id: 'a', type: 'hello', position: { x: 80.4, y: 119.6 } }],
      edges: [],
    })
    expect(normalized.nodes[0].position).toEqual({ x: 80, y: 120 })
  })

  it('JSON 格式有误时抛出 INVALID_FLOW', () => {
    expect(catchError(() => parseFlow('{ not json'))).toMatchObject({ code: 'INVALID_FLOW' })
    expect(catchError(() => parseFlow(''))).toMatchObject({ code: 'INVALID_FLOW' })
  })

  it.each([
    ['不是流程结构', '[1, 2, 3]'],
    ['引用了不存在的节点', '{"nodes":[{"id":"a","type":"hello"}],"edges":[{"source":"a","target":"ghost"}]}'],
    ['有环', '{"nodes":[{"id":"a","type":"hello"},{"id":"b","type":"print"}],"edges":[{"source":"a","target":"b"},{"source":"b","target":"a"}]}'],
  ])('%s 的 JSON 无法导入', (_name, text) => {
    expect(catchError(() => parseFlow(text))).toMatchObject({ name: 'FlowError' })
  })

  it('允许导入包含未注册节点类型的流程（由执行引擎在运行时报错）', () => {
    const imported = parseFlow('{"nodes":[{"id":"a","type":"some-custom-node"}],"edges":[]}')
    expect(imported.nodes[0].type).toBe('some-custom-node')
  })
})
