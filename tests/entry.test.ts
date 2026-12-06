import { describe, expect, it } from 'vitest'
import * as lightDagEditor from '../src'

/**
 * 从包的入口导入，验证：
 * 1. 入口模块在没有 DOM 的 Node 环境里也能正常加载（执行引擎不依赖浏览器）；
 * 2. 对外导出的 API 齐全。
 */
describe('包入口 src/index.ts', () => {
  it('导出所有公开 API', () => {
    expect(Object.keys(lightDagEditor).sort()).toEqual([
      'DagEditor',
      'FlowError',
      'NodePalette',
      'createEmptyFlow',
      'downloadFlow',
      'getNodeDefinition',
      'getTypeColor',
      'hasNodeType',
      'helloNode',
      'isConnectionAllowed',
      'listNodeDefinitions',
      'normalizeFlow',
      'parseFlow',
      'printNode',
      'registerNode',
      'runFlow',
      'stringifyFlow',
      'topologicalSort',
      'unregisterNode',
      'useFlowRunner',
      'validateFlow',
      'wouldCreateCycle',
    ])
  })

  it('导入入口后，内置节点已经注册好，可以直接运行流程', async () => {
    const types = lightDagEditor.listNodeDefinitions().map((definition) => definition.type)
    expect(types).toEqual(['hello', 'print'])

    const result = await lightDagEditor.runFlow({
      nodes: [
        { id: 'a', type: 'hello', data: { name: 'DAG' } },
        { id: 'b', type: 'print' },
      ],
      edges: [{ source: 'a', target: 'b' }],
    })
    expect(result.outputs).toEqual({ a: 'Hello, DAG!', b: 'Hello, DAG!' })
  })
})
