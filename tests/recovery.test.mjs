import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { checkRecovery } from '../scripts/check-recovery.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-recovery-'))
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }))
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgSign=false',
        ...args,
      ],
      { cwd: dir, encoding: 'utf8', stdio: 'pipe' },
    ).trim()
  const branch = 'dev/0.3.1-incomplete'
  const remote = 'refs/remotes/origin/' + branch
  git('init', '-b', branch)
  git('remote', 'add', 'origin', join(dir, 'offline.git'))
  writeFileSync(join(dir, 'HANDOFF.md'), 'Synthetic checkpoint\n')
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ version: '0.3.1' }))
  git('add', 'HANDOFF.md', 'package.json')
  git('commit', '-m', 'fixture')
  const head = git('rev-parse', 'HEAD'),
    tree = git('rev-parse', 'HEAD^{tree}')
  git('update-ref', remote, head)
  return { dir, git, remote, head, tree }
}

test('recovery rejects an interrupted checkpoint, preserving untracked and staged work', (t) => {
  const { dir, git, head, tree } = fixture(t)
  assert.equal(checkRecovery(dir, head, tree).files, 2)
  assert.throws(() => checkRecovery(dir, head, '0'.repeat(40)), /Tree mismatch/)
  const path = join(dir, 'new-work.txt')
  writeFileSync(path, 'unrecorded')
  assert.throws(() => checkRecovery(dir, head, tree), /Unrecorded/)
  git('add', 'new-work.txt')
  assert.throws(() => checkRecovery(dir, head, tree), /Unrecorded/)
  assert.equal(readFileSync(path, 'utf8'), 'unrecorded')
  assert.equal(git('rev-parse', 'HEAD'), head)
})

test('disconnected fetch retains the local commit and rejects stale remote evidence', (t) => {
  const { dir, git, remote, head, tree } = fixture(t)
  writeFileSync(join(dir, 'HANDOFF.md'), 'Saved offline\n')
  git('commit', '-am', 'offline work')
  const local = git('rev-parse', 'HEAD')
  assert.throws(() => git('fetch', 'origin'))
  assert.equal(git('rev-parse', 'HEAD'), local)
  assert.equal(git('rev-parse', remote), head)
  assert.throws(() => checkRecovery(dir, head, tree), /Commit mismatch/)
  assert.throws(() => checkRecovery(dir, local, git('write-tree')), /Commit mismatch/)
  git('merge-base', '--is-ancestor', remote, local)
  assert.equal(git('show', 'HEAD:HANDOFF.md'), 'Saved offline')

  const reconnected = mkdtempSync(join(tmpdir(), 'studio-recovered-origin-'))
  t.after(() => rmSync(reconnected, { recursive: true, force: true, maxRetries: 3 }))
  git('init', '--bare', reconnected)
  git('remote', 'set-url', 'origin', reconnected)
  const branch = git('branch', '--show-current')
  git('push', 'origin', head + ':refs/heads/' + branch)
  git('fetch', 'origin')
  git('merge-base', '--is-ancestor', remote, local)
  git('push', 'origin', 'HEAD:refs/heads/' + branch)
  git('fetch', 'origin')
  assert.equal(checkRecovery(dir, local, git('write-tree')).commit, local)
})

test('a patch requires its own matching branch even for the same tree', (t) => {
  const { dir, git, head, tree } = fixture(t)
  git('switch', '-c', 'dev/0.3.0-incomplete')
  assert.throws(() => checkRecovery(dir, head, tree), /Unexpected recovery branch/)
})
