import { test, expect, type Page } from './signedIn.ts'
import { readFile } from 'node:fs/promises'
const importDiagnostics = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const entries: string[] = []
  importDiagnostics.set(page, entries)
  page.on('response', (response) => {
    if (response.url().includes('/api/v1/projects')) {
      entries.push(`RESPONSE ${response.request().method()} ${response.status()} ${response.url()}`)
    }
  })
  page.on('requestfailed', (request) => {
    if (request.url().includes('/api/v1/projects')) {
      entries.push(`FAILED ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`)
    }
  })
  page.on('pageerror', (error) => entries.push(`PAGE ERROR ${error.message}`))
})
test.afterEach(async ({ page }, testInfo) => {
  if (!testInfo.error) return
  console.log('IMPORT DIAGNOSTICS', JSON.stringify(importDiagnostics.get(page), null, 2))
  console.log('IMPORT FAILURE BODY', (await page.locator('body').innerText()).slice(-6000))
})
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
  await expect(page.getByRole('heading', { name: 'Revised plan upload' })).toBeVisible()
  await page.getByRole('button', { name: 'Add Without Comparing' }).click()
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
  await page.getByRole('button', { name: 'Add Without Comparing' }).click()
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
    ctx.fillText('SCALE 1:100', 100, 180)
    ctx.fillText('LOBBY 101', 100, 250)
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
  await click('Identify')
  await click('Read drawing text')
  await expect(
    page.getByTestId('candidate').filter({ hasText: 'Room' }).getByRole('textbox'),
  ).toHaveValue('LOBBY 101', { timeout: 30000 })
  expect(external).toEqual([])
})


test('PDF architectural evidence is editable, reviewable and persistent', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill('Identification check')
  await page.getByRole('button', { name: 'Create project' }).click()
  const source = await page.context().newPage()
  await source.setContent(
    '<p>SCALE 1/4" = 1\'-0"</p><p>LEVEL 1</p><p>LOBBY 101</p><p>CORRIDOR 120</p><p>STAIR A</p><p>DOOR 101</p><p>CEILING HEIGHT 10\'-0"</p><p>OCCUPANCY: BUSINESS</p><p>FULLY SPRINKLERED</p>',
  )
  const pdf = await source.pdf({ width: '6in', height: '4in' })
  await source.close()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import plan' }).click()
  await (await chooser).setFiles({ name: 'Identified.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Identify', exact: true }).click()
  const assumption = (kind: string) =>
    page.getByTestId('candidate').filter({ hasText: kind }).getByRole('textbox')
  const room = page.getByTestId('candidate').filter({ hasText: 'Room' })
  await expect(room).toBeVisible()
  await expect(room.getByRole('textbox')).toHaveValue('LOBBY 101')
  await expect(room).toContainText('PDF text · page 1')
  await expect(room).toContainText('85%')
  await expect(assumption('Floor')).toHaveValue('LEVEL 1')
  await expect(assumption('Corridor')).toHaveValue('CORRIDOR 120')
  await expect(assumption('Stair')).toHaveValue('STAIR A')
  await expect(assumption('Door')).toHaveValue('DOOR 101')
  await expect(assumption('Ceiling height')).toHaveValue('CEILING HEIGHT 10\'-0"')
  await expect(assumption('Occupancy')).toHaveValue('OCCUPANCY: BUSINESS')
  await expect(assumption('Sprinkler status')).toHaveValue('FULLY SPRINKLERED')
  await room.getByRole('textbox').fill('Reception 101')
  await room.getByRole('button', { name: 'Confirm assumption' }).click()
  await expect(room).toContainText('Confirmed')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Identify', exact: true }).click()
  await expect(
    page.getByTestId('candidate').filter({ hasText: 'Room' }).getByRole('textbox'),
  ).toHaveValue('Reception 101')
})

test('a reviewed DXF wall layer becomes editable geometry without calibration', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill('DXF identification')
  await page.getByRole('button', { name: 'Create project' }).click()
  const dxf = Buffer.from(
    '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nA-WALL\n10\n10\n20\n20\n11\n110\n21\n120\n0\nENDSEC\n0\nEOF\n',
  )
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import plan' }).click()
  await (await chooser).setFiles({ name: 'Walls.dxf', mimeType: 'application/dxf', buffer: dxf })
  await page.getByRole('button', { name: 'Identify', exact: true }).click()
  const wall = page.getByTestId('candidate').filter({ hasText: 'Wall' })
  await expect(wall.getByRole('textbox')).toHaveValue('A-WALL')
  await expect(wall).toContainText('DXF layer')
  await wall.getByRole('button', { name: 'Confirm assumption' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('[data-kind=Wall]')).toHaveCount(1)
  await expect(page.getByText('Scale unset')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-kind=Wall]')).toHaveCount(1)
})
