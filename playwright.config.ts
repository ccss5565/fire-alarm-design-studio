import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// Per-run synthetic setup credentials. The test service uses an isolated temp directory.
process.env.STUDIO_TEST_CODE ??= crypto.randomUUID()
process.env.STUDIO_TEST_PASSWORD ??= crypto.randomUUID()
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
    url: url + '/api/v1/session',
    env: {
      STUDIO_SETUP_CODE: process.env.STUDIO_TEST_CODE,
      PORT: '46218',
      STUDIO_DATA: mkdtempSync(join(tmpdir(), 'fads-check-')),
    },
  },
})
