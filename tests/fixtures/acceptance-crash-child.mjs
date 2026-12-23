import { DatabaseSync } from 'node:sqlite'
import { dirname, join } from 'node:path'
import { start } from '../../server/api.ts'
import { AcceptanceLedger } from '../../server/acceptanceLedger.ts'

const [path, mode] = process.argv.slice(2)
const projectId = '11111111-1111-4111-8111-111111111111'
const acceptanceId = '22222222-2222-4222-8222-222222222222'
const intentDigest = 'a'.repeat(64)
const updated = '2026-12-19T12:00:00.000Z'

// Hold the real service lock until the parent terminates this subprocess.
await start(0, path, Date.now, undefined, undefined, join(dirname(path), 'catalog.sqlite'))
const db = new DatabaseSync(path)
db.exec('PRAGMA busy_timeout=5000')
db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
const ledger = new AcceptanceLedger(db)
const decision = ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest })
if (decision.action !== 'execute') throw Error('Crash fixture could not register its acceptance')

db.exec('BEGIN IMMEDIATE')
if (mode !== 'identity-only') {
  db.prepare('INSERT INTO projects VALUES(?,?,?,?)').run(projectId, 2, updated, '{}')
  db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
    1,
    'actor',
    'Revision saved',
    projectId,
    JSON.stringify({ acceptanceId, intentDigest, before: 1, after: 2 }),
  )
}
if (mode !== 'project-only') {
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
}
if (mode !== 'before-commit') db.exec('COMMIT')

process.stdout.write('ready\n')
setInterval(() => {}, 1000)
