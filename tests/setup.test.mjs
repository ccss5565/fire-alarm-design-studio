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
