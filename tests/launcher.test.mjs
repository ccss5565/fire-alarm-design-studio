import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('launcher setup code supports selection, button copy and secure clearing', (t) => {
  const dir = mkdtempSync(join(process.env.TEMP || tmpdir(), 'studio-launcher-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const executable = join(dir, 'LauncherTest.exe')
  const compiler = join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  execFileSync(compiler, [
    '/nologo',
    '/target:exe',
    '/platform:x64',
    '/optimize+',
    '/out:' + executable,
    '/codepage:65001',
    '/main:TestLauncher',
    resolve('windows/Profile.cs'),
    resolve('windows/Studio.cs'),
    resolve('windows/TestLauncher.cs'),
  ], { stdio: 'inherit' })
  assert.doesNotThrow(() => execFileSync(executable, [], { stdio: 'inherit', timeout: 20000 }))
})

test('launcher delayed exit, canceled close and restart keep accurate state', (t) => {
  const dir = mkdtempSync(join(process.env.TEMP || tmpdir(), 'studio-shutdown-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const executable = join(dir, 'ShutdownTest.exe')
  const compiler = join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  execFileSync(compiler, [
    '/nologo',
    '/target:exe',
    '/platform:x64',
    '/optimize+',
    '/out:' + executable,
    '/codepage:65001',
    '/main:TestShutdown',
    resolve('windows/Profile.cs'),
    resolve('windows/Studio.cs'),
    resolve('windows/TestShutdown.cs'),
  ], { stdio: 'inherit' })
  assert.doesNotThrow(() => execFileSync(executable, [], { stdio: 'inherit', timeout: 30000 }))
})
