import { defineConfig } from '@playwright/test'
import base from './playwright.config.ts'

export default defineConfig(base, {
  testIgnore: [],
  testMatch: '**/owner-*.spec.ts',
  timeout: 60000,
  use: { channel: 'chromium', screenshot: 'only-on-failure' },
})
