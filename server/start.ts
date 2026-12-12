import { migrateProfile } from './profile.ts'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { start } from './api.ts'
const dir = resolve(process.env.STUDIO_DATA || '.data')
mkdirSync(dir, { recursive: true })
if (process.argv.includes('--desktop') && process.env.STUDIO_LEGACY)
  await migrateProfile(dir, process.env.STUDIO_LEGACY)
const app = await start(Number(process.env.PORT || 4317), resolve(dir, 'studio.sqlite'))
console.log('Fire Alarm Design Studio • Development • ' + app.url)
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => void app.close())

if (process.argv.includes('--desktop')) {
  process.stdin.once('end', async () => {
    await app.close()
  })
  process.stdin.resume()
}
