import { useCallback, useEffect, useRef, useState } from 'react'
import { FlowError } from '../errors'
import { runFlow } from '../runner/runner'
import type { ExecutableFlow, NodeStatusMap, RunEvent, RunOptions, RunResult } from '../types'

/** 一次运行的整体状态 */
export type FlowRunStatus = 'idle' | 'running' | 'success' | 'error' | 'aborted'

export interface FlowRunnerState {
  status: FlowRunStatus
  isRunning: boolean
  /** 每个节点的运行状态，可以直接传给 DagEditor 的 nodeStatus 来高亮节点 */
  nodeStatus: NodeStatusMap
  /** 运行成功时的执行结果 */
  result: RunResult | null
  /** 运行失败或被取消时的错误 */
  error: FlowError | null
  /** 最近一次运行的总耗时（毫秒） */
  durationMs: number
}

export interface FlowRunner extends FlowRunnerState {
  /**
   * 运行一个流程。
   * 成功时返回执行结果；失败或被取消时返回 null，具体错误在 error 里。
   * 上一轮还没结束时再次调用不会生效，直接返回 null。
   */
  run: (flow: ExecutableFlow, options?: RunOptions) => Promise<RunResult | null>
  /** 取消正在进行的运行 */
  cancel: () => void
  /** 清空运行状态（画布上的高亮也会一起消失） */
  reset: () => void
}

const IDLE_STATE: FlowRunnerState = {
  status: 'idle',
  isRunning: false,
  nodeStatus: {},
  result: null,
  error: null,
  durationMs: 0,
}

/** 根据一个运行事件，更新节点状态表 */
function applyEvent(nodeStatus: NodeStatusMap, event: RunEvent): NodeStatusMap {
  switch (event.type) {
    case 'node-start':
      return { ...nodeStatus, [event.nodeId]: 'running' }
    case 'node-success':
      return { ...nodeStatus, [event.nodeId]: 'success' }
    case 'node-error':
      return { ...nodeStatus, [event.nodeId]: 'error' }
    case 'node-skip':
      return { ...nodeStatus, [event.nodeId]: 'skipped' }
  }
}

/**
 * useFlowRunner 把执行引擎（runFlow）和 React 状态连接起来。
 *
 * @example
 * const runner = useFlowRunner()
 * await runner.run(flow)
 * <DagEditor nodeStatus={runner.nodeStatus} />
 */
export function useFlowRunner(): FlowRunner {
  const [state, setState] = useState<FlowRunnerState>(IDLE_STATE)
  const controllerRef = useRef<AbortController | null>(null)

  const run = useCallback(async (flow: ExecutableFlow, options: RunOptions = {}) => {
    // 上一轮还在运行时不重复启动
    if (controllerRef.current) {
      return null
    }

    const controller = new AbortController()
    controllerRef.current = controller
    const startedAt = performance.now()
    setState({ ...IDLE_STATE, status: 'running', isRunning: true })

    try {
      const result = await runFlow(flow, {
        signal: controller.signal,
        onEvent: (event) => {
          options.onEvent?.(event)
          setState((prev) => ({ ...prev, nodeStatus: applyEvent(prev.nodeStatus, event) }))
        },
      })
      setState((prev) => ({
        ...prev,
        status: 'success',
        isRunning: false,
        result,
        durationMs: Math.round(performance.now() - startedAt),
      }))
      return result
    } catch (cause) {
      // 执行引擎抛出的一定是 FlowError，这里只是兜底
      const error =
        cause instanceof FlowError
          ? cause
          : new FlowError('NODE_FAILED', cause instanceof Error ? cause.message : String(cause), { cause })
      setState((prev) => ({
        ...prev,
        status: error.code === 'ABORTED' ? 'aborted' : 'error',
        isRunning: false,
        error,
        durationMs: Math.round(performance.now() - startedAt),
      }))
      return null
    } finally {
      controllerRef.current = null
    }
  }, [])

  const cancel = useCallback(() => {
    controllerRef.current?.abort()
  }, [])

  const reset = useCallback(() => {
    controllerRef.current?.abort()
    setState(IDLE_STATE)
  }, [])

  // 组件卸载时停止还在进行的运行
  useEffect(() => () => controllerRef.current?.abort(), [])

  return { ...state, run, cancel, reset }
}
