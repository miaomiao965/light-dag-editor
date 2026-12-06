import { afterEach, describe, expect, it } from 'vitest'
import { builtinNodes, getNodeDefinition, hasNodeType, listNodeDefinitions, registerNode, unregisterNode } from '../src/nodes'
import { registerBuiltinNodes } from '../src/nodes/registry'
import { runFlow } from '../src/runner'
import type { NodeDefinition } from '../src/types'
import { makeEdge, makeNode } from './helpers'

// 每个用例注册的节点类型，用例结束后统一注销，不影响内置节点
const registered: string[] = []
const add = <TConfig extends object, TOutput>(definition: NodeDefinition<TConfig, TOutput>) => {
  registerNode(definition)
  registered.push(definition.type)
}

afterEach(() => {
  while (registered.length > 0) {
    unregisterNode(registered.pop()!)
  }
})

describe('节点注册表', () => {
  it('注册后可以按 type 查到', () => {
    const definition: NodeDefinition = { type: 'registry:double', label: '乘以二', execute: (ctx) => ctx.inputs }

    expect(hasNodeType('registry:double')).toBe(false)
    add(definition)

    expect(hasNodeType('registry:double')).toBe(true)
    expect(getNodeDefinition('registry:double')).toBe(definition)
    expect(getNodeDefinition('registry:not-exists')).toBeUndefined()
  })

  it('listNodeDefinitions 按注册顺序列出所有节点（包含内置的 hello / print）', () => {
    add({ type: 'registry:first', label: '第一个', execute: () => 1 })
    add({ type: 'registry:second', label: '第二个', execute: () => 2 })

    const types = listNodeDefinitions().map((definition) => definition.type)
    expect(types.slice(0, 2)).toEqual(['hello', 'print'])
    expect(types.slice(-2)).toEqual(['registry:first', 'registry:second'])
  })

  it('同一个 type 注册两次会报错', () => {
    add({ type: 'registry:duplicate', label: 'x', execute: () => 1 })

    expect(() => add({ type: 'registry:duplicate', label: 'y', execute: () => 2 })).toThrowError(
      '节点类型「registry:duplicate」已经注册过了',
    )
  })

  it('unregisterNode 可以注销节点类型', () => {
    // 注销一个不存在的类型返回 false
    expect(unregisterNode('registry:not-exists')).toBe(false)

    add({ type: 'registry:temp', label: '临时', execute: () => 1 })
    expect(unregisterNode('registry:temp')).toBe(true)
    expect(hasNodeType('registry:temp')).toBe(false)
  })

  it('registerBuiltinNodes：重新注册时用新定义覆盖同名旧定义，并注销已经移除的内置类型', async () => {
    // 模拟开发时热更新：同一个 type 的节点定义换了一版
    const version1: NodeDefinition = { type: 'builtin:counter', label: 'v1', execute: () => 'v1' }
    const version2: NodeDefinition = { type: 'builtin:counter', label: 'v2', execute: () => 'v2' }

    registerBuiltinNodes([...builtinNodes, version1])
    await expect(runFlow({ nodes: [makeNode('builtin:counter', 'a')], edges: [] })).resolves.toMatchObject({
      outputs: { a: 'v1' },
    })

    registerBuiltinNodes([...builtinNodes, version2])
    expect(getNodeDefinition('builtin:counter')).toBe(version2)
    await expect(runFlow({ nodes: [makeNode('builtin:counter', 'a')], edges: [] })).resolves.toMatchObject({
      outputs: { a: 'v2' },
    })

    // 内置列表里去掉这个类型后，它被注销；其余内置节点不受影响
    registerBuiltinNodes(builtinNodes)
    expect(hasNodeType('builtin:counter')).toBe(false)
    expect(listNodeDefinitions().map((definition) => definition.type)).toEqual(['hello', 'print'])
  })

  it('新注册的节点类型可以直接被 runFlow 执行，和内置节点混用也没有问题', async () => {
    // 一个自定义节点：把所有上游输出转成大写后拼接起来
    add({
      type: 'registry:uppercase-join',
      label: '转大写并拼接',
      description: '把上游输出转成大写后拼在一起',
      defaultConfig: { separator: ', ' },
      execute: async ({ config, inputs }) => Object.values(inputs).join(config.separator).toUpperCase(),
    })

    const result = await runFlow({
      nodes: [
        makeNode('hello', 'a'),
        { ...makeNode('hello', 'b'), data: { name: 'React' } },
        makeNode('registry:uppercase-join', 'c'),
      ],
      edges: [makeEdge('a', 'c'), makeEdge('b', 'c')],
    })

    expect(result.order).toEqual(['a', 'b', 'c'])
    expect(result.outputs.c).toBe('HELLO, WORLD!, HELLO, REACT!')
  })

  it('注销后，再运行引用了该类型的流程会报 UNKNOWN_NODE_TYPE', async () => {
    add({ type: 'registry:temp', label: '临时', execute: () => 1 })
    unregisterNode('registry:temp')

    await expect(runFlow({ nodes: [makeNode('registry:temp', 'a')], edges: [] })).rejects.toMatchObject({
      code: 'UNKNOWN_NODE_TYPE',
    })
  })
})
