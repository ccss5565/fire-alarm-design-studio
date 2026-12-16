import { test, expect, type Page } from './signedIn.ts'
import { equipmentCatalog } from './fixtures/equipment.mjs'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function seedCatalog(page: Page) {
  const pkg = await equipmentCatalog()
  const response = await page.request.fetch(
    process.env.STUDIO_TEST_URL + '/api/v1/catalog/packages/import',
    {
      method: 'POST',
      headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
      data: JSON.stringify(pkg),
    },
  )
  if (!response.ok()) throw Error(`catalog import failed: ${response.status()} ${await response.text()}`)
  return pkg
}

async function fixtureProject(page: Page) {
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Equipment review')
  await button(page, 'Create project').click()
  // The placement tool stays active after each placement; re-clicking it toggles it off.
  await button(page, 'Horn / strobe').click()
  for (const index of [0, 1, 2]) {
    await page.getByTestId('sheet').click({ position: { x: 220 + index * 80, y: 180 } })
  }
  await button(page, 'Smoke detector').click()
  for (const index of [0, 1]) {
    await page.getByTestId('sheet').click({ position: { x: 520 + index * 80, y: 300 } })
  }
  await button(page, 'Calculations').click()
  await button(page, 'Battery & supply').click()
  // Actual Calculations.tsx labels (deviation from the plan's guessed texts).
  await page.getByLabel('Standby (hours)').fill('24')
  await page.getByLabel('Alarm (minutes)').fill('30')
  await page.getByLabel('Adjustment factor').fill('1.2')
  await page.getByLabel('Selected battery (Ah)').fill('7')
  await page.getByLabel('Base auxiliary (mA)').fill('50')
  await page.getByLabel('Other base load (mA)').fill('0')
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply changes').click()
  const saved = await saving
  if (!saved.ok()) throw Error(`worksheet save failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
}

test('Simple mode completes panel and device equipment selection through Review → Equipment', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await button(page, 'Review issues').click()
  await page.getByRole('tab', { name: 'Equipment', exact: true }).click()
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic')
  await page.getByLabel('Panel model').selectOption('test-panel-1')
  await expect(page.getByText(/120 mA/).first()).toBeVisible()
  await page.getByLabel('Horn-strobe model').selectOption('test-hs-a')
  await page.getByLabel('SLC device model').selectOption('test-slc-1')
  await expect(page.getByText(/3 selected/).first()).toBeVisible()
  await expect(page.getByText(/2 selected/).first()).toBeVisible()
  // Unsaved preview uses the independently derived fixture values.
  await expect(page.getByText(/Required.*5\.13876/).first()).toBeVisible()
  await expect(page.getByText(/Remaining.*1\.86124/).first()).toBeVisible()
  await expect(page.getByText(/Supply.*1,536|Supply.*1536/).first()).toBeVisible()
  const saves = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply equipment').click()
  const saved = await saves
  if (!saved.ok()) throw Error(`Apply failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  const id = page.url().split('#')[1]
  const stored = await (await page.request.get(`/api/v1/projects/${id}`)).json()
  expect(stored.project.engineering.selections).toHaveLength(6)
  expect(stored.project.worksheet.standby).toBe(120)
  await page.reload()
  await button(page, 'Review issues').click()
  await page.getByRole('tab', { name: 'Equipment', exact: true }).click()
  await expect(page.getByText(/TEST-P1/).first()).toBeVisible()
})
