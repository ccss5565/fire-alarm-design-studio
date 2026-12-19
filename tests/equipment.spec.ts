import { test, expect, confirmFactor, type Page } from './signedIn.ts'
import { equipmentCatalog } from './fixtures/equipment.mjs'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { verifyEngineeringIntegrity } from '../shared/engineering.ts'
import { applyEquipmentCandidate, candidateDigest } from '../shared/equipment.ts'
import { openWorkflowHarness } from './workflowHarness.ts'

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

test('Simple mode completes panel and device equipment selection through the Equipment dialog', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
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
  await applyAndWait(page)
  const id = projectId(page)
  const stored = await (await page.request.get(`/api/v1/projects/${id}`)).json()
  expect(stored.project.engineering.selections).toHaveLength(6)
  expect(stored.project.worksheet.standby).toBe(120)
  await page.reload()
  await openEquipment(page)
  await page.getByText(/Saved equipment evidence \(6\)/).click()
  await expect(page.getByText('Panel worksheet · Synthetic TEST-P1 rev 1', { exact: true })).toBeVisible()
})

// ---------- Task 7 edge cases ----------

function projectId(page: Page) {
  const url = new URL(page.url())
  const id = url.pathname === '/__workflow-test' ? url.searchParams.get('id') : url.hash.slice(1)
  if (!id) throw Error(`No project ID in ${page.url()}`)
  return id
}

async function returnToEditor(page: Page) {
  await page.goto('/#' + projectId(page))
  // Transfer the harness lease through the same reload path used by the editor.
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
}

async function openEquipment(page: Page) {
  const url = new URL(page.url())
  if (url.pathname !== '/__workflow-test' || url.searchParams.get('mode') !== 'equipment') {
    await openWorkflowHarness(page, 'equipment', projectId(page))
  } else if (!await page.getByLabel('Equipment selection').isVisible()) {
    await button(page, 'Equipment').click()
  }
  await expect(page.getByLabel('Equipment selection')).toBeVisible()
}

async function stagePanel(page: Page, panel = 'test-panel-1') {
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic')
  await page.getByLabel('Panel model').selectOption(panel)
}

async function stageModels(page: Page, hs = 'test-hs-a', slc = 'test-slc-1') {
  await page.getByLabel('Horn-strobe model').selectOption(hs)
  await page.getByLabel('SLC device model').selectOption(slc)
}

async function applyAndWait(page: Page) {
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply equipment').click()
  const saved = await saving
  if (!saved.ok()) throw Error(`Apply failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await returnToEditor(page)
}

async function storedProject(page: Page) {
  const id = projectId(page)
  const response = await page.request.get(`/api/v1/projects/${id}`)
  if (!response.ok()) throw Error(`GET failed: ${response.status()}`)
  return { id, ...(await response.json()) }
}

function countPuts(page: Page) {
  let puts = 0
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().includes('/api/v1/projects/')) puts++
  })
  return () => puts
}

test('deselected horn-strobe keeps explicit manual zeros and preview matches approved arithmetic', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  // The engine treats a missing load as unknown, never zero; give HS-01 explicit zeros first.
  await button(page, 'Calculations').click()
  await page.getByRole('button', { name: /Devices ·/ }).click()
  const row = page.locator('.calcItem', { hasText: 'HS-01' })
  for (const label of [
    'Device standby (mA)', 'Device alarm (mA)', 'Auxiliary (mA)', 'Other output (mA)',
    'NAC (mA)', 'SLC (mA)', 'SLC addresses',
  ]) {
    await row.getByLabel(label, { exact: true }).fill('0')
  }
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply changes').click()
  const saved = await saving
  if (!saved.ok()) throw Error(`device save failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await page.locator('label', { hasText: /^HS-01 ·/ }).getByRole('checkbox').uncheck()
  await expect(page.getByText(/Required.*4\.77576/).first()).toBeVisible()
  await expect(page.getByText(/Remaining.*2\.22424/).first()).toBeVisible()
  await applyAndWait(page)
  const stored = await storedProject(page)
  expect(stored.project.engineering.selections).toHaveLength(5)
  const hs01 = stored.project.floors[0].devices.find((device: any) => device.label === 'HS-01')
  expect(hs01.load).toEqual(
    { standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0 },
  )
})

