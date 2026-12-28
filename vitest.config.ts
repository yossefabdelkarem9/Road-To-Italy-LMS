import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: 'tests/global-setup.ts',
    setupFiles: 'tests/env.ts',
    // كل الملفات على نفس القاعدة، فلازم بالدور
    fileParallelism: false,
    testTimeout: 20_000,
  },
})
