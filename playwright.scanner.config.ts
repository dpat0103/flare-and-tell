import { defineConfig } from '@playwright/test'
import config from './playwright.config'

const url = 'http://127.0.0.1:4174'

export default defineConfig({
  ...config,
  testMatch: 'scanner.check.ts',
  outputDir: '.vite/scanner-test-results',
  use: { ...config.use, baseURL: url },
  webServer: {
    command: 'npm run preview:scanner -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
    url: url + '/scanner-prototype.html',
    reuseExistingServer: true,
  },
})
