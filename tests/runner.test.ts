import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FlowError } from '../src/errors'
import { registerNode, unregisterNode } from '../src/nodes'
import { runFlow } from '../src/runner'
import type { NodeContext, NodeDefinition, RunEvent } from '../src/types'
import { failureOf, makeEdge, makeNode, sleep } from './helpers'

/** 记录每个 echo 节点执行时拿到的上下文 */
let contexts: NodeContext[] = []

/** 测试用：节点执行时可以在这里塞一个动作，例如「取消运行」 */
let onExecute: (() => void) | undefined

/** 把上游输出原样返回，并记下自己的执行上下文 */
const echo = (ctx: NodeContext) => {
  contexts.push(ctx)
  return ctx.inputs
}

/** 这些测试专用的节点类型，在每个用例前注册、用例结束后注销 */
const definitions: NodeDefinition[] = [
  { type: 'test:echo', label: 'echo', execute: echo },
  { type: 'test:source', label: 'source', execute: () => '来自上游的输出' },
  {
    type: 'test:config',
    label: 'config',
    defaultConfig: { name: 'default', from: 'defaultConfig' },
    execute: echo,
  },
  { type: 'test:slow', label: 'slow', execute: () => sleep(10).then(() => 'slow done') },
  {
    type: 'test:fail',
    label: 'fail',
    execute: () => {
      throw new Error('boom')
    },
  },
  {
    type: 'test:throw-string',
    label: 'throw string',
    execute: () => {
      throw 'plain text'
    },
  },
  {
    // 在节点内部取消运行，然后正常返回
    type: 'test:abort',
    label: 'abort',
    execute: () => {
      onExecute?.()
      return 'started'
    },
  },
  {
    // 在节点内部取消运行，然后抛错
    type: 'test:abort-fail',
    label: 'abort and fail',
    execute: async () => {
      onExecute?.()
      await sleep(1)
      throw new Error('aborted by user')
    },
  },
]

beforeEach(() => {
  contexts = []
  onExecute = undefined
  for (const definition of definitions) {
    registerNode(definition)
  }
})

afterEach(() => {
  for (const definition of definitions) {
    unregisterNode(definition.type)
  }
})

/** 把节点 id 记到 events 里，返回收集到的事件 */
const collectEvents = () => {
  const events: RunEvent[] = []
  return { events, onEvent: (event: RunEvent) => events.push(event) }
}

const summary = (events: RunEvent[]) => events.map((event) => `${event.type}:${event.nodeId}`)

