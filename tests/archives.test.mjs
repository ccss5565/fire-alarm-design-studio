import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { archives, restore } from '../server/archives.ts'
import { signedIn } from './local-user.mjs'
import { makeProject, uid } from '../shared/design.ts'

test('recover encrypted revisions into a new profile and preserve originals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'history-'))
  const path = join(root, 'studio.sqlite')
  const app = await start(0, path)
  t.after(() => app.close())
  const fetch = await signedIn(app)
  const p = makeProject('Archive proof')
  const endpoint = app.url + '/api/v1/projects/' + p.id
  const editor = uid()
  const headers = {
    origin: app.url,
    'content-type': 'application/json',
    'x-studio-editor': editor,
    'x-studio-revision': '1',
  }
  const write = (revision) =>
    fetch(endpoint, { method: 'PUT', headers, body: JSON.stringify({ project: p, revision }) })
  assert.ok((await write(0)).ok)
  assert.ok((await fetch(endpoint + '/lease', { method: 'POST', headers })).ok)
  p.name = 'New title'
  assert.ok((await write(1)).ok)
  const history = await (await fetch(endpoint + '/history')).json()
  assert.deepEqual(
    history.map((r) => [r.name, r.revision, r.author]),
    [
      ['New title', 2, 'Fixture'],
      ['Archive proof', 1, 'Fixture'],
    ],
  )
  const url = app.url + '/api/v1/backups'
  const run = async () => {
    const r = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ hours: 1, keep: 1, now: true }),
    })
    assert.equal(r.status, 200)
    return r.json()
  }
  const first = await run()
  assert.equal(first.failure, 0)
  writeFileSync(join(first.destination, 'unrelated.txt'), 'untouched')
  const status = await run()
  assert.ok(status.success)
  const files = readdirSync(status.destination).filter((n) => n.endsWith('.fadsenc'))
  assert.equal(files.length, 1)
  assert.ok(existsSync(join(first.destination, 'unrelated.txt')))
  const file = join(status.destination, files[0])
  const data = readFileSync(file)
  assert.equal(data.includes('Archive proof'), false)
  const dir = join(root, 'recovered')
  await restore(file, status.keyPath, dir)
  await assert.rejects(restore(file, status.keyPath, dir))
  const copy = await start(0, join(dir, 'studio.sqlite'))
  t.after(() => copy.close())
  assert.ok(copy.setupCode)
  const load = await signedIn(copy)
  const saved = copy.url + '/api/v1/projects/' + p.id
  assert.equal((await (await load(saved + '/1')).json()).project.name, 'Archive proof')
  assert.equal((await (await load(saved)).json()).project.name, 'New title')
  data[24] ^= 1
  const damaged = join(root, 'damaged.fadsenc')
  writeFileSync(damaged, data)
  await assert.rejects(restore(damaged, status.keyPath, join(root, 'broken')))
  assert.ok(!existsSync(join(root, 'broken', 'studio.sqlite')))
})
test('backup schedule respects pause and retry, failed destinations surface errors', async () => {
  const root = mkdtempSync(join(tmpdir(), 'schedule-'))
  const path = join(root, 'studio.sqlite')
  const db = new DatabaseSync(path)
  db.exec(
    "CREATE TABLE projects(id,revision,snapshot);CREATE TABLE originals(data);PRAGMA user_version=1;ATTACH DATABASE ':memory:' AS identity",
  )
  let now = Date.now()
  const schedule = archives(db, path, () => now)
  try {
    await schedule.configure({ hours: 1, keep: 2, now: false })
    await schedule.tick()
    assert.equal(schedule.status().success, now)
    now += 1000
    await schedule.tick()
    assert.notEqual(schedule.status().success, now)
    now += 3600000
    await schedule.tick()
    assert.equal(schedule.status().success, now)
    await schedule.configure({ hours: 0, keep: 2, now: false })
    now += 86400000
    await schedule.tick()
    assert.notEqual(schedule.status().success, now)
    const failed = archives(db, path, () => now, path)
    try {
      await failed.configure({ hours: 1, keep: 1, now: true })
      assert.equal(failed.status().failure, now)
    } finally {
      await failed.close()
    }
  } finally {
    await schedule.close()
    db.close()
  }
})
