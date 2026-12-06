import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** 产物文件名前缀：light-dag-editor.js / light-dag-editor.umd.cjs / light-dag-editor.css */
const LIB_NAME = 'light-dag-editor'

/** 这些依赖不打包进产物，由使用方自己安装（见 package.json 的 peerDependencies） */
const EXTERNAL_PACKAGES = ['react', 'react-dom', '@xyflow/react']

/** UMD 产物通过这些全局变量找到依赖 */
const UMD_GLOBALS: Record<string, string> = {
  react: 'React',
  'react-dom': 'ReactDOM',
  'react/jsx-runtime': 'ReactJSXRuntime',
  '@xyflow/react': 'ReactFlow',
}

/**
 * 把样式文件原样输出到产物目录。
 * JS 代码里不 import CSS，这样执行引擎在 Node / SSR 等不处理 CSS 的环境里也能直接使用。
 */
function copyStyles(): Plugin {
  return {
    name: 'light-dag-editor:copy-styles',
    apply: 'build',
    // ES 和 UMD 是两次独立的打包，只在 ES 那一次输出，避免重复写入
    generateBundle(options) {
      if (options.format !== 'es') {
        return
      }
      const source = readFileSync(resolve(import.meta.dirname, 'src/styles/dag-editor.css'), 'utf8')
      this.emitFile({ type: 'asset', fileName: `${LIB_NAME}.css`, source })
    },
  }
}

// 组件库打包配置（库模式）。类型声明由 `tsc -p tsconfig.dts.json` 单独生成。
// https://vite.dev/config/build-options.html#build-lib
export default defineConfig({
  plugins: [react(), copyStyles()],
  // public/ 目录只服务于演示页，不需要带进组件库产物
  publicDir: false,
  build: {
    outDir: 'dist',
    sourcemap: true,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es', 'umd'],
      name: 'LightDagEditor',
      fileName: LIB_NAME,
    },
    rolldownOptions: {
      external: (id) => EXTERNAL_PACKAGES.some((pkg) => id === pkg || id.startsWith(`${pkg}/`)),
      output: { globals: UMD_GLOBALS },
    },
  },
})
