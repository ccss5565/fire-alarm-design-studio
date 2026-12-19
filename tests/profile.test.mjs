import { signedIn } from './local-user.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { makeProject } from '../shared/design.ts'
import { migrateProfile } from '../server/profile.ts'
const tmp = () => mkdtempSync(join(tmpdir(), 'studio-migrate-'))
test('legacy migration recovers actual snapshots and never replaces an existing project database', async () => {
  const root = tmp(),
    legacy = join(root, 'legacy.sqlite'),
    dest = join(root, 'new', 'Data')
  const project = makeProject('Legacy sample')
  const old = await start(0, legacy)
  try {
    const fetch = await signedIn(old)
    const r = await fetch(old.url + '/api/v1/projects/' + project.id, {
      method: 'PUT',
      headers: { origin: old.url, 'content-type': 'application/json' },
      body: JSON.stringify({ revision: 0, project }),
    })
    assert.ok(r.ok)
  } finally {
    await old.close()
  }
  await migrateProfile(dest, legacy)
  for (const dbfile of [
    legacy,
    join(root, 'new', 'Backups', 'before-0.1.1.sqlite'),
    join(dest, 'studio.sqlite'),
  ]) {
    assert.ok(existsSync(dbfile))
    const db = new DatabaseSync(dbfile, { readOnly: true })
    assert.equal(
      JSON.parse(db.prepare('SELECT snapshot FROM projects').get().snapshot).name,
      'Legacy sample',
    )
    db.close()
  }
  const current = new DatabaseSync(join(dest, 'studio.sqlite'))
  current.exec('UPDATE projects SET revision=2')
  current.close()
  await migrateProfile(dest, legacy)
  const changed = new DatabaseSync(join(dest, 'studio.sqlite'))
  assert.equal(changed.prepare('SELECT revision FROM projects').get().revision, 2)
  changed.close()
})
test('invalid legacy data is preserved and never activated', async () => {
  const root = tmp(),
    old = join(root, 'old.sqlite'),
    dir = join(root, 'Data')
  mkdirSync(dir)
  writeFileSync(old, 'not a database')
  await assert.rejects(() => migrateProfile(dir, old))
  assert.equal(existsSync(join(dir, 'studio.sqlite')), false)
  assert.equal(readFileSync(old, 'utf8'), 'not a database')
})
test('per-profile settings survive a restart independently of project data', async (t) => {
  const db = join(tmp(), 'studio.sqlite')
  let app = await start(0, db)
  t.after(() => app.close())
  let fetch = await signedIn(app)
  const r = await fetch(app.url + '/api/v1/preferences', {
    method: 'PUT',
    headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ advanced: true, door: '36 1/2' }),
  })
  assert.equal(r.status, 200)
  await app.close()
  app = await start(0, db)
  fetch = await signedIn(app)
  assert.deepEqual(await (await fetch(app.url + '/api/v1/preferences')).json(), {
    advanced: true,
    door: '36 1/2',
    coverage: false,
  })
})
