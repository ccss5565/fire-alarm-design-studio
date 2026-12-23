import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './generationBrowser.ts'

test('closed project reopens from sealed evidence, exports embedded original and diagnoses damaged bytes without writes', async ({
  page,
  generation: g,
}) => {
  const response = await g.h.save(g.candidate, g.intent)
  expect(response.status).toBe(200)
  g.controls.offline = true
  await g.open(false)
  await expect(page.getByText(/Sealed replay · No fresh/)).toBeVisible()
  await page.getByRole('button', { name: 'View saved sheet' }).click()
  await expect(page.locator('[data-sheet-scene]')).toHaveAttribute(
    'data-scene-digest',
    g.record.scene.digest,
  )
  // This source includes a skipped room. Keep the incomplete-sheet download gate intact.
  await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeDisabled()
  await expect(page.getByText('room-review-unresolved')).toBeVisible()
  await page.getByRole('button', { name: 'Compare regenerated PDF' }).click()
  await expect(page.getByText(/Scene matches · PDF bytes match/)).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Project backup' }).click()
  const saved = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(saved).toEqual(g.candidate)
  g.controls.corrupt = true
  await page.reload()
  await expect(page.getByText(/Generated plan is read-only/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'View saved sheet' })).toHaveCount(0)
  const backup = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export for diagnosis' }).click()
  const project = JSON.parse(await readFile(await (await backup).path(), 'utf8'))
  expect(project.engineering.generations[0].output.base64).toBe('AAAA')
  expect(g.writes).toHaveLength(0)
  expect((await g.saved()).revision).toBe(2)
})
