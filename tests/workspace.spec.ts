import { test, expect, type Page } from './signedIn.ts'
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const draw = (page: Page, x: number, y: number) =>
  page.getByTestId('sheet').click({ position: { x, y } })
test('a sample opens as a separate draft and shows unresolved evidence', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible()
  await expect(btn(page, 'New project')).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'artifacts/projects.png' })
  await expect(page.locator('input[type=file]')).toBeHidden()
  await page.getByText('Meridian Commons').first().click()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByTestId('device').first()).toBeVisible()
  await expect(page.getByTestId('sheet')).toHaveCSS('opacity', '1')
  await page.screenshot({ path: 'artifacts/editor.png' })
  await btn(page, 'Review issues').click()
  await expect(page.getByText('Code profile unverified')).toBeVisible()
  await page.keyboard.press('Escape')
  const stored = page.waitForResponse(
    (r) => r.url().endsWith('/preferences') && r.request().method() === 'PUT',
  )
  await btn(page, 'Advanced').click()
  expect((await stored).ok()).toBeTruthy()
  await page.reload()
  await expect(btn(page, 'Advanced')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('sheet')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('complementary')).toBeHidden()
  await page.screenshot({ path: 'artifacts/phone.png' })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
})
test('create, draw, undo, lock, autosave and reopen a draft with a user scale', async ({ page }) => {
  await page.goto('/')
  await btn(page, 'New project').click()
  await page.getByLabel('Project name').fill('Draft 45')
  await btn(page, 'Create project').click()
  await btn(page, 'Smoke detector').click()
  await draw(page, 200, 180)
  await expect(page.getByTestId('device')).toHaveCount(1)
  await btn(page, 'Undo').click()
  await expect(page.getByTestId('device')).toHaveCount(0)
  await btn(page, 'Redo').click()
  await page.getByTestId('device').click()
  await btn(page, 'Lock').click()
  await expect(btn(page, 'Delete')).toBeDisabled()
  await page.keyboard.press('Escape')
  await btn(page, 'Calibrate').click()
  await btn(page, 'Use another dimension').click()
  await draw(page, 100, 120)
  await draw(page, 300, 120)
  await page.getByLabel('Known distance (inches)').fill('240')
  await page.getByLabel('I confirmed this dimension').check()
  await btn(page, 'Set scale').click()
  await btn(page, 'Simple').click()
  await btn(page, 'Draw route').click()
  await draw(page, 100, 180)
  await draw(page, 400, 180)
  await btn(page, 'Finish').click()
  await expect(page.getByText('30.0 ft').first()).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(page.getByTestId('route')).toHaveCount(1)
  await btn(page, 'Export').click()
  const download = page.waitForEvent('download')
  await btn(page, 'Project backup').click()
  const backup = await download
  expect(backup.suggestedFilename()).toMatch(/\.fads$/)
  await btn(page, 'Export').click()
  const drawing = page.waitForEvent('download')
  await btn(page, 'Visible drawing (SVG)').click()
  const svg = await (await import('node:fs/promises')).readFile(await (await drawing).path(), 'utf8')
  expect(svg).toContain('UNVERIFIED DRAFT')
  await btn(page, 'Projects').click()
  await expect(btn(page, 'Open backup')).toBeEnabled()
  await page.locator('input[type=file]').setInputFiles(await backup.path())
  await expect(page.getByText('Draft 45 (copy)')).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(1)
})
test('ordinary edits remain available while an earlier autosave is pending', async ({ page }) => {
  await page.goto('/')
  await btn(page, 'New project').click()
  await page.getByLabel('Project name').fill('Autosave concurrency')
  await btn(page, 'Create project').click()

  let notifyStarted!: () => void
  const requestStarted = new Promise<void>((resolve) => { notifyStarted = resolve })
  let releaseSave!: () => void
  const holdSave = new Promise<void>((resolve) => { releaseSave = resolve })
  let holdNext = true
  await page.route('**/api/v1/projects/*', async (route) => {
    const request = route.request()
    const projectSave = request.method() === 'PUT' &&
      /^\/api\/v1\/projects\/[^/]+$/.test(new URL(request.url()).pathname)
    if (holdNext && projectSave) {
      holdNext = false
      notifyStarted()
      await holdSave
    }
    await route.continue()
  })

  await btn(page, 'Rename floor').click()
  await page.getByLabel('Floor name').fill('First name')
  await btn(page, 'Save name').click()
  await requestStarted
  try {
    await btn(page, 'Rename floor').click()
    await page.getByLabel('Floor name').fill('Second name')
    await btn(page, 'Save name').click()
    await expect(btn(page, 'Second name')).toBeVisible()
  } finally {
    releaseSave()
  }
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(btn(page, 'Second name')).toBeVisible()
})

