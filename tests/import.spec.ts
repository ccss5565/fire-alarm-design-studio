import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('import and reopen original-backed PNG, multipage PDF and DXF with no implied scale', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill('Import check')
  await page.getByRole('button', { name: 'Create project' }).click()
  const choose = async (name: string, buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser', { timeout: 4000 })
    await page.getByRole('button', { name: 'Import plan' }).click({ timeout: 3000 })
    await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer })
  }
  const png = await page.getByTestId('sheet').screenshot()
  await choose('Level A.png', png)
  await expect(page.locator('.sheet image')).toBeVisible()
  await expect(page.getByText('Scale unset')).toBeVisible()
  const source = await page.context().newPage()
  await source.setContent('<p style="break-after:page">Synthetic north</p><p>Synthetic south</p>')
  const pdf = await source.pdf({ width: '6in', height: '4in' })
  await source.close()
  await choose('Plans.pdf', pdf)
  await expect(page.getByRole('button', { name: 'Plans · 2', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Plans · 2', exact: true }).click()
  await expect(page.locator('.sheet image')).toBeVisible()
  const dxf = Buffer.from(
    '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n10\n20\n20\n11\n110\n21\n120\n0\nENDSEC\n0\nEOF\n',
  )
  await choose('Annex.dxf', dxf)
  await expect(page.getByText(/DXF preview/)).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Annex', exact: true }).click()
  await expect(page.locator('.sheet image')).toBeVisible()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Project backup' }).click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.sources.map((s: { base64: string }) => s.base64)).toEqual(
    [png, pdf, dxf].map((b) => b.toString('base64')),
  )
  expect(data.floors.every((f: { scale: unknown }) => f.scale === null)).toBe(true)
  await choose('bad.png', Buffer.from('bad input'))
  await expect(page.getByText(/Unable to import/)).toBeVisible()
})
