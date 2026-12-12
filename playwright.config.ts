import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const url = 'http://127.0.0.1:46218'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  reporter: 'list',
  timeout: 25000,
  use: {
    channel: process.env.STUDIO_BROWSER || 'msedge',
    baseURL: url,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server/start.ts',
    url: url + '/api/v1/projects',
    env: { PORT: '46218', STUDIO_DATA: mkdtempSync(join(tmpdir(), 'fads-check-')) },
  },
})
