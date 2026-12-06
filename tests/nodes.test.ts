import { afterEach, describe, expect, it, vi } from 'vitest'
import { helloNode, printNode, runFlow } from '../src'
import { makeEdge, makeNode } from './helpers'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('内置节点：hello', () => {
  it('默认输出 Hello, World!', async () => {
    const result = await runFlow({ nodes: [makeNode('hello', 'a')], edges: [] })
    expect(result.outputs.a).toBe('Hello, World!')
  })

  it('读取配置里的 name', async () => {
    const result = await runFlow({
      nodes: [{ ...makeNode('hello', 'a'), data: { name: 'React' } }],
      edges: [],
    })
    expect(result.outputs.a).toBe('Hello, React!')
  })

  it('name 配置为空字符串时回退到 World', async () => {
    const result = await runFlow({
      nodes: [{ ...makeNode('hello', 'a'), data: { name: '' } }],
      edges: [],
    })
    expect(result.outputs.a).toBe('Hello, World!')
  })

  it('节点定义里带有默认配置和说明', () => {
    expect(helloNode.defaultConfig).toEqual({ name: 'World' })
    expect(helloNode.description).toBeTruthy()
  })
})

describe('内置节点：print', () => {
  it('用 console.log 打印所有上游的输出', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    const result = await runFlow(
      {
        nodes: [
          { ...makeNode('hello', 'a'), data: { name: 'React' } },
          { ...makeNode('hello', 'b'), data: { name: 'Flow' } },
          makeNode('print', 'c'),
        ],
        edges: [makeEdge('a', 'c'), makeEdge('b', 'c')],
      },
    )

    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('[print]', 'Hello, React!', 'Hello, Flow!')
    // 多个上游时，输出是它们组成的数组
    expect(result.outputs.c).toEqual(['Hello, React!', 'Hello, Flow!'])
  })

  it('只有一个上游时原样透传输出，所以可以串在流程中间', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    const result = await runFlow({
      nodes: [makeNode('hello', 'a'), makeNode('print', 'b'), makeNode('print', 'c')],
      edges: [makeEdge('a', 'b'), makeEdge('b', 'c')],
    })

    expect(log).toHaveBeenCalledTimes(2)
    expect(result.outputs.b).toBe('Hello, World!')
    expect(result.outputs.c).toBe('Hello, World!')
  })

  it('支持通过 prefix 配置修改日志前缀', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    await runFlow({
      nodes: [makeNode('hello', 'a'), { ...makeNode('print', 'b'), data: { prefix: '>>>' } }],
      edges: [makeEdge('a', 'b')],
    })

    expect(log).toHaveBeenCalledWith('>>>', 'Hello, World!')
    expect(printNode.defaultConfig).toEqual({ prefix: '[print]' })
  })
})
