import { defineConfig } from '@playwright/test'
import config from './playwright.config'

const url = 'http://127.0.0.1:4174'
const demoUrl = process.env.SCANNER_DEMO_URL

export default defineConfig({
  ...config,
  testMatch: 'scanner.check.ts',
  outputDir: '.vite/scanner-test-results',
  use: { ...config.use, baseURL: demoUrl ?? url },
  webServer: demoUrl ? undefined : {
    command: 'npm run preview:scanner -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
    url: url + '/scanner-prototype.html',
    reuseExistingServer: true,
  },
})
