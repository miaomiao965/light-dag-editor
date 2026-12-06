# Light DAG Editor

轻量 DAG 编排组件，基于 React + TypeScript + React Flow（`@xyflow/react`）：用可拖拽、可连线的画布搭建工作流，内置极简的 DAG 拓扑执行引擎负责在节点之间传递数据，并通过节点注册机制随时扩展新的节点类型。

![界面截图](docs/screenshot.png)

## 特性

- **画布**：左侧节点面板（点击或拖拽添加节点）、节点拖拽、连线、缩放平移、小地图；连线时自动拦截会成环的连接和重复连接
- **数据**：流程就是一份普通的 JSON（`FlowJSON`），支持导出、导入，可以直接保存到任何地方
- **执行引擎**：拓扑排序 + 按顺序异步执行，上游节点的输出自动传给下游节点；不依赖 React 和浏览器，可以在 Node、测试里直接运行
- **节点系统**：`registerNode` 注册一种节点类型，每种节点带自己的执行函数；内置 `hello`、`print` 两个示例节点
- **打包**：Vite 库模式，输出 ES / UMD 两种格式，并附带完整的 TypeScript 类型声明

## 环境要求

| 工具       | 版本                          | 说明                 |
| ---------- | ----------------------------- | -------------------- |
| Node.js    | `^20.19.0` 或 `>=22.12.0`     | Vite 8 的要求        |
| npm        | ≥ 10                          | 随 Node.js 一起安装  |

