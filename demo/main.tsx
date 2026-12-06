import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// 样式引入顺序：先 React Flow 自己的样式，再是 DAG 组件的样式，最后是演示页的样式
import '@xyflow/react/dist/style.css'
import '../src/styles/dag-editor.css'
import './app.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
