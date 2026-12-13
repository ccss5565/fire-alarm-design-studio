import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('setup cannot evaluate removal-only conditions while writing uninstall data', () => {
  const source = readFileSync('windows/studio.iss', 'utf8')
  const [directives, code] = source.split('[Code]')
  assert.doesNotMatch(directives, /UninstallSilent/i)
  assert.doesNotMatch(directives, /--retention/i)
  assert.match(
    code,
    /procedure CurUninstallStepChanged[\s\S]*?usUninstall[\s\S]*?if UninstallSilent then Exit[\s\S]*?--retention/i,
  )
  assert.equal(source.match(/UninstallSilent/gi)?.length, 1)
})

test('installer offers default-on Studio launch only after interactive setup', () => {
  const source = readFileSync('windows/studio.iss', 'utf8')
  const runSection = source.split('[Run]')[1]?.split(/\r?\n\[/)[0]
  assert.ok(runSection, 'Missing installer Run section')
  const entries = runSection.split(/\r?\n/).filter((line) => line.includes('{app}\\Studio.exe'))
  assert.equal(entries.length, 1)
  const entry = entries[0]
  assert.match(entry, /Description:\s*"\{cm:LaunchProgram,Fire Alarm Design Studio\}"/i)
  for (const flag of ['nowait', 'postinstall', 'skipifsilent', 'runasoriginaluser']) {
    assert.match(entry, new RegExp(`Flags:[^\\r\\n]*\\b${flag}\\b`, 'i'))
  }
  assert.doesNotMatch(entry, /\bunchecked\b/i)
})