test('print outputs only the current vector sheet with an unverified-draft marking', async ({
  page,
}) => {
  await page.goto('/')
  await btn(page, 'New project').click()
  await page.getByLabel('Project name').fill('Printable M2')
  await btn(page, 'Create project').click()
  await page.evaluate(() => {
    window.print = () => {
      document.documentElement.dataset.printInvoked = 'true'
    }
  })
  await btn(page, 'Export').click()
  await btn(page, 'Print drawing').click()
  await expect(page.locator('html')).toHaveAttribute('data-print-invoked', 'true')
  await expect(page.locator('.printFooter')).toContainText('UNVERIFIED DRAFT')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.locator('.printFooter')).toBeVisible()
  await expect(page.locator('.toolbar')).toBeHidden()
  await expect(page.locator('.inspector')).toBeHidden()
  await expect(page.locator('.zoom')).toBeHidden()
  await expect(page.getByRole('dialog')).toBeHidden()
})
test('an offline shell explicitly marks storage unavailable', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Local service unavailable/)).toBeVisible()
})

test('the existing-system sample reopens from Recent projects with edits isolated to its copy', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Sample Oakwood Clinic/ }).click()
  await expect(page.getByTestId('device').first()).toBeVisible()
  const original = page.url()
  const before = await page.getByTestId('device').count()
  expect(before).toBeGreaterThan(0)
  await btn(page, 'Heat detector').click()
  await draw(page, 150, 160)
  await expect(page.getByTestId('device')).toHaveCount(before + 1)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await btn(page, 'Projects').click()
  await page.getByPlaceholder('Search projects').fill('Oakwood')
  const recent = page.getByRole('button', { name: /^Oakwood Clinic Existing system/ })
  await recent.click()
  await expect(page).toHaveURL(original)
  await expect(page.getByTestId('device')).toHaveCount(before + 1)
  await btn(page, 'Projects').click()
  await page.getByRole('button', { name: /Sample Oakwood Clinic/ }).click()
  await expect(page.getByTestId('device')).toHaveCount(before)
  await expect(page).not.toHaveURL(original)
})

test('the Juniper Office battery sample persists and each opened copy stays isolated', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Sample Juniper Office/ }).click()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(21)
  await expect(page.getByTestId('route')).toHaveCount(5)
  const original = page.url()

  await btn(page, 'Calculations').click()
  const inputs = [
    ['Base standby (mA)', '200'],
    ['Base alarm (mA)', '600'],
    ['Standby (hours)', '24'],
    ['Alarm (minutes)', '10'],
    ['Adjustment factor', '1.2'],
    ['Selected battery (Ah)', '7'],
    ['Charger maximum (Ah)', '8'],
    [
      'Basis for durations, adjustment and ratings · document, revision and page',
      'Synthetic battery arithmetic fixture; not equipment documentation.',
    ],
  ] as const
  for (const [label, value] of inputs) {
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(value)
  }
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('0.532 Ah')
  await page.keyboard.press('Escape')

  await page.reload()
  await btn(page, 'Calculations').click()
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('7')
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toBeEnabled()
  await page.getByLabel('Selected battery (Ah)', { exact: true }).fill('9')
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('2.532 Ah')
  await btn(page, 'Apply changes').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  await page.reload()
  await btn(page, 'Calculations').click()
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('9')
  await expect(page.locator('.calcReadout')).toContainText('2.532 Ah')
  await page.keyboard.press('Escape')

  await btn(page, 'Projects').click()
  await expect(page.getByRole('button', { name: /Sample Meridian Commons/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Sample Oakwood Clinic/ })).toBeVisible()
  await page.getByRole('button', { name: /Sample Juniper Office/ }).click()
  await expect(page).not.toHaveURL(original)
  await expect(page.getByTestId('device')).toHaveCount(21)
  await expect(page.getByTestId('route')).toHaveCount(5)
  await btn(page, 'Calculations').click()
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('7')
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('0.532 Ah')
})