主要依赖：TypeScript 7、Vite 8、React 19、[@xyflow/react](https://reactflow.dev) 13（React Flow）。

## 快速开始

```bash
npm install     # 安装依赖
npm run dev     # 启动演示页，默认地址 http://localhost:5173
```

演示页可以做的事：

- **添加节点**：点击左侧面板里的节点（加到画布中间），或者把它拖到画布上的指定位置
- **连线**：把节点右侧的圆点拖到另一个节点左侧的圆点上
- **调整**：拖动节点改变位置；选中节点或连线后按 `Delete` / `Backspace` 删除；滚轮缩放，拖动空白处平移
- **运行**：点「▶ 运行」，节点会按拓扑顺序依次高亮，结果打印在浏览器控制台（按 F12 查看）
- **导出 / 导入**：点「导出 JSON」下载 `flow.json`；点「导入 JSON」把文件加载回画布
- 右侧的「流程 JSON」面板会实时显示当前流程的数据

## 常用命令

| 命令                   | 作用                                             |
| ---------------------- | ------------------------------------------------ |
| `npm run dev`          | 启动演示页（开发模式，改代码后自动刷新）         |
| `npm test`             | 运行单元测试                                     |
| `npm run test:watch`   | 监听文件变化，自动重新运行测试                   |
| `npm run typecheck`    | TypeScript 类型检查                              |
| `npm run build`        | 打包组件库到 `dist/`                             |
| `npm run build:demo`   | 打包演示页到 `demo-dist/`                        |
| `npm run preview`      | 本地预览演示页的打包产物                         |

## 项目结构

```
light-dag-editor
├── src/                       # 组件库源码
│   ├── index.ts               #   包入口，所有对外 API 都从这里导出
│   ├── types.ts               #   公共类型：流程数据、节点定义、运行结果
│   ├── errors.ts              #   统一错误类型 FlowError（带错误码）
│   ├── nodes/                 #   节点注册表 + 各个节点
│   │   ├── registry.ts        #     registerNode / getNodeDefinition / listNodeDefinitions
│   │   ├── hello.ts           #     hello 节点
│   │   ├── print.ts           #     print 节点
│   │   └── index.ts           #     注册内置节点
│   ├── runner/                #   执行引擎
│   │   ├── topo.ts            #     拓扑排序（Kahn 算法，检测环）
│   │   ├── validate.ts        #     流程结构校验
│   │   └── runner.ts          #     runFlow：按拓扑顺序执行节点
│   ├── components/            #   画布组件
│   │   ├── DagEditor.tsx      #     画布（节点面板 + React Flow）
│   │   ├── DagNode.tsx        #     画布上单个节点的外观
│   │   └── NodePalette.tsx    #     左侧节点面板
│   ├── hooks/useFlowRunner.ts #   把执行引擎和 React 状态连起来的 Hook
│   ├── utils/                 #   工具：id 生成、连线规则、JSON 导入导出、取色
│   └── styles/dag-editor.css  #   组件样式（通过 CSS 变量换肤）
├── demo/                      # 演示页（不属于组件库）
├── tests/                     # 单元测试
├── index.html                 # 演示页入口
├── vite.config.ts             # 演示页的开发 / 构建配置
├── vite.lib.config.ts         # 组件库的打包配置（库模式）
├── tsconfig.*.json            # TypeScript 配置（lib / demo / node / dts）
└── dist/                      # 组件库打包产物（npm run build 生成）
```

执行引擎（`src/runner`）只依赖 `src/types.ts` 和 `src/errors.ts`，不依赖 React，所以可以脱离画布单独使用。

## 使用方式

### 1. 安装

组件把 `react`、`react-dom`、`@xyflow/react` 声明为 peerDependencies，使用方需要自己安装：

```bash
npm install light-dag-editor @xyflow/react react react-dom
```

在应用入口引入样式。**顺序很重要**：先引 React Flow 的样式，再引本组件的样式。

```ts
import '@xyflow/react/dist/style.css'
import 'light-dag-editor/dist/light-dag-editor.css'
```

### 2. 画布组件 `DagEditor`

```tsx
import { useState } from 'react'
import { DagEditor, useFlowRunner, type FlowJSON } from 'light-dag-editor'

const initialFlow: FlowJSON = {
  nodes: [
    { id: 'a', type: 'hello', position: { x: 80, y: 120 } },
    { id: 'b', type: 'print', position: { x: 400, y: 120 } },
  ],
  edges: [{ id: 'a-b', source: 'a', target: 'b' }],
}

export function FlowPage() {
  // 画布上的流程数据
  const [flow, setFlow] = useState<FlowJSON>(initialFlow)
  // 运行器：run 负责执行，nodeStatus 用于在画布上高亮节点
  const runner = useFlowRunner()

  return (
    <>
      <button onClick={() => runner.run(flow)}>运行</button>
      <DagEditor value={flow} onChange={setFlow} nodeStatus={runner.nodeStatus} />
    </>
  )
}
```

`DagEditor` 会撑满父容器，父元素需要有确定的高度。

| 属性          | 类型                                     | 默认值   | 说明                                                                                   |
| ------------- | ---------------------------------------- | -------- | -------------------------------------------------------------------------------------- |
| `value`       | `FlowJSON`                               | —        | 受控的流程数据。传入一份**内容不同**的新数据（导入、清空、撤销）时，画布会同步更新     |
| `defaultValue`| `FlowJSON`                               | 空流程   | 非受控模式下的初始数据                                                                 |
| `onChange`    | `(flow: FlowJSON) => void`               | —        | 画布内容变化时触发：拖动结束、增删节点、连线、删除。参数可以直接保存或运行             |
| `nodeStatus`  | `Record<string, NodeRunStatus>`          | —        | 每个节点的运行状态，用于高亮。直接传 `useFlowRunner().nodeStatus`                      |
| `showPalette` | `boolean`                                | `true`   | 是否显示左侧节点面板                                                                   |
| `showMiniMap` | `boolean`                                | `true`   | 是否显示右下角小地图                                                                   |
| `readOnly`    | `boolean`                                | `false`  | 只读模式：不能拖动、连线、删除                                                         |
| `className`   | `string`                                 | —        | 根元素的类名                                                                           |

说明：

- 使用 `value` 时，把 `onChange` 给出的流程对象原样存回 `value` 即可（`onChange={setFlow}`）。
- 左侧面板列出的是**所有已注册**的节点类型，新注册的节点类型会自动出现在面板里。
- 没有注册过的节点类型（例如别人导出的流程里出现的）也能显示，运行时会报 `UNKNOWN_NODE_TYPE`。

### 3. 执行引擎 `runFlow`

```ts
import { runFlow, type RunEvent } from 'light-dag-editor'

const controller = new AbortController()

const result = await runFlow(
  // 只要有节点和连线就可以，坐标可以不填
  {
    nodes: [
      { id: 'a', type: 'hello', data: { name: 'React' } },
      { id: 'b', type: 'print' },
    ],
    edges: [{ source: 'a', target: 'b' }],
  },
  {
    signal: controller.signal, // 可选：取消运行
    onEvent: (event: RunEvent) => {
      // 可选：监听执行过程
      // event.type: 'node-start' | 'node-success' | 'node-error' | 'node-skip'
    },
  },
)

result.order    // 实际执行顺序（拓扑序），例如 ['a', 'b']
result.outputs  // 每个节点的输出，例如 { a: 'Hello, React!', b: 'Hello, React!' }
result.nodes    // 每个节点的执行详情：状态、输出、耗时
```

执行规则：

1. 先校验流程结构（重复 id、悬空连线、环）并做拓扑排序；
2. 再确认所有节点的类型都已注册 —— 有问题会直接抛错，**不会执行任何节点**；
3. 按拓扑顺序逐个执行。每个节点通过 `inputs` 拿到所有上游节点的输出；
4. 某个节点抛错时整个流程立即停止，后面的节点不再执行（标记为 `skipped`）。

出错时抛出的都是 `FlowError`，用 `error.code` 区分：

| `code`              | 含义                     | `error.nodeId`         |
| ------------------- | ------------------------ | ---------------------- |
| `INVALID_FLOW`      | 流程结构不合法           | —                      |
| `CYCLE`             | 流程中存在环             | —                      |
| `UNKNOWN_NODE_TYPE` | 节点类型没有注册         | 该节点                 |
| `NODE_FAILED`       | 节点执行函数抛出了错误   | 出错的节点             |
| `ABORTED`           | 运行被取消               | 被打断的那个节点       |

运行中断时，`error.result` 里是已经执行过的那部分结果。

### 4. `useFlowRunner` Hook

```tsx
const runner = useFlowRunner()

await runner.run(flow)  // 开始运行；成功返回 RunResult，失败或取消返回 null（原因在 runner.error）
runner.cancel()         // 取消正在进行的运行
runner.reset()          // 清空运行状态
```

返回值：

| 字段          | 说明                                                       |
| ------------- | ---------------------------------------------------------- |
| `status`      | `'idle' \| 'running' \| 'success' \| 'error' \| 'aborted'` |
| `isRunning`   | 是否正在运行                                               |
| `nodeStatus`  | 每个节点的运行状态，传给 `DagEditor` 的 `nodeStatus`       |
| `result`      | 成功时的执行结果                                           |
| `error`       | 失败或取消时的 `FlowError`                                 |
| `durationMs`  | 最近一次运行的总耗时                                       |

### 5. 自定义节点

一个节点类型就是一个 `NodeDefinition`：告诉系统它叫什么、怎么显示、怎么执行。

```ts
import { registerNode } from 'light-dag-editor'

registerNode({
  type: 'uppercase-join',                        // 唯一标识
  label: '转大写拼接',                            // 面板上显示的名称
  description: '把上游输出转成大写后拼接起来',     // 面板和节点上的说明（可选）
  defaultConfig: { separator: ', ' },            // 新建节点时的默认配置（可选）
  execute: async ({ config, inputs }) =>
    Object.values(inputs).join(config.separator).toUpperCase(),
})
```

注册之后：面板里自动出现这个节点，把它连进流程就可以运行，不需要改动其它代码。

| `NodeDefinition` 字段 | 类型                        | 必填 | 说明                       |
| --------------------- | --------------------------- | ---- | -------------------------- |
| `type`                | `string`                    | 是   | 类型标识，全局唯一         |
| `label`               | `string`                    | 是   | 显示名称                   |
| `description`         | `string`                    | 否   | 说明文字                   |
| `defaultConfig`       | 对象                        | 否   | 默认配置                   |
| `execute`             | `(ctx) => 输出 \| Promise`  | 是   | 执行逻辑，返回值即节点输出 |

执行函数拿到的上下文 `ctx`：

| 字段     | 说明                                                    |
| -------- | ------------------------------------------------------- |
| `id`     | 当前节点 id                                             |
| `type`   | 当前节点类型                                            |
| `config` | 当前节点的配置 = `defaultConfig` + 流程里保存的 `data`  |
| `inputs` | 上游节点的输出，**key 是上游节点 id**；不关心来源时用 `Object.values(ctx.inputs)` |
| `signal` | 取消信号，`aborted` 为 `true` 表示运行被取消            |

新增内置节点的做法：在 `src/nodes/` 下新建一个文件导出节点定义，然后加进 `src/nodes/index.ts` 的 `builtinNodes` 数组。

开发时（`npm run dev`）保存代码后界面会自动更新：修改已有节点的执行逻辑立即生效；新建节点文件时页面会自动刷新一次，接进 `builtinNodes` 后新节点就出现在面板里。

### 6. JSON 导入导出

流程数据（`FlowJSON`）的结构：

```json
{
  "nodes": [
    { "id": "hello_1", "type": "hello", "position": { "x": 80, "y": 120 }, "data": { "name": "World" } },
    { "id": "print_1", "type": "print", "position": { "x": 420, "y": 210 }, "data": { "prefix": "[print]" } }
  ],
  "edges": [{ "id": "e1", "source": "hello_1", "target": "print_1" }]
}
```

| 函数                                     | 说明                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| `stringifyFlow(flow, space?)`            | 序列化成带缩进的 JSON 字符串                                 |
| `parseFlow(text)`                        | 解析 JSON 字符串并校验，不合法时抛出 `FlowError`              |
| `normalizeFlow(input)`                   | 把对象（例如 `JSON.parse` 的结果）规范化成 `FlowJSON`         |
| `downloadFlow(flow, filename?)`          | 浏览器里下载成 `.json` 文件                                  |
| `createEmptyFlow()`                      | 创建一个空流程                                               |
| `validateFlow(flow)`                     | 校验流程结构并返回拓扑顺序                                   |

导入外部的 JSON 时建议先用 `parseFlow` / `normalizeFlow`，它们会校验结构并丢掉选中态之类的多余字段。

### 7. 换肤

组件的所有颜色都定义在 `.dag-editor` 的 CSS 变量上，覆盖变量即可：

```css
.my-editor {
  --dag-primary: #e8590c;
  --dag-edge: #ced4da;
  --dag-bg: #fffaf0;
}
```

| 变量               | 说明               |
| ------------------ | ------------------ |
| `--dag-bg`         | 画布背景           |
| `--dag-surface`    | 面板、节点背景     |
| `--dag-border`     | 边框               |
| `--dag-text`       | 主文字             |
| `--dag-text-muted` | 次要文字           |
| `--dag-primary`    | 主题色（选中、连接点）|
| `--dag-edge`       | 连线颜色           |
| `--dag-running`    | 运行中状态色       |
| `--dag-success`    | 成功状态色         |
| `--dag-error`      | 失败状态色         |
| `--dag-skipped`    | 跳过状态色         |

## 打包

```bash
npm run build
```

`npm run build` 依次做三件事：`tsc -b` 类型检查 → `vite build --config vite.lib.config.ts` 打包 JS / CSS → `tsc -p tsconfig.dts.json` 生成类型声明。产物在 `dist/`：

| 文件                                | 说明                                              |
| ----------------------------------- | ------------------------------------------------- |
| `light-dag-editor.js`               | ES Module 格式，给打包工具（Vite、webpack 等）用  |
| `light-dag-editor.umd.cjs`          | UMD 格式，全局变量名为 `LightDagEditor`           |
| `light-dag-editor.css`              | 组件样式，需要单独引入                            |
| `**/*.d.ts`                         | TypeScript 类型声明                               |
| `*.map`                             | source map                                        |

`react`、`react-dom`、`@xyflow/react` 不会被打进产物（见 `package.json` 的 `peerDependencies`），由使用方提供。

关于 UMD：React 19 和 React Flow 13 只提供 ES Module，不再提供 UMD 构建。UMD 产物需要页面事先准备好全局变量 `React`、`ReactDOM`、`ReactJSXRuntime`、`ReactFlow`，实际项目中推荐使用 ES Module 格式。

### 发布到 npm

```bash
npm run build
npm pack            # 可选：先预览将要发布的文件
npm publish
```

## 推送到 GitHub

```bash
git config --global user.name "你的名字"          # 只需配置一次
git config --global user.email "你的邮箱"

git init                                           # 如果还没有初始化仓库
git add .
git commit -m "feat: light dag editor"
git branch -M main
git remote add origin https://github.com/<用户名>/light-dag-editor.git
git push -u origin main
```

`node_modules/`、`dist/`、`demo-dist/` 已经在 `.gitignore` 里，不会被提交。

## 开发中踩过的坑

这些是搭建过程中实际遇到过的问题，升级依赖或改配置时可以参考：

- **TypeScript 7 没有 JavaScript 编译器 API**。TypeScript 7 是原生（Go）实现，`vite-plugin-dts` 依赖的 JS API 不存在，直接使用会报错（除非额外安装 `@typescript/typescript6`）。所以类型声明改用 `tsc -p tsconfig.dts.json` 直接生成，少装一个插件。
- **Vite 8 用 `build.rolldownOptions`**。`build.rollupOptions` 已标记为废弃；UMD 产物的默认文件名是 `*.umd.cjs`。
- **React Flow 13 和 12 的 API 有差异**：`useNodesState` 只接受数组（不支持惰性初始化函数）；`onNodesChange` 收到的是 `NodeChangeset` 对象，用 `changes.applyTo(nodes)` 应用变更，不再导出 `applyNodeChanges`；`Panel` 的 `position` 直接写字符串（如 `"bottom-center"`）；没有 `colorMode` 属性。
- **Vitest 5 要求 Node.js 22 以上**，为了兼容 Node 20 使用的是 Vitest 4.1。
- **TypeScript 7 移除了 `baseUrl`**，`paths` 可以直接使用相对路径。
- **空画布时不要调用 `fitView()`**：这次调用会一直挂起，等第一个节点出现时突然把视野跳走。

## License

[MIT](./LICENSE)
