import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import {
  DagEditor,
  createEmptyFlow,
  downloadFlow,
  parseFlow,
  stringifyFlow,
  useFlowRunner,
  type FlowJSON,
  type FlowRunner,
  type RunEvent,
} from '../src'
import { sampleFlow } from './sampleFlow'

interface Notice {
  tone: 'info' | 'error'
  text: string
}

/** 运行过程中产生的每个事件，都打印到控制台 */
function logRunEvent(event: RunEvent): void {
  switch (event.type) {
    case 'node-start':
      console.log(`[flow] ▶ ${event.nodeId} 开始执行`)
      break
    case 'node-success':
      console.log(`[flow] ✔ ${event.nodeId} 完成，耗时 ${event.durationMs}ms，输出：`, event.output)
      break
    case 'node-error':
      console.error(`[flow] ✖ ${event.nodeId} 执行失败：`, event.error)
      break
    case 'node-skip':
      console.warn(`[flow] − ${event.nodeId} 被跳过`)
      break
  }
}

/** 底部状态栏的文字 */
function describeRunner(runner: FlowRunner, flow: FlowJSON): string {
  switch (runner.status) {
    case 'running': {
      const finished = Object.values(runner.nodeStatus).filter((status) => status !== 'running').length
      return `运行中… ${finished} / ${flow.nodes.length}`
    }
    case 'success':
      return `运行成功 · 执行顺序：${runner.result?.order.join(' → ')} · 耗时 ${runner.durationMs} ms`
    case 'error':
      return `运行失败 · ${runner.error?.message}`
    case 'aborted':
      return '运行已取消'
    default:
      return `就绪 · ${flow.nodes.length} 个节点，${flow.edges.length} 条连线`
  }
}

export default function App() {
  // 画布上的流程数据。DagEditor 每次变化都会通过 onChange 把最新的数据传出来
  const [flow, setFlow] = useState<FlowJSON>(sampleFlow)
  const [showJson, setShowJson] = useState(true)
  const [notice, setNotice] = useState<Notice | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 把执行引擎和 React 状态连起来：runner.run 负责运行，runner.nodeStatus 负责高亮节点
  const runner = useFlowRunner()

  // 运行结束后，在控制台输出一行总结
  useEffect(() => {
    if (runner.status === 'success') {
      console.log('[flow] 运行成功，各节点的输出：', runner.result?.outputs)
    } else if (runner.status === 'error') {
      console.error(`[flow] 运行失败：${runner.error?.message}`)
    } else if (runner.status === 'aborted') {
      console.warn('[flow] 运行已取消')
    }
  }, [runner.status, runner.result, runner.error])

  const handleRun = async () => {
    setNotice(null)
    console.log(`[flow] 开始运行，共 ${flow.nodes.length} 个节点`)
    await runner.run(flow, { onEvent: logRunEvent })
  }

  const handleExport = () => {
    downloadFlow(flow, 'flow.json')
    console.log('[demo] 已导出 flow.json，内容如下：\n' + stringifyFlow(flow))
    setNotice({ tone: 'info', text: '已导出 flow.json（内容同时打印在控制台）' })
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // 清空选中状态，这样下次选同一个文件也会触发 onChange
    event.target.value = ''
    if (!file) {
      return
    }

    try {
      const imported = parseFlow(await file.text())
      setFlow(imported)
      setNotice({
        tone: 'info',
        text: `已导入 ${file.name}：${imported.nodes.length} 个节点，${imported.edges.length} 条连线`,
      })
    } catch (error) {
      setNotice({ tone: 'error', text: `导入失败：${error instanceof Error ? error.message : String(error)}` })
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(stringifyFlow(flow))
      setNotice({ tone: 'info', text: '流程 JSON 已复制到剪贴板' })
    } catch {
      setNotice({ tone: 'error', text: '复制失败，请手动选中 JSON 复制' })
    }
  }

  const handleClear = () => {
    if (flow.nodes.length === 0 || window.confirm('确定要清空画布吗？')) {
      setFlow(createEmptyFlow())
      runner.reset()
      setNotice(null)
    }
  }

  const isEmpty = flow.nodes.length === 0

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__brand">
          <h1>Light DAG Editor</h1>
          <p>轻量 DAG 编排组件 · 演示</p>
        </div>

        <div className="app__toolbar">
          {runner.isRunning ? (
            <button type="button" className="btn btn--stop" onClick={runner.cancel}>
              ■ 停止
            </button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={handleRun} disabled={isEmpty}>
              ▶ 运行
            </button>
          )}

          <span className="app__divider" />

          <button type="button" className="btn" onClick={handleExport} disabled={isEmpty}>
            导出 JSON
          </button>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            导入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleImportFile}
          />
          <button type="button" className="btn" onClick={handleClear} disabled={isEmpty}>
            清空
          </button>

          <span className="app__divider" />

          <button
            type="button"
            className={showJson ? 'btn is-active' : 'btn'}
            aria-pressed={showJson}
            onClick={() => setShowJson((visible) => !visible)}
          >
            JSON 面板
          </button>
        </div>
      </header>

      <main className="app__main">
        <DagEditor value={flow} onChange={setFlow} nodeStatus={runner.nodeStatus} className="app__editor" />

        {showJson && (
          <aside className="app__json">
            <div className="app__json-head">
              <span>流程 JSON</span>
              <button type="button" className="btn btn--ghost" onClick={handleCopy}>
                复制
              </button>
            </div>
            <pre className="app__json-code">{stringifyFlow(flow)}</pre>
            <div className="app__json-foot">画布上的每次修改都会实时同步到这里，可以直接保存或运行</div>
          </aside>
        )}
      </main>

      <footer className="app__footer">
        <span className="app__status" data-status={runner.status}>
          {describeRunner(runner, flow)}
        </span>

        <span className="app__legend" aria-hidden="true">
          <i data-status="running" /> 运行中
          <i data-status="success" /> 成功
          <i data-status="error" /> 失败
          <i data-status="skipped" /> 跳过
        </span>

        {notice && (
          <span className="app__notice" data-tone={notice.tone}>
            {notice.text}
          </span>
        )}
      </footer>
    </div>
  )
}
