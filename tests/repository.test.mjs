import test from 'node:test'
import { resultsTable } from '../scripts/results.mjs'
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
test('the active changelog entry matches the package, lockfile, launcher and installer notes', () => {
  const read = (file) => readFileSync(file, 'utf8')
  const v = JSON.parse(read('package.json')).version
  const lock = JSON.parse(read('package-lock.json'))
  assert.equal(lock.version, v)
  assert.equal(lock.packages[''].version, v)
  assert.equal(read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)\b/m)?.[1], v)
  assert.ok(read('windows/Studio.cs').includes('AssemblyVersion("' + v + '.0")'))
  assert.ok(read('windows/START.txt').startsWith('Fire Alarm Design Studio ' + v))
})

test('the immutable 0.1.0 baseline is tracked and CI uses the repository fixture', () => {
  const baselinePath = 'windows/baseline/Studio-0.1.0-unsigned-dev-x64.exe'
  execFileSync('git', ['ls-files', '--error-unmatch', baselinePath], { stdio: 'pipe' })
  const baseline = readFileSync(baselinePath)
  assert.equal(baseline.byteLength, 32121534)
  assert.equal(
    createHash('sha256').update(baseline).digest('hex'),
    '2ccc6c3126e78d49fe417a9f438ba62e4fdaff42ad9da2bb0111469f71379209',
  )
  const workflow = readFileSync('.github/workflows/verify.yml', 'utf8')
  assert.doesNotMatch(workflow, /49031028276|gh run download/)
  assert.ok(workflow.includes(baselinePath))
  assert.ok(workflow.includes('artifacts/baseline'))
})

test('the dashboard separates missing, incomplete and older results from the recorded checkpoint', () => {
  const commit = '1'.repeat(40)
  const run = {
    commit,
    job: 1,
    completed: '2026-12-13T13:25:17Z',
    suites: 'Fixture',
    total: 10,
    passed: 4,
    failed: 3,
    skipped: 2,
    notRun: 1,
  }
  assert.match(resultsTable(commit, []), /Verification pending/)
  assert.match(resultsTable(commit, [run]), /Recorded checkpoint/)
  assert.ok(resultsTable(commit, [run]).endsWith('| 4 | 3 | 2 | 1 |'))
  assert.match(resultsTable('2'.repeat(40), [run]), /Earlier or different build/)
  for (const override of [
    { passed: 5 },
    { skipped: undefined },
    { completed: '2026-02-31T00:00:00Z' },
    { job: null },
  ])
    assert.throws(() => resultsTable(commit, [{ ...run, ...override }]))
})
