import { expect } from '@playwright/test'
import { test } from './generationBrowser.ts'

test('pending restart, explicit absent retry, committed response loss and one Undo/Redo', async ({
  page,
  generation: g,
}) => {
  const check = page.getByRole('button', { name: 'Check generation status' })
  const retry = page.getByRole('button', { name: 'Retry identical generation' })
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const redo = page.getByRole('button', { name: 'Redo', exact: true })
  await g.open()
  await expect(check).toBeEnabled()
  expect(g.controls.queries).toBe(0)
  for (const status of [
    { state: 'pending', recovery: 'awaiting-executor' },
    { state: 'pending', recovery: 'integrity-blocked' },
    { state: 'ambiguous' },
  ]) {
    g.controls.status = status
    await check.click()
    await expect(check).toBeEnabled()
    await expect(undo).toBeDisabled()
    await expect(redo).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Generate from plan', exact: true })).toBeDisabled()
    expect(g.writes).toHaveLength(0)
    await page.reload()
    await expect(check).toBeEnabled()
  }
  g.controls.status = undefined
  await check.click()
  await expect(retry).toBeEnabled()
  expect(g.writes).toHaveLength(0)
  g.controls.drop = true
  await retry.click()
  await expect(check).toBeEnabled()
  expect(g.writes).toHaveLength(1)
  expect(JSON.parse(g.writes[0])).toEqual({ revision: 1, project: g.candidate, generation: g.intent })
  expect((await g.saved()).revision).toBe(2)
  g.controls.drop = false
  await page.reload()
  await check.click()
  await expect(check).toHaveCount(0)
  await expect(undo).toBeEnabled()
  expect(g.writes).toHaveLength(1)
  await undo.click()
  await expect.poll(async () => (await g.saved()).revision).toBe(3)
  expect((await g.saved()).project).toEqual(g.h.input.base)
  await expect(undo).toBeDisabled()
  await redo.click()
  await expect.poll(async () => (await g.saved()).revision).toBe(4)
  expect((await g.saved()).project).toEqual(g.candidate)
  await expect(page.getByRole('button', { name: 'View saved sheet' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('button', { name: 'View saved sheet' })).toBeEnabled()
  expect(g.writes).toHaveLength(3)
})

test('retryable survives restart and explicit discard releases editing without saving', async ({
  page,
  generation: g,
}) => {
  g.controls.status = { state: 'retryable', code: 'acceptance-interrupted' }
  await g.open()
  await page.getByRole('button', { name: 'Check generation status' }).click()
  await expect(page.getByText(/Retained request: retryable/)).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Discard generation draft' }).click()
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeEnabled()
  expect(g.writes).toHaveLength(0)
})

test('IndexedDB transaction abort keeps generation locked before a query or save', async ({
  page,
  generation: g,
}) => {
  await g.open()
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      const req = put.apply(this, args)
      if (this.name === 'wizard-acceptance')
        req.addEventListener('success', () => this.transaction.abort())
      return req
    }
  })
  await page.getByRole('button', { name: 'Check generation status' }).click()
  await expect(page.getByRole('alert').filter({ hasText: /Reload recovery unavailable/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeDisabled()
  expect(g.controls.queries).toBe(0)
  expect(g.writes).toHaveLength(0)
})

test('sign out clears this account’s retained generation from IndexedDB', async ({
  page,
  generation: g,
}) => {
  await g.open()
  await expect(page.getByRole('button', { name: 'Check generation status' })).toBeEnabled()
  const retained = () =>
    page.evaluate(
      (key) =>
        new Promise<boolean>((resolve, reject) => {
          const db = indexedDB.open('fire-alarm-design-studio-recovery', 1)
          db.onerror = () => reject(db.error)
          db.onsuccess = () => {
            const request = db.result
              .transaction('wizard-acceptance')
              .objectStore('wizard-acceptance')
              .get(key)
            request.onsuccess = () => {
              db.result.close()
              resolve(!!request.result)
            }
            request.onerror = () => reject(request.error)
          }
        }),
      g.key,
    )
  expect(await retained()).toBe(true)
  page.on('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'My account' }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()
  await expect.poll(retained).toBe(false)
  expect(g.writes).toHaveLength(0)
})

test('competing interrupted edit can be exported and discarded before generation recovery', async ({
  page,
  generation: g,
}) => {
  const h = g.h
  const response = await h.request(h.endpoint + '/draft', {
    method: 'PUT',
    headers: {
      origin: h.app.url,
      'content-type': 'application/json',
      'x-studio-editor': h.editor,
      'x-studio-sequence': '1',
    },
    body: JSON.stringify({
      revision: 1,
      project: { ...h.input.base, name: 'Interrupted standalone edit' },
    }),
  })
  expect(response.ok).toBeTruthy()
  await g.open()
  const status = page.getByRole('button', { name: 'Check generation status' })
  await expect(page.getByRole('button', { name: 'Download edit' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Recover edit' })).toHaveCount(0)
  await expect(status).toBeDisabled()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Discard edit' }).click()
  await expect(status).toBeEnabled()
  await status.click()
  await expect(page.getByRole('button', { name: 'Retry identical generation' })).toBeEnabled()
  expect(g.writes).toHaveLength(0)
})
