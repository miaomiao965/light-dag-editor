import type { FlowJSON } from '../src'

/**
 * 演示页初始加载的示例流程：
 *
 *   Hello(World) ─┐
 *                 ├─▶ Print（把两个上游的输出打印到控制台）
 *   Hello(React) ─┘
 *
 * 这就是导出的 JSON 的样子：nodes 是节点，edges 是连线。
 */
export const sampleFlow: FlowJSON = {
  nodes: [
    { id: 'hello_1', type: 'hello', position: { x: 80, y: 120 }, data: { name: 'World' } },
    { id: 'hello_2', type: 'hello', position: { x: 80, y: 300 }, data: { name: 'React' } },
    { id: 'print_1', type: 'print', position: { x: 420, y: 210 }, data: { prefix: '[print]' } },
  ],
  edges: [
    { id: 'e_hello_1_print_1', source: 'hello_1', target: 'print_1' },
    { id: 'e_hello_2_print_1', source: 'hello_2', target: 'print_1' },
  ],
}
