import { test, expect, type Page } from './signedIn.ts'
import { readFile } from 'node:fs/promises'

async function drawing(page: Page, offset: number) {
  const url = await page.evaluate((shift) => {
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 400
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.fillRect(0, 0, 600, 400)
    context.fillStyle = 'black'
    context.fillRect(120 + shift, 120, 180, 120)
    return canvas.toDataURL('image/png')
  }, offset)
  return Buffer.from(url.split(',')[1], 'base64')
}
async function choose(page: Page, name: string, buffer: Buffer) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import plan' }).click()
  await (await chooser).setFiles({ name, mimeType: 'image/png', buffer })
}
async function project(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill(name)
  await page.getByRole('button', { name: 'Create project' }).click()
}

test('revised upload can cancel, add without comparing, then compare later with originals retained', async ({
  page,
}) => {
  test.setTimeout(60000)
  await project(page, 'Manual comparison')
  const original = await drawing(page, 0)
  const revised = await drawing(page, 160)
  await choose(page, 'Original.png', original)
  await expect(page.locator('.sheet image')).toBeVisible()
  await choose(page, 'Revised.png', revised)
  await page.getByRole('button', { name: 'Cancel Upload' }).click()
  await expect(page.getByRole('button', { name: 'Revised', exact: true })).toHaveCount(0)
  await choose(page, 'Revised.png', revised)
  await page.getByRole('button', { name: 'Add Without Comparing' }).click()
  await expect(page.getByRole('button', { name: 'Revised', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Original', exact: true }).click()
  await page.getByRole('button', { name: 'Compare drawings' }).click()
  await page.getByLabel('Revised floor').selectOption({ label: 'Revised' })
  await expect(page.getByLabel('Alignment X')).toHaveValue('0')
  await page.getByRole('button', { name: 'Analyze drawings' }).click()
  await expect(page.getByText(/revision clouds/)).toBeVisible()
  await page.getByRole('button', { name: 'Apply comparison' }).click()
  await expect(page.locator('[data-testid="revision-cloud"]').first()).toBeVisible()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Project backup' }).click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.sources.map((source: { base64: string }) => source.base64)).toEqual([
    original.toString('base64'),
    revised.toString('base64'),
  ])
  expect(data.comparisons).toHaveLength(1)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Compare drawings' }).click()
  await expect(page.getByText(/Compared Original/)).toBeVisible()
})

test('Compare Drawings marks affected devices and persists review decisions without moving them', async ({
  page,
}) => {
  test.setTimeout(60000)
  await project(page, 'Direct comparison')
  await choose(page, 'Original.png', await drawing(page, 0))
  await expect(page.locator('.sheet image')).toBeVisible()
  await page.getByRole('button', { name: 'Smoke detector', exact: true }).click()
  const sheet = await page.getByTestId('sheet').boundingBox()
  await page.mouse.click(sheet!.x + sheet!.width * 0.35, sheet!.y + sheet!.height * 0.45)
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await choose(page, 'Revised.png', await drawing(page, 160))
  await page.locator('dialog').getByRole('button', { name: 'Compare Drawings', exact: true }).click()
  await page.getByRole('button', { name: 'Analyze drawings' }).click()
  await expect(page.getByText(/Affected device/)).toBeVisible()
  await page.getByRole('button', { name: 'Apply comparison' }).click()
  await expect(page.locator('[data-testid="revision-cloud"]').first()).toBeVisible()
  await page.getByRole('button', { name: 'Compare drawings' }).click()
  const suggestion = page.getByTestId('revision-change').filter({ hasText: 'Affected device' })
  await expect(suggestion).toBeVisible()
  const before = await page.getByTestId('device').first().getAttribute('transform')
  await suggestion.getByRole('button', { name: 'Accept suggestion' }).click()
  await expect(suggestion).toContainText('Accepted')
  await expect(page.getByTestId('device').first()).toHaveAttribute('transform', before!)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Compare drawings' }).click()
  await expect(page.getByTestId('revision-change').filter({ hasText: 'Affected device' })).toContainText(
    'Accepted',
  )
})
