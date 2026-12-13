import { join } from 'node:path'
import { start } from '../server/api.ts'

// Keep one isolated service for the whole run, even when Playwright replaces a worker.
export default async function browserSetup() {
  process.env.STUDIO_TEST_CODE = crypto.randomUUID()
  process.env.STUDIO_TEST_PASSWORD = crypto.randomUUID()
  const app = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, 'studio.sqlite'),
    Date.now,
    process.env.STUDIO_TEST_CODE,
  )
  process.env.STUDIO_TEST_URL = app.url
  return async () => {
    await app.close()
  }
}
