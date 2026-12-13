import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function checkRecovery(cwd, commit, tree) {
  if (![commit, tree].every((value) => /^[0-9a-f]{40}$/.test(value)))
    throw Error('Supply full independently confirmed commit and tree IDs.')
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const changes = git('status', '--short', '--untracked-files=all')
  if (changes) throw Error('Unrecorded changes. Inspect git status before relying on the handoff.')
  const { version } = JSON.parse(readFileSync(resolve(cwd, 'package.json'), 'utf8'))
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version))
    throw Error('Invalid application version')
  const branch = 'dev/' + version + '-incomplete'
  if (git('branch', '--show-current') !== branch) throw Error('Unexpected recovery branch')
  if (
    git('rev-parse', 'HEAD') !== commit ||
    git('rev-parse', 'refs/remotes/origin/' + branch) !== commit
  )
    throw Error('Commit mismatch. Check remote ancestry before reconciling.')
  if (git('rev-parse', 'HEAD^{tree}') !== tree || git('write-tree') !== tree)
    throw Error('Tree mismatch. Compare the checkout with the remote checkpoint.')
  git('fsck', '--no-dangling', '--no-reflogs', commit)
  return { branch, commit, tree, files: git('ls-files', '-z').split('\0').length - 1 }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(checkRecovery(process.cwd(), process.argv[2], process.argv[3]))
