import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 演示页的开发 / 构建配置。
// 组件库的打包配置在 vite.lib.config.ts，两个互不影响。
export default defineConfig({
  plugins: [react()],
  build: {
    // 演示页的构建产物单独放一个目录，避免和组件库产物 dist/ 混在一起
    outDir: 'demo-dist',
  },
})