describe('runFlow 执行引擎', () => {
  it('按拓扑顺序执行节点，与节点的输入顺序无关', async () => {
    const result = await runFlow({
      nodes: [makeNode('test:echo', 'c'), makeNode('test:echo', 'a'), makeNode('test:echo', 'b')],
      edges: [makeEdge('a', 'b'), makeEdge('b', 'c')],
    })

    expect(result.order).toEqual(['a', 'b', 'c'])
    expect(contexts.map((ctx) => ctx.id)).toEqual(['a', 'b', 'c'])
  })

  it('把上游节点的输出传给下游节点，inputs 的 key 是上游节点 id', async () => {
    await runFlow({
      nodes: [makeNode('test:source', 'a'), makeNode('test:echo', 'b')],
      edges: [makeEdge('a', 'b')],
    })

    expect(contexts[0].inputs).toEqual({ a: '来自上游的输出' })
    expect(contexts[0].id).toBe('b')
    expect(contexts[0].type).toBe('test:echo')
  })

  it('多个上游汇聚到一个节点时，能拿到所有上游的输出', async () => {
    await runFlow({
      nodes: [makeNode('test:echo', 'a'), makeNode('test:echo', 'b'), makeNode('test:echo', 'c')],
      edges: [makeEdge('a', 'c'), makeEdge('b', 'c')],
    })

    // 没有上游的节点，inputs 是空对象
    expect(contexts.find((ctx) => ctx.id === 'a')?.inputs).toEqual({})
    expect(contexts.find((ctx) => ctx.id === 'c')?.inputs).toEqual({ a: {}, b: {} })
  })

  it('返回每个节点的输出和执行详情', async () => {
    const result = await runFlow({ nodes: [makeNode('test:slow', 'a')], edges: [] })

    expect(result.order).toEqual(['a'])
    expect(result.outputs).toEqual({ a: 'slow done' })
    expect(result.nodes.a.status).toBe('success')
    expect(result.nodes.a.output).toBe('slow done')
    expect(result.nodes.a.durationMs).toBeGreaterThanOrEqual(9)
  })

  it('会等异步节点执行完成后再执行下一个节点', async () => {
    await runFlow({
      nodes: [makeNode('test:echo', 'b'), makeNode('test:slow', 'a')],
      edges: [makeEdge('a', 'b')],
    })

    expect(contexts).toHaveLength(1)
    expect(contexts[0].inputs).toEqual({ a: 'slow done' })
  })

  it('运行过程中依次发出 node-start / node-success 事件', async () => {
    const { events, onEvent } = collectEvents()
    await runFlow(
      { nodes: [makeNode('test:source', 'a'), makeNode('test:echo', 'b')], edges: [makeEdge('a', 'b')] },
      { onEvent },
    )

    expect(summary(events)).toEqual([
      'node-start:a',
      'node-success:a',
      'node-start:b',
      'node-success:b',
    ])
    expect(events[1]).toMatchObject({ output: '来自上游的输出' })
    expect(events[3]).toMatchObject({ output: { a: '来自上游的输出' } })
  })

  it('节点配置 = 节点定义里的默认配置 + 流程里保存的配置', async () => {
    await runFlow({
      nodes: [makeNode('test:config', 'a'), { ...makeNode('test:config', 'b'), data: { name: 'custom' } }],
      edges: [],
    })

    expect(contexts[0].config).toEqual({ name: 'default', from: 'defaultConfig' })
    expect(contexts[1].config).toEqual({ name: 'custom', from: 'defaultConfig' })
  })

  it('空流程也能正常运行', async () => {
    await expect(runFlow({ nodes: [], edges: [] })).resolves.toEqual({ order: [], outputs: {}, nodes: {} })
  })

  it('节点类型没有注册时直接报错，不会执行任何节点', async () => {
    const run = runFlow({
      nodes: [makeNode('test:echo', 'a'), makeNode('test:ghost', 'b')],
      edges: [makeEdge('a', 'b')],
    })

    await expect(run).rejects.toBeInstanceOf(FlowError)
    await expect(run).rejects.toMatchObject({ code: 'UNKNOWN_NODE_TYPE', nodeId: 'b' })
    await expect(run).rejects.toThrow('test:ghost')
    expect(contexts).toHaveLength(0)
  })

  it('流程不合法（例如有环）时不会执行任何节点', async () => {
    const run = runFlow({
      nodes: [makeNode('test:echo', 'a'), makeNode('test:echo', 'b')],
      edges: [makeEdge('a', 'b'), makeEdge('b', 'a')],
    })

    await expect(run).rejects.toMatchObject({ code: 'CYCLE' })
    expect(contexts).toHaveLength(0)
  })

  it('某个节点执行失败时立即停止：后面的节点被跳过，并带上已经执行的结果', async () => {
    const { events, onEvent } = collectEvents()
    const run = runFlow(
      {
        nodes: [makeNode('test:echo', 'a'), makeNode('test:fail', 'b'), makeNode('test:echo', 'c')],
        edges: [makeEdge('a', 'b'), makeEdge('b', 'c')],
      },
      { onEvent },
    )

    await expect(run).rejects.toBeInstanceOf(FlowError)
    await expect(run).rejects.toMatchObject({ code: 'NODE_FAILED', nodeId: 'b' })
    await expect(run).rejects.toThrow('节点「b」（test:fail）执行失败：boom')

    const error = await failureOf(run)
    expect((error.cause as Error).message).toBe('boom')
    // a 成功、b 失败、c 被跳过
    expect(error.result?.nodes).toMatchObject({
      a: { status: 'success' },
      b: { status: 'error' },
      c: { status: 'skipped' },
    })
    expect(summary(events)).toEqual([
      'node-start:a',
      'node-success:a',
      'node-start:b',
      'node-error:b',
      'node-skip:c',
    ])
    expect(contexts.map((ctx) => ctx.id)).toEqual(['a'])
  })

  it('节点抛出的不是 Error（例如字符串）时，也能包装成 NODE_FAILED', async () => {
    const run = runFlow({ nodes: [makeNode('test:throw-string', 'a')], edges: [] })

    await expect(run).rejects.toMatchObject({ code: 'NODE_FAILED', nodeId: 'a' })
    await expect(run).rejects.toThrow('plain text')
  })

  it('可以通过 AbortSignal 取消运行，还没执行的节点会被跳过', async () => {
    const controller = new AbortController()
    const { events, onEvent } = collectEvents()
    // 第一个节点执行时把运行取消掉
    onExecute = () => controller.abort()

    const run = runFlow(
      {
        nodes: [makeNode('test:abort', 'a'), makeNode('test:echo', 'b'), makeNode('test:echo', 'c')],
        edges: [makeEdge('a', 'b'), makeEdge('a', 'c')],
      },
      { signal: controller.signal, onEvent },
    )

    await expect(run).rejects.toMatchObject({ code: 'ABORTED', nodeId: 'b' })
    const error = await failureOf(run)
    expect(error.result?.nodes).toMatchObject({
      a: { status: 'success' },
      b: { status: 'skipped' },
      c: { status: 'skipped' },
    })
    expect(summary(events)).toEqual([
      'node-start:a',
      'node-success:a',
      'node-skip:b',
      'node-skip:c',
    ])
    expect(contexts).toHaveLength(0)
  })

  it('节点因为运行被取消而报错时，归类为 ABORTED 而不是 NODE_FAILED', async () => {
    const controller = new AbortController()
    onExecute = () => controller.abort()

    const run = runFlow(
      { nodes: [makeNode('test:abort-fail', 'a'), makeNode('test:echo', 'b')], edges: [makeEdge('a', 'b')] },
      { signal: controller.signal },
    )

    await expect(run).rejects.toMatchObject({ code: 'ABORTED', nodeId: 'a' })
    expect(contexts).toHaveLength(0)
  })

  it('取消一个已经结束的运行不会有任何影响', async () => {
    const controller = new AbortController()
    const result = await runFlow(
      { nodes: [makeNode('test:source', 'a')], edges: [] },
      { signal: controller.signal },
    )
    controller.abort()

    expect(result.outputs).toEqual({ a: '来自上游的输出' })
  })
})
