import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const spec = readFileSync('MASTER_PROMPT.md', 'utf8')
test('the supplied scope is byte-for-byte recoverable', () => {
  assert.equal(
    createHash('sha256').update(spec).digest('hex'),
    '3b86ca64d8c6b680a062accb910d7a7505c630b63f67a7d661fcb29f45ca948d',
  )
})
test('no working data or credential files in tracked sources', () => {
  const names = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0')
  assert.deepEqual(
    names.filter((name) =>
      /(^|\/)\.env($|\.)|\.(key|pfx|pem|sqlite3?|db|fads|pdf|dxf|bak)$/i.test(name),
    ),
    [],
  )
})
test('the dashboard includes every scope record once and matches the evidence', () => {
  const dashboard = readFileSync('STATUS.md', 'utf8')
  const rows = readFileSync('REQUIREMENTS.md', 'utf8').match(/^\| FAS-\d+ /gm)
  assert.ok(rows && rows.length > 180)
  assert.equal(new Set(rows).size, rows.length)
  assert.ok(dashboard.includes(' of ' + rows.length + ' '))
  execFileSync(process.execPath, ['scripts/status.mjs', '--check'])
})
