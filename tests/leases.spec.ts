import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function create(page: Page) {
  await page.goto('/')
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Two clients')
  await button(page, 'Create project').click()
  await expect(button(page, 'Smoke detector')).toBeEnabled()
}
async function draw(page: Page, x: number) {
  await button(page, 'Smoke detector').click()
  await page.getByTestId('sheet').click({ position: { x, y: 180 } })
  await page.keyboard.press('Escape')
}

test('a second window inspects a pinned revision and can edit the latest after release', async ({
  page,
  context,
}) => {
  await create(page)
  await draw(page, 190)
  await expect(page.locator('.save')).toHaveText('Saved')
  const reader = await context.newPage()
  await reader.goto(page.url())
  await expect(reader.getByRole('status')).toContainText('Another window')
  for (const name of ['Smoke detector', 'Calibrate', 'Add floor', 'Import plan', 'Undo']) {
    await expect(button(reader, name)).toBeDisabled()
  }
  const device = reader.getByTestId('device')
  await device.click()
  await expect(button(reader, 'Delete')).toBeDisabled()
  await expect(reader.locator('.inspector input')).toBeDisabled()
  await reader.keyboard.press('Delete')
  await expect(device).toHaveCount(1)
  await button(reader, 'Calculations').click()
  await expect(reader.getByLabel('Base standby (mA)')).toBeDisabled()
  await expect(button(reader, 'Apply changes')).toBeDisabled()
  await reader.keyboard.press('Escape')
  await reader.setViewportSize({ width: 390, height: 844 })
  await expect(button(reader, 'Reload & try editing')).toBeVisible()
  expect(await reader.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
  await reader.screenshot({ path: 'artifacts/lease-reader.png' })
  await reader.setViewportSize({ width: 1440, height: 900 })
  await draw(page, 310)
  await expect(page.locator('.save')).toHaveText('Saved')
  await expect(device).toHaveCount(1)
  const released = page.waitForResponse(
    (r) => r.url().endsWith('/lease') && r.request().method() === 'DELETE',
  )
  await button(page, 'Projects').click()
  expect((await released).ok()).toBeTruthy()
  await button(reader, 'Reload & try editing').click()
  await expect(device).toHaveCount(2)
  await draw(reader, 450)
  await expect(device).toHaveCount(3)
  await expect(reader.locator('.save')).toHaveText('Saved')
  // Simulate an unload beacon lost in transit. Reload must still replace
  // this document's own lease, never a different editor's.
  await reader.evaluate(() => {
    navigator.sendBeacon = () => true
  })
  await reader.reload()
  await expect(reader.locator('.accessNotice')).toHaveCount(0)
  await expect(button(reader, 'Smoke detector')).toBeEnabled()
  await expect(device).toHaveCount(3)
})

test('an interrupted save preserves a backup and checks access before retrying', async ({ page }) => {
  await create(page)
  const project = '/api/v1/projects/' + new URL(page.url()).hash.slice(1)
  await page.route(project, (route) => route.fulfill({ status: 423, body: '{}' }), { times: 1 })
  await draw(page, 210)
  await expect(page.getByRole('status')).toContainText('Unsaved changes')
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(page.getByTestId('device')).toHaveCount(1)
  await button(page, 'Export').click()
  const download = page.waitForEvent('download')
  await button(page, 'Project backup').click()
  const backup = JSON.parse(
    await (await import('node:fs/promises')).readFile(await (await download).path(), 'utf8'),
  )
  expect(backup.floors[0].devices).toHaveLength(1)
  await button(page, 'Retry editing').click()
  await expect(page.locator('.save')).toHaveText('Saved')
  await page.reload()
  await expect(page.getByTestId('device')).toHaveCount(1)
})
