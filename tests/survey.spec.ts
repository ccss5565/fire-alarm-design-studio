import { test, expect, confirmFactor, type Page } from './signedIn.ts'
import { verifySurveyIntegrity } from '../shared/survey.ts'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function waitForSave(page: Page) {
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  return saving
}

async function calibratedProject(page: Page, work?: string) {
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Survey example')
  if (work) await page.getByLabel('Installation').selectOption(work)
  await button(page, 'Create project').click()
  await button(page, 'Calibrate').click()
  await button(page, 'Use another dimension').click()
  await page.getByTestId('sheet').click({ position: { x: 100, y: 120 } })
  await page.getByTestId('sheet').click({ position: { x: 300, y: 120 } })
  await page.getByLabel('Known distance (inches)').fill('1200')
  await page.getByLabel('I confirmed this dimension').check()
  const saving = waitForSave(page)
  await button(page, 'Set scale').click()
  const saved = await saving
  if (!saved.ok()) throw Error(`calibration save failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
}

async function storedProject(page: Page) {
  const id = page.url().split('#')[1]
  return (await page.request.get(`/api/v1/projects/${id}`)).json()
}

test('Survey mode captures existing devices and a pathway that persist across reload', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  // First device: full capture, verified on-site.
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Device kind').selectOption('HS')
  await page.getByLabel('Model').fill('Old Horn Strobe')
  await page.getByLabel('Address').fill('D-101')
  await page.getByLabel('Circuit ID').fill('NAC-1')
  await page.getByLabel('Verified on-site').check()
  let saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('first capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  // Fast re-entry: form values are retained for the next tap.
  await page.getByTestId('sheet').click({ position: { x: 300, y: 180 } })
  await expect(page.getByLabel('Model')).toHaveValue('Old Horn Strobe')
  saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('second capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(2)
  // Pathway.
  await button(page, 'Survey pathway').click()
  await page.getByTestId('sheet').click({ position: { x: 150, y: 400 } })
  await page.getByTestId('sheet').click({ position: { x: 450, y: 400 } })
  await button(page, 'Finish').click()
  await page.getByLabel('Pathway label').fill('Corridor conduit')
  saving = waitForSave(page)
  await button(page, 'Save pathway').click()
  if (!(await saving).ok()) throw Error('pathway save failed')
  await expect(page.getByTestId('survey-pathway')).toHaveCount(1)
  // Evidence is sealed, persisted and never enters the design arrays.
  const stored = await storedProject(page)
  expect(stored.project.survey.devices).toHaveLength(2)
  expect(stored.project.survey.pathways).toHaveLength(1)
  expect(stored.project.floors[0].devices).toHaveLength(0)
  expect(stored.project.floors[0].routes).toHaveLength(0)
  expect(await verifySurveyIntegrity(stored.project.survey)).toEqual([])
  await page.reload()
  await expect(page.getByTestId('survey-device')).toHaveCount(2)
  await expect(page.getByTestId('survey-pathway')).toHaveCount(1)
})

test('marking relocated and demolished supersedes records and the legend shows all statuses', async ({ page }) => {
  test.setTimeout(90000)
  // Remodel marking is offered for Existing system projects even in Simple mode.
  await calibratedProject(page, 'Existing system')
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Device kind').selectOption('HS')
  await page.getByLabel('Model').fill('Old Horn Strobe')
  let saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('first capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await page.getByTestId('sheet').click({ position: { x: 320, y: 180 } })
  saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('second capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()

  const list = page.getByRole('list', { name: 'Surveyed devices' })
  const items = list.getByRole('listitem')
  // Statuses render as <em>; button labels contain status words, so assert on em only.
  const statuses = list.locator('em')
  saving = waitForSave(page)
  await items.first().getByRole('button', { name: 'Mark relocated' }).click()
  if (!(await saving).ok()) throw Error('relocate save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(statuses).toHaveCount(2)
  await expect(statuses.filter({ hasText: 'relocated' })).toHaveCount(1)
  // Superseded records drop out of the list, so re-resolve the surviving existing row.
  const remaining = items.filter({ has: page.locator('em', { hasText: 'existing' }) })
  saving = waitForSave(page)
  await remaining.getByRole('button', { name: 'Mark demolished' }).click()
  if (!(await saving).ok()) throw Error('demolish save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(statuses.filter({ hasText: 'demolished' })).toHaveCount(1)

  const stored = await storedProject(page)
  // Two original captures plus two superseding records; nothing is erased.
  expect(stored.project.survey.devices).toHaveLength(4)
  const { currentSurvey } = await import('../shared/survey.ts')
  const current = currentSurvey(stored.project.survey)
  expect(current.devices.map((item) => item.content.status).sort()).toEqual(['demolished', 'relocated'])
  expect(await verifySurveyIntegrity(stored.project.survey)).toEqual([])

  // The sheet carries the consistent marking legend (canvas and print share this SVG).
  const legend = page.getByTestId('survey-legend')
  await expect(legend).toBeVisible()
  await expect(legend.getByText('Existing')).toBeVisible()
  await expect(legend.getByText('New')).toBeVisible()
  await expect(legend.getByText('Relocated')).toBeVisible()
  await expect(legend.getByText('Demolished')).toBeVisible()
})

test('Simple mode hides remodel marking for New construction and Advanced reveals it', async ({ page }) => {
  test.setTimeout(90000)
  // Mode preference is server-side per user and leaks across spec files (workers: 1);
  // pin Simple explicitly instead of assuming the default.
  await button(page, 'Simple').click()
  await expect(button(page, 'Simple')).toHaveAttribute('aria-pressed', 'true')
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  // New construction + Simple: remodel marking actions stay hidden (owner directive,
  // December 17, 2026: relocated/demolished are remodel & addition concepts).
  await expect(button(page, 'Mark relocated')).toHaveCount(0)
  await expect(button(page, 'Mark demolished')).toHaveCount(0)
  // Advanced mode reveals the same actions for the same project.
  await button(page, 'Advanced').click()
  await expect(button(page, 'Mark relocated')).toBeVisible()
  await expect(button(page, 'Mark demolished')).toBeVisible()
  await button(page, 'Simple').click()
  await expect(button(page, 'Mark relocated')).toHaveCount(0)
  await expect(button(page, 'Mark demolished')).toHaveCount(0)
})

test('Simple mode keeps remodel marking for Existing system projects', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page, 'Existing system')
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  await expect(button(page, 'Mark relocated')).toBeVisible()
  await expect(button(page, 'Mark demolished')).toBeVisible()
})

test('survey mode requires a calibrated floor', async ({ page }) => {
  test.setTimeout(60000)
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Uncalibrated survey')
  await button(page, 'Create project').click()
  await expect(button(page, 'Survey')).toBeDisabled()
})

test('cancel and Escape discard a staged capture without writing', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  const puts: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().includes('/api/v1/projects/')) puts.push(request.url())
  })
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await expect(page.getByLabel('Model')).toBeVisible()
  await button(page, 'Cancel').click()
  await expect(page.getByTestId('survey-device')).toHaveCount(0)
  await page.getByTestId('sheet').click({ position: { x: 260, y: 180 } })
  await expect(page.getByLabel('Model')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  expect(puts).toHaveLength(0)
  await expect(page.getByTestId('survey-device')).toHaveCount(0)
  const stored = await storedProject(page)
  expect(stored.project.survey ?? null).toBeNull()
})

test('a failed capture save keeps the staged form so it can be retried', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  await page.route('**/api/v1/projects/*', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue())
  await button(page, 'Save capture').click()
  await expect(page.locator('.surveyPanel p[role="alert"]')).toBeVisible()
  await expect(page.getByLabel('Model')).toHaveValue('Old Horn Strobe')
  await page.unroute('**/api/v1/projects/*')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('retry save failed')
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
})

test('a read-only user sees survey evidence without controls and a direct replay is rejected', async ({ page }) => {
  test.setTimeout(120000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  const id = page.url().split('#')[1]
  const stored = await storedProject(page)

  const username = 'viewer-' + Math.random().toString(36).slice(2, 10)
  const password = 'Viewer-pass-' + Math.random().toString(36).slice(2, 10)
  const created = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/accounts', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: { username, password, role: 'User', create: false, edit: false },
  })
  expect(created.status()).toBe(201)
  const accounts = await (await page.request.get(process.env.STUDIO_TEST_URL + '/api/v1/accounts')).json()
  const account = accounts.find((entry: any) => entry.username === username)
  const access = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/access', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({ id: account.id, disabled: false, role: 'User', create: false, edit: false, projects: [id] }),
  })
  expect(access.status()).toBe(200)
  await button(page, 'My account').click()
  await button(page, 'Sign out').click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Sign in').click()
  await confirmFactor(page, true)
  await page.goto('/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  await expect(button(page, 'Survey')).toBeDisabled()

  // Replay a real survey save directly against the API as the read-only user.
  const { buildSurveyAcceptance } = await import('../shared/surveyAcceptance.ts')
  const { randomUUID } = await import('node:crypto')
  const record = {
    recordId: randomUUID(),
    floorId: stored.project.floors[0].id,
    at: { x: '300', y: '180' },
    kind: 'HS' as const,
    confidence: 'inferred' as const,
    status: 'existing' as const,
    capturedAt: new Date().toISOString(),
    capturedBy: username,
    baseRevision: stored.revision,
    supersedes: null,
  }
  const built = await buildSurveyAcceptance(stored.project, stored.revision, { devices: [record] })
  const replay = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/projects/' + id, {
    method: 'PUT',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({ project: built.project, revision: stored.revision, survey: built.intent }),
  })
  expect(replay.status()).toBe(403)
})

test('exported backup carries sealed survey evidence that verifies independently', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  await button(page, 'Export').click()
  const download = page.waitForEvent('download')
  await button(page, 'Project backup').click()
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.survey.devices).toHaveLength(1)
  expect(await verifySurveyIntegrity(data.survey)).toEqual([])
})
