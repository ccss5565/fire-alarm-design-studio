import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

if (!process.env.STUDIO_OWNER_SAMPLE_DIR?.trim()) {
  throw Error('Set STUDIO_OWNER_SAMPLE_DIR to the directory containing all three originals.')
}
mkdirSync('artifacts/owner-checks', { recursive: true })
const output = mkdtempSync('artifacts/owner-checks/run-')
console.log('Private logs and browser diagnostics in', output)
for (const [name, args] of [
  ['node', ['--test', 'tests/owner-plan-comparison.mjs']],
  ['chromium', ['node_modules/playwright/cli.js', 'test', '--config=playwright.owner.config.ts']],
]) {
  const run = spawnSync(process.execPath, args, {
    windowsHide: true,
    encoding: 'utf8',
    timeout: 180000,
    env: { ...process.env, STUDIO_TEST_FOLDER: join(process.cwd(), output), STUDIO_TEST_EXECUTABLE: '' },
  })
  writeFileSync(join(output, name + '.log'), [run.stdout, run.stderr, run.error].join('\n'))
  console.log(name, run.status === 0 ? 'passed' : 'blocked or failed')
  if (run.status !== 0) process.exitCode = 1
}
