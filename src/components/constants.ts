/** React Flow 内部使用的渲染类型。所有节点共用同一个渲染组件，真正的节点类型放在 data.nodeType 里 */
export const DAG_NODE_TYPE = 'dag'

/** 从节点面板拖拽节点时，通过 dataTransfer 传递节点类型用的 MIME 类型 */
export const DRAG_MIME_TYPE = 'application/x-light-dag-node'

/** 节点的大致尺寸，用于让新添加的节点出现在鼠标所在的位置 */
export const NODE_SIZE = { width: 184, height: 76 }
