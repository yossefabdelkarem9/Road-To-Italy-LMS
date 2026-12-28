import { defineConfig } from '@playwright/test'
import { DB, PORT, URL } from './e2e/env'

// npm run build الأول، وبعدها npm run test:e2e
const env = { ...process.env, DATABASE_URL: DB, APP_URL: URL, PORT: String(PORT), STORAGE_DIR: `.data/e2e-${PORT}`, VDOCIPHER_API_SECRET: '', RESEND_API_KEY: '' } as Record<string, string>
export default defineConfig({
  testDir: 'e2e',
  // الاختبارات ماشية على نفس البيانات بالترتيب، زي يوم حقيقي على المنصة
  workers: 1,
  fullyParallel: false,
  timeout: 45_000,
  outputDir: `test-results/${PORT}`,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { baseURL: URL, locale: 'ar-EG', timezoneId: 'Africa/Cairo', actionTimeout: 10_000, screenshot: 'only-on-failure' },
  webServer: [
    { command: 'npx tsx e2e/prepare.ts && npx next start -p ' + PORT, url: URL + '/healthz', env, reuseExistingServer: false, timeout: 60_000 },
    { command: 'npx tsx e2e/wait.ts && npx tsx src/worker/index.ts', url: URL + '/healthz/worker', env, reuseExistingServer: false, timeout: 90_000 },
  ],
})