test('prohibited compatibility blocks Apply without any save', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  const before = await storedProject(page)
  const puts = countPuts(page)
  await openEquipment(page)
  await stagePanel(page)
  await page.getByLabel('Horn-strobe model').selectOption('test-hs-b')
  await expect(page.getByText(/prohibited/).first()).toBeVisible()
  await expect(button(page, 'Apply equipment')).toBeDisabled()
  await page.waitForTimeout(500)
  expect(puts()).toBe(0)
  const after = await storedProject(page)
  expect(after.revision).toBe(before.revision)
})

test('partial model facts apply only documented fields and leave the rest unavailable', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page, 'test-hs-p')
  // Undocumented loads stay unavailable rather than becoming zero.
  await expect(page.getByText(/Unavailable/).first()).toBeVisible()
  await applyAndWait(page)
  const stored = await storedProject(page)
  expect(stored.project.engineering.selections).toHaveLength(6)
  const hs = stored.project.floors[0].devices.find((device: any) => device.label === 'HS-01')
  expect(hs.load.standby).toBe(9)
  expect(hs.load).not.toHaveProperty('alarm')
  expect(hs.load).not.toHaveProperty('nacMa')
})

test('Escape and Cancel discard a staged candidate without saving', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  const before = await storedProject(page)
  const puts = countPuts(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await expect(page.getByText(/Required.*5\.13876/).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await openEquipment(page)
  await expect(button(page, 'Cancel')).toBeVisible()
  await button(page, 'Cancel').click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  expect(puts()).toBe(0)
  const after = await storedProject(page)
  expect(after.revision).toBe(before.revision)
})

test('read-only user sees saved equipment evidence, cannot apply, and a replayed save is rejected', async ({ page }) => {
  test.setTimeout(120000)
  const pkg = await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await applyAndWait(page)
  const { id } = await storedProject(page)
  const username = 'Viewer' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const created = await page.request.post(process.env.STUDIO_TEST_URL + '/api/v1/accounts', {
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: { username, password, role: 'User', create: false, edit: false },
  })
  expect(created.status()).toBe(201)
  const accounts = await (await page.request.get(process.env.STUDIO_TEST_URL + '/api/v1/accounts')).json()
  const account = accounts.find((entry: any) => entry.username === username)
  const access = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/access', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({
      id: account.id, disabled: false, role: 'User', create: false, edit: false, projects: [id],
    }),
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
  await openEquipment(page)
  await expect(page.getByText(/Saved equipment evidence \(6\)/)).toBeVisible()
  await expect(button(page, 'Apply equipment')).toBeDisabled()
  // Replay a real equipment save directly against the API as the read-only user.
  const stored = await storedProject(page)
  const pin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
  const six = {
    waveform: 'filtered-dc', candela: '15', tone: 'continuous',
    mode: 'audible-visual', sync: 'off', voltage: '24',
  }
  const devices = stored.project.floors[0].devices
  const candidate = {
    baseRevision: stored.revision,
    panel: { package: pin, modelId: 'test-panel-1', modelRevision: 1 },
    groups: [{
      id: 'group-hs', package: pin, modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
      settings: { ...six }, modules: [], endOfLineConditions: [],
      deviceIds: devices.filter((device: any) => device.kind === 'HS').map((device: any) => device.id),
    }],
  }
  const applied = await applyEquipmentCandidate({
    project: stored.project, candidate, packages: [pkg], actor: username,
  })
  const replay = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/projects/' + id, {
    method: 'PUT',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({
      project: applied.project,
      revision: stored.revision,
      equipment: {
        baseRevision: stored.revision,
        candidateDigest: await candidateDigest(candidate),
        candidate,
      },
    }),
  })
  expect(replay.status()).toBe(403)
})

