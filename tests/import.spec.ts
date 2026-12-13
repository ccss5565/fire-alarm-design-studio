import { test, expect } from './signedIn.ts'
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
  await source.setContent(`<p style="break-after:page">Scale 1/4" = 1'-0"</p><p>Synthetic south</p>`)
  const pdf = await source.pdf({ width: '6in', height: '4in' })
  await source.close()
  await choose('Plans.pdf', pdf)
  await expect(page.getByText('1:48', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page.getByRole('button', { name: 'Plans · 2', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Plans · 2', exact: true }).click()
  await expect(page.locator('.sheet image')).toBeVisible()
  await expect(page.getByText(/using an exterior door opening/)).toBeVisible()
  await page.getByRole('button', { name: 'Skip for now' }).click()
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
test('door reference requires confirmation and accepts inches, including fractions', async ({
  page,
}) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('New project')
  await page.getByLabel('Project name').fill('Door test')
  await click('Create project')
  await click('Calibrate')
  await click('Use door opening')
  const sheet = page.getByTestId('sheet')
  await sheet.click({ position: { x: 126, y: 163 } })
  await sheet.click({ position: { x: 245, y: 163 } })
  const field = page.getByLabel('Known distance (inches)')
  await expect(field).toHaveValue('38.28')
  await expect(page.getByRole('button', { name: 'Set scale' })).toBeDisabled()
  await field.fill('36 1/2')
  await page.getByLabel('I confirmed this dimension').check()
  await click('Set scale')
  await expect(page.getByText('User scale')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await click('Calibrate')
  await expect(page.getByText(/36.5 in/)).toBeVisible()
  await click('Use door opening')
  await sheet.click({ position: { x: 123, y: 122 } })
  await sheet.click({ position: { x: 241, y: 121 } })
  await expect(page.getByLabel('Known distance (inches)')).toHaveValue('36 1/2')
})

test('a scanned-only PDF offers local OCR evidence and never applies a result without confirmation', async ({
  page,
}) => {
  test.setTimeout(60000)
  const sample = await page.context().newPage()
  await sample.setContent('<canvas width="800" height="400" style="width:500px;height:250px"></canvas>')
  await sample.evaluate(() => {
    const ctx = document.querySelector('canvas')!.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 800, 400)
    ctx.fillStyle = 'black'
    ctx.font = 'bold 50px Arial'
    ctx.fillText('SCALE 1:100', 100, 210)
  })
  const buffer = await sample.pdf({ width: '6in', height: '4in' })
  await sample.close()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('New project')
  await page.getByLabel('Project name').fill('Scanned page')
  await click('Create project')
  const origin = new URL(page.url()).origin
  const external: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== origin) external.push(r.url())
  })
  const chooser = page.waitForEvent('filechooser')
  await click('Import plan')
  await (await chooser).setFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer })
  await expect(page.getByText('Local text recognition complete')).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('button', { name: /1:100 OCR/ })).toBeVisible()
  expect(external).toEqual([])
  await page.getByRole('button', { name: /1:100 OCR/ }).click()
  await expect(page.getByRole('button', { name: 'Apply selected scale' })).toBeDisabled()
  await page.getByLabel(/checked this scale/).check()
  await click('Apply selected scale')
  await expect(page.getByText('User scale')).toBeVisible()
})
