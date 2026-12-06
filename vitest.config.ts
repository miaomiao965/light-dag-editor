import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // 执行引擎不依赖浏览器环境，直接在 Node 里跑，速度快且稳定
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
