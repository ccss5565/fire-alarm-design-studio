import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.STUDIO_TEST_FOLDER ??= mkdtempSync(join(tmpdir(), 'fads-test-'))
const executablePath = process.env.STUDIO_TEST_EXECUTABLE
export default defineConfig({
  outputDir: join(process.env.STUDIO_TEST_FOLDER!, 'results'),
  globalSetup: './tests/browserSetup.ts',
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/owner-*.spec.ts',
  workers: 1,
  reporter: 'list',
  timeout: 25000,
  use: {
    ...(executablePath
      ? { launchOptions: { executablePath } }
      : { channel: process.env.STUDIO_BROWSER || 'msedge' }),
    viewport: { width: 1440, height: 900 },
    trace: 'off',
  },
})
