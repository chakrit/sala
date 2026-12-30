import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:8271' },
  webServer: {
    command: 'pnpm test:server',
    url: 'http://localhost:8271/login'
  }
})
