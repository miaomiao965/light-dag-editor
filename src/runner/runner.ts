import { FlowError } from '../errors'
import { getNodeDefinition, type AnyNodeDefinition } from '../nodes/registry'
import type { ExecutableFlow, NodeRunInfo, RunOptions, RunResult } from '../types'
import { validateFlow } from './validate'

/** 调用方没有传 signal 时使用：一个永远不会被取消的信号 */
const neverAbort = new AbortController().signal

/**
 * 执行引擎：按拓扑顺序依次异步执行节点，并把上游节点的输出传给下游节点。
 *
 * 这个函数不依赖 React 和画布，可以在浏览器、Node、测试环境里直接使用。
 *
 * 执行过程：
 * 1. 校验流程（环、悬空连线等）并得到拓扑顺序；
 * 2. 确认所有节点的类型都已注册 —— 有问题就直接报错，不会执行任何节点；
 * 3. 按顺序逐个执行：先收集该节点所有上游的输出作为 inputs，再调用节点的执行函数；
 * 4. 节点抛错则整个流程立即停止，后面的节点不再执行，标记为 skipped。
 *
 * @returns 每个节点的输出与执行详情
 * @throws FlowError 流程不合法、节点类型未注册、节点执行失败或运行被取消
 */
export async function runFlow(flow: ExecutableFlow, options: RunOptions = {}): Promise<RunResult> {
  const { signal, onEvent } = options

  // 1. 结构校验 + 拓扑排序
  const order = validateFlow(flow)

  // 2. 执行前确认每个节点的类型都已注册
  const definitions = new Map<string, AnyNodeDefinition>()
  const nodesById = new Map<string, ExecutableFlow['nodes'][number]>()
  for (const node of flow.nodes) {
    const definition = getNodeDefinition(node.type)
    if (!definition) {
      throw new FlowError('UNKNOWN_NODE_TYPE', `节点「${node.id}」的类型「${node.type}」没有注册`, {
        nodeId: node.id,
      })
    }
    definitions.set(node.id, definition)
    nodesById.set(node.id, node)
  }

  // 预先整理好「每个节点有哪些上游」，执行时不用反复遍历全部连线
  const incoming = new Map<string, string[]>()
  for (const { source, target } of flow.edges) {
    const sources = incoming.get(target)
    if (sources) {
      sources.push(source)
    } else {
      incoming.set(target, [source])
    }
  }

  const outputs: Record<string, unknown> = {}
  const infos: Record<string, NodeRunInfo> = {}

  /** 汇总结果：把还没有执行到的节点标记为 skipped 并通知调用方 */
  const collect = (): RunResult => {
    for (const id of order) {
      if (!infos[id]) {
        infos[id] = { status: 'skipped', durationMs: 0 }
        onEvent?.({ type: 'node-skip', nodeId: id })
      }
    }
    return { order, outputs, nodes: infos }
  }

  // 3. 按拓扑顺序执行
  for (const id of order) {
    if (signal?.aborted) {
      throw new FlowError('ABORTED', `运行已取消，节点「${id}」没有执行`, { nodeId: id, result: collect() })
    }

    const node = nodesById.get(id)!
    const definition = definitions.get(id)!
    const { type } = node
    // 节点配置 = 节点定义里的默认配置 + 流程里保存的配置
    const config = { ...definition.defaultConfig, ...node.data }

    // 上游节点的输出，key 为上游节点 id
    const inputs: Record<string, unknown> = {}
    for (const source of incoming.get(id) ?? []) {
      inputs[source] = outputs[source]
    }

    const start = performance.now()
    onEvent?.({ type: 'node-start', nodeId: id })

    let output: unknown
    let failed = false
    let error: unknown
    try {
      output = await definition.execute({ id, type, config, inputs, signal: signal ?? neverAbort })
    } catch (cause) {
      // 节点内部因为「运行被取消」而报错时，归类为已取消而不是执行失败
      if (signal?.aborted) {
        throw new FlowError('ABORTED', `运行已取消，节点「${id}」没有执行完成`, {
          cause,
          nodeId: id,
          result: collect(),
        })
      }
      failed = true
      error = cause
    }
    const durationMs = Math.round((performance.now() - start) * 100) / 100

    if (failed) {
      infos[id] = { status: 'error', error, durationMs }
      onEvent?.({ type: 'node-error', nodeId: id, error, durationMs })

      const message = error instanceof Error ? error.message : String(error)
      throw new FlowError('NODE_FAILED', `节点「${id}」（${type}）执行失败：${message}`, {
        cause: error,
        nodeId: id,
        result: collect(),
      })
    }

    outputs[id] = output
    infos[id] = { status: 'success', output, durationMs }
    onEvent?.({ type: 'node-success', nodeId: id, output, durationMs })
  }

  return collect()
}
