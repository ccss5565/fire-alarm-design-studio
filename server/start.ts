import { migrateProfile } from './profile.ts'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { start } from './api.ts'
import { officeConfig } from './office.ts'
const office = officeConfig(process.argv, process.env)
const dir = resolve(process.env.STUDIO_DATA || '.data')
mkdirSync(dir, { recursive: true })
if (process.argv.includes('--desktop') && process.env.STUDIO_LEGACY)
  await migrateProfile(dir, process.env.STUDIO_LEGACY)
const app = await start(
  Number(process.env.PORT || (office ? 8443 : 4317)),
  resolve(dir, 'studio.sqlite'),
  Date.now,
  process.env.STUDIO_SETUP_CODE,
  office,
  resolve(dir, 'studio.catalog.sqlite'),
)
delete process.env.STUDIO_SETUP_CODE
if (app.setupCode && process.stdout.isTTY && !process.argv.includes('--desktop'))
  process.stdout.write('First administrator setup code: ' + app.setupCode + '\n')
console.log(
  (app.setupCode ? 'Administrator setup required ' : '') +
    'Fire Alarm Design Studio • Development • ' +
    app.url,
)
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => void app.close())

if (process.argv.includes('--desktop')) {
  process.stdin.once('end', async () => {
    await app.close()
  })
  process.stdin.resume()
}