test('a failed Apply keeps the staged candidate so it can be retried', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await expect(page.getByText(/Required.*5\.13876/).first()).toBeVisible()
  await page.route('**/api/v1/projects/*', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue())
  await button(page, 'Apply equipment').click()
  await expect(page.locator('p[role="alert"]').first()).toBeVisible()
  await expect(button(page, 'Apply equipment')).toBeEnabled()
  await page.unroute('**/api/v1/projects/*')
  await applyAndWait(page)
  const stored = await storedProject(page)
  expect(stored.project.engineering.selections).toHaveLength(6)
})

test('changing the panel after saved evidence flags dependent evidence without writing', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await applyAndWait(page)
  const before = await storedProject(page)
  const puts = countPuts(page)
  await openEquipment(page)
  await stagePanel(page, 'test-panel-2')
  await expect(
    page.getByText('Panel changed — dependent group evidence requires review', { exact: true }),
  ).toBeVisible()
  await page.waitForTimeout(500)
  expect(puts()).toBe(0)
  const after = await storedProject(page)
  expect(after.revision).toBe(before.revision)
  expect(after.project.worksheet.standby).toBe(120)
  const hs = after.project.floors[0].devices.find((device: any) => device.label === 'HS-01')
  expect(hs.load.standby).toBe(10)
})

test('devices placed after saved evidence stay out of the group until explicitly added', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await applyAndWait(page)
  await button(page, 'Horn / strobe').click()
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await page.getByTestId('sheet').click({ position: { x: 220, y: 320 } })
  const placed = await saving
  if (!placed.ok()) throw Error(`placement save failed: ${placed.status()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await openEquipment(page)
  await stagePanel(page)
  await page.getByLabel('Horn-strobe model').selectOption('test-hs-a')
  await expect(page.getByText('3 selected', { exact: true })).toBeVisible()
  const unassigned = page.getByLabel('NAC unassigned devices')
  await expect(unassigned.getByText('New unassigned devices')).toBeVisible()
  await expect(unassigned.getByText(/HS-04/)).toBeVisible()
  await unassigned.getByRole('button', { name: 'Add to group' }).click()
  await expect(page.getByText('4 selected', { exact: true })).toBeVisible()
})

test('applying with unassigned new devices warns and honors the choice', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await applyAndWait(page)
  await button(page, 'Horn / strobe').click()
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await page.getByTestId('sheet').click({ position: { x: 220, y: 320 } })
  if (!(await saving).ok()) throw Error('placement save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await openEquipment(page)
  await stagePanel(page)
  await page.getByLabel('Horn-strobe model').selectOption('test-hs-a')
  await expect(page.getByText('3 selected', { exact: true })).toBeVisible()
  const unassigned = page.getByLabel('NAC unassigned devices')
  await expect(unassigned).toHaveClass(/alert/)
  let message = ''
  let allow = false
  page.on('dialog', (dialog) => {
    message = dialog.message()
    void (allow ? dialog.accept() : dialog.dismiss())
  })
  const puts = countPuts(page)
  await button(page, 'Apply equipment').click()
  await expect(page.getByText(/New unassigned devices/)).toBeVisible()
  expect(message).toContain('HS-04')
  await page.waitForTimeout(400)
  expect(puts()).toBe(0)
  allow = true
  await applyAndWait(page)
  expect(message).toContain('HS-04')
  const stored = await storedProject(page)
  const selections = stored.project.engineering.selections
  // The re-Apply supersedes the panel worksheet and 3 horn-strobe selections; HS-04 stays out.
  expect(selections).toHaveLength(6)
  const hs04 = stored.project.floors[0].devices.find((device: any) => device.label === 'HS-04')
  expect(selections.filter((envelope: any) => envelope.content.target.id === hs04.id)).toEqual([])
  expect(hs04.load ?? {}).toEqual({})
})

test('exported backup carries sealed equipment evidence that verifies independently', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await openEquipment(page)
  await stagePanel(page)
  await stageModels(page)
  await applyAndWait(page)
  await button(page, 'Export').click()
  const download = page.waitForEvent('download')
  await button(page, 'Project backup').click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.engineering.selections).toHaveLength(6)
  expect(await verifyEngineeringIntegrity(data.engineering)).toEqual([])
})
