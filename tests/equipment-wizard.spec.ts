import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { confirmFactor, expect, test, type Page } from './signedIn.ts'
import { makeProject, uid, type Project } from '../shared/design.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  realCatalogContent,
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticHs30,
  syntheticM7Source,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const wizard = (page: Page) => page.getByTestId('equipment-wizard')
const origin = () => process.env.STUDIO_TEST_URL!
const mainEnvironment = {
  url: process.env.STUDIO_TEST_URL!,
  code: process.env.STUDIO_TEST_CODE!,
  password: process.env.STUDIO_TEST_PASSWORD!,
}
let service: Awaited<ReturnType<typeof start>> | undefined
let catalogReady = false

test.beforeAll(async () => {
  process.env.STUDIO_TEST_CODE = randomUUID()
  process.env.STUDIO_TEST_PASSWORD = randomUUID()
  service = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, 'equipment-wizard.sqlite'),
    Date.now,
    process.env.STUDIO_TEST_CODE,
  )
  process.env.STUDIO_TEST_URL = service.url
})

test.afterAll(async () => {
  await service?.close()
  process.env.STUDIO_TEST_URL = mainEnvironment.url
  process.env.STUDIO_TEST_CODE = mainEnvironment.code
  process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
})

async function request(page: Page, path: string, method = 'GET', body?: unknown, editor?: string, revision?: number) {
  return page.request.fetch(origin() + path, {
    method,
    headers: {
      origin: origin(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(editor ? { 'x-studio-editor': editor } : {}),
      ...(revision === undefined ? {} : { 'x-studio-revision': String(revision) }),
    },
    ...(body === undefined ? {} : { data: JSON.stringify(body) }),
  })
}

async function seedCatalogs(page: Page) {
  if (catalogReady) return
  const source = {
    ...structuredClone(syntheticM7Source),
    originalSha256: 'a'.repeat(64), mediaType: 'application/pdf', byteCount: 100,
  }
  const sourceDigest = await contentDigest(source)
  const updateModel = async (input: any) => {
    const updated = structuredClone(input)
    for (const fact of updated.facts) {
      if (fact.source?.documentId === source.id) fact.source.digest = sourceDigest
    }
    for (const configuration of updated.configurations ?? []) {
      for (const item of configuration.evidence) {
        if (item.source?.documentId === source.id) item.source.digest = sourceDigest
      }
      const { digest: _oldDigest, ...unsignedConfiguration } = configuration
      configuration.digest = await contentDigest(unsignedConfiguration)
    }
    return updated
  }
  const panel = await updateModel(syntheticPanel)
  for (const fact of panel.facts) fact.verifier = 'Synthetic Reviewer B'
  const unsignedSynthetic = {
    ...structuredClone(syntheticCatalogPackage),
    sources: [source],
    models: [panel, await updateModel(syntheticHs15), await updateModel(syntheticHs30)],
    compatibility: structuredClone(syntheticCatalogPackage.compatibility),
  }
  const { digest: _oldSyntheticDigest, ...syntheticContent } = unsignedSynthetic
  const synthetic = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsignedSynthetic,
    digest: await contentDigest(syntheticContent),
  })
  expect(synthetic.status(), await synthetic.text()).toBe(200)
  const unsigned = {
    kind: 'catalog',
    id: 'm7.real.inspection',
    revision: 1,
    ...realCatalogContent(),
    createdAt: '2026-12-19T00:00:00.000Z',
    createdBy: 'M7 browser inspection fixture',
    reason: 'Inspection-only real model evidence; no real compatibility or production enablement',
    rollbackOf: null,
  }
  const real = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsigned,
    digest: await contentDigest(unsigned),
  })
  expect(real.status()).toBe(200)
  catalogReady = true
}

type Fixture = {
  project: Project
  ids: {
    floor: string
    otherFloor: string
    nac: string
    otherNac: string
    wrongFloorNac: string
    slc: string
    hs1: string
    hs2: string
    mixed: string
    wrongFloor: string
    wrongKind: string
  }
}

async function createProject(page: Page): Promise<Fixture> {
  await seedCatalogs(page)
  const project = makeProject(`SYNTHETIC M7 wizard ${randomUUID().slice(0, 8)}`)
  const floor = project.floors[0]
  const otherFloor = structuredClone(floor)
  otherFloor.id = uid()
  otherFloor.name = 'Other floor'
  const ids = {
    floor: floor.id,
    otherFloor: otherFloor.id,
    nac: uid(),
    otherNac: uid(),
    wrongFloorNac: uid(),
    slc: uid(),
    hs1: uid(),
    hs2: uid(),
    mixed: uid(),
    wrongFloor: uid(),
    wrongKind: uid(),
  }
  const circuit = (source: string) => ({
    source,
    wire: 'SYNTHETIC pair',
    ampacity: 3000,
    limit: 3000,
    extra: 0,
    ohms: 8,
    volts: 24,
    minimum: 16,
    radial: true,
  })
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 100, confirmed: true }
  floor.routes = [
    { id: ids.nac, label: 'SYNTHETIC N1', kind: 'NAC', locked: false, points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], circuit: circuit('SYNTHETIC N1 inputs · Rev 1') },
    { id: ids.otherNac, label: 'SYNTHETIC N2', kind: 'NAC', locked: false, points: [{ x: 0, y: 120 }, { x: 100, y: 120 }], circuit: circuit('SYNTHETIC N2 inputs · Rev 1') },
    { id: ids.slc, label: 'SYNTHETIC wrong-kind SLC', kind: 'SLC', locked: false, points: [{ x: 0, y: 240 }, { x: 100, y: 240 }], circuit: circuit('SYNTHETIC SLC inputs · Rev 1') },
  ]
  const device = (id: string, label: string, kind: 'HS' | 'V' | 'S', index: number, routeId?: string) => ({
    id,
    label,
    kind,
    at: { x: 180 + index * 90, y: 160 },
    angle: 30 + index,
    locked: index === 0,
    affected: index === 0 ? 'Retain this unrelated design property' : undefined,
    load: routeId ? {
      standby: 1 + index,
      alarm: 2 + index,
      aux: 0,
      other: 0,
      nacMa: 30,
      slcMa: 0,
      addresses: 0,
      nac: routeId,
      source: `Existing ${label} load · Rev 1`,
    } : undefined,
  })
  floor.devices = [
    device(ids.hs1, 'HS-01', 'HS', 0, ids.nac),
    device(ids.hs2, 'HS-02', 'HS', 1, ids.nac),
    device(ids.mixed, 'HS-OTHER-NAC', 'HS', 2, ids.otherNac),
    {
      ...device(ids.wrongKind, 'S-WRONG-FAMILY', 'S', 3),
      load: { standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0, source: 'SYNTHETIC known non-NAC zero loads' },
    },
  ]
  otherFloor.routes = [
    { id: ids.wrongFloorNac, label: 'SYNTHETIC wrong-floor NAC', kind: 'NAC', locked: false, points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], circuit: circuit('SYNTHETIC wrong-floor inputs · Rev 1') },
  ]
  otherFloor.devices = [device(ids.wrongFloor, 'HS-WRONG-FLOOR', 'HS', 4, ids.wrongFloorNac)]
  project.floors.push(otherFloor)
  project.worksheet = {
    standby: 60,
    alarm: 100,
    aux: 0,
    other: 50,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 20,
    charger: 25,
    supplyLimit: 10000,
    auxLimit: 100,
    source: 'SYNTHETIC existing worksheet · Rev 1',
  }
  project.engineering = { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }
  const initial = structuredClone(project)
  delete initial.engineering
  const editor = randomUUID()
  let response = await request(page, `/api/v1/projects/${project.id}`, 'PUT', { revision: 0, project: initial }, editor)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}/lease`, 'POST', undefined, editor, 1)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}`, 'PUT', { revision: 1, project }, editor)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}/lease`, 'DELETE', undefined, editor)
  expect(response.status()).toBe(200)
  return { project, ids }
}

async function openProject(page: Page, id: string, readOnly = false) {
  await page.goto('/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  if (readOnly) await expect(page.getByText(/Read-only · Rev/)).toBeVisible()
  else await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

async function savedProject(page: Page, id: string) {
  const response = await request(page, `/api/v1/projects/${id}`)
  expect(response.status()).toBe(200)
  return response.json()
}

function trackWrites(page: Page) {
  const writes: string[] = []
  page.on('request', (req) => {
    const path = new URL(req.url()).pathname
    if (req.method() === 'PUT' && /\/api\/v1\/projects\/[^/]+(?:\/draft)?$/.test(path)) writes.push(path)
  })
  return writes
}

async function openExisting(page: Page, entry: 'Equipment' | 'Place devices' = 'Equipment') {
  await button(page, entry).click()
  await expect(wizard(page)).toBeVisible()
  await expect(wizard(page)).toContainText('1. Scope / route')
  const existing = wizard(page).getByRole('button', { name: 'Existing devices', exact: true })
  if (await existing.getAttribute('aria-pressed') !== 'true') await existing.click()
  await expect(existing).toHaveAttribute('aria-pressed', 'true')
}

async function chooseValidScope(page: Page, fixture: Fixture) {
  await page.getByLabel('Target HS-01', { exact: true }).check()
  await page.getByLabel('Target HS-02', { exact: true }).check()
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
}

async function selectModel(page: Page, label: 'Panel model' | 'Appliance model', text: RegExp) {
  const select = page.getByLabel(label, { exact: true })
  const option = select.locator('option').filter({ hasText: text })
  await expect(option).toHaveCount(1)
  await select.selectOption((await option.getAttribute('value'))!)
}

async function chooseSynthetic(page: Page, model: 'syn-hs-15' | 'syn-hs-30' = 'syn-hs-15') {
  await selectModel(page, 'Panel model', /SYNTHETIC PANEL A/)
  await selectModel(page, 'Appliance model', new RegExp(model === 'syn-hs-15' ? 'SYNTHETIC HS 15' : 'SYNTHETIC HS 30'))
  await button(page, 'Continue to configuration').click()
  const candela = model === 'syn-hs-15' ? '15' : '30'
  await page.getByRole('button', { name: new RegExp(`Use SYNTHETIC HS ${candela} cd`) }).click()
  await button(page, 'Review equipment').click()
  await expect(page.getByTestId('wizard-review')).toBeVisible()
}

test('both entries share one wizard and every invalid existing scope blocks without project or draft PUTs', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackWrites(page)

  for (const entry of ['Equipment', 'Place devices'] as const) {
    await openExisting(page, entry)
    await expect(page.locator('.inspector')).toHaveCount(0)
    await button(page, 'Cancel wizard').click()
  }

  await openExisting(page)
  await page.getByLabel('Target HS-01', { exact: true }).check()
  await expect(button(page, 'Continue to equipment')).toBeDisabled()
  await expect(wizard(page)).toContainText('Choose one existing NAC route')

  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await page.getByLabel('Target HS-OTHER-NAC', { exact: true }).check()
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText(/already belong|already be assigned|mixed/i)

  await page.getByLabel('Target HS-OTHER-NAC', { exact: true }).uncheck()
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.wrongFloorNac)
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText(/different floor|wrong floor/i)

  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.slc)
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText(/not a NAC|route kind/i)

  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await page.getByLabel('Target S-WRONG-FAMILY', { exact: true }).check()
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText(/wrong kind|not.*eligible|horn\/strobe or strobe/i)

  await page.getByLabel('Target S-WRONG-FAMILY', { exact: true }).uncheck()
  await page.getByLabel('Target HS-WRONG-FLOOR', { exact: true }).check()
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText(/wrong floor|another floor/i)

  await button(page, 'Generated Room').click()
  await expect(wizard(page)).toContainText(/Task 12|generated placement preview.*not available/i)
  await expect(button(page, 'Accept equipment')).toHaveCount(0)
  await button(page, 'Cancel wizard').click()
  await expect(wizard(page)).toHaveCount(0)
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('keyboard target checkboxes and drawing toggles produce the same set without changing single selection', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openExisting(page, 'Place devices')

  const first = page.getByLabel('Target HS-01', { exact: true })
  await first.focus()
  await page.keyboard.press('Space')
  await expect(first).toBeChecked()
  await page.getByTestId('device').filter({ has: page.locator(`[data-id="${fixture.ids.hs2}"]`) })
  await page.locator(`[data-testid="device"][data-id="${fixture.ids.hs2}"]`).click()
  await expect(page.getByLabel('Target HS-02', { exact: true })).toBeChecked()
  await expect(wizard(page)).toContainText('2 selected targets')
  await expect(page.locator('.inspector')).toHaveCount(0)

  await page.locator(`[data-testid="device"][data-id="${fixture.ids.hs1}"]`).focus()
  await page.keyboard.press('Space')
  await expect(first).not.toBeChecked()
  await expect(wizard(page)).toContainText('1 selected target')
  await page.keyboard.press('Space')
  await expect(first).toBeChecked()
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
  await expect(wizard(page)).toContainText('HS-01')
  await expect(wizard(page)).toContainText('HS-02')
  expect(writes).toEqual([])
})

test('15 to 30 cd restaging rebuilds evidence and arithmetic and one strict Accept preserves the design', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const before = await savedProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openExisting(page)
  await chooseValidScope(page, fixture)
  await chooseSynthetic(page)

  const review = page.getByTestId('wizard-review')
  await expect(review).toContainText('SYNTHETIC-M7-ONLY')
  await expect(review).toContainText('SYN-1')
  await expect(review).toContainText('Page 1')
  await expect(review).toContainText('Synthetic complete configuration facts')
  await expect(review).toContainText('SYNTHETIC ONLY')
  await expect(review).toContainText(/Published.*61 mA/i)
  await expect(review).toContainText(/Partial.*122 mA/i)
  await expect(review).toContainText(/Full route.*122 mA/i)
  await expect(review).toContainText(/Per-NAC/i)
  await expect(review).toContainText(/Shared supply/i)
  const fifteenText = await review.innerText()
  const fifteenDigest = await page.getByTestId('wizard-candidate-digest').innerText()
  expect(writes).toEqual([])

  await button(page, 'Back to equipment').click()
  await selectModel(page, 'Appliance model', /SYNTHETIC HS 30/)
  await expect(page.getByTestId('wizard-review')).toHaveCount(0)
  await button(page, 'Continue to configuration').click()
  await page.getByRole('button', { name: /Use SYNTHETIC HS 30 cd/ }).click()
  await button(page, 'Review equipment').click()
  await expect(review).toContainText(/Published.*82 mA/i)
  await expect(review).toContainText(/Partial.*164 mA/i)
  await expect(review).toContainText(/Full route.*164 mA/i)
  await expect(review).toContainText(/prohibited/i)
  await expect(button(page, 'Accept equipment')).toBeDisabled()
  const thirtyText = await review.innerText()
  expect(thirtyText).not.toBe(fifteenText)
  expect(await page.getByTestId('wizard-candidate-digest').innerText()).not.toBe(fifteenDigest)
  expect(writes).toEqual([])

  await button(page, 'Back to equipment').click()
  await selectModel(page, 'Appliance model', /SYNTHETIC HS 15/)
  await button(page, 'Continue to configuration').click()
  await page.getByRole('button', { name: /Use SYNTHETIC HS 15 cd/ }).click()
  await button(page, 'Review equipment').click()
  await button(page, 'Advanced').click()
  await expect(review).toContainText('syn-compatible-hs-15')
  await expect(review).toContainText('syn-hs-15-complete')
  await expect(review).toContainText(/synthetic-regulated-dc/)
  await expect(review).toContainText(/Package digest/i)

  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' &&
    response.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"acceptanceId"'))
  await button(page, 'Accept equipment').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(wizard(page)).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(writes).toHaveLength(1)

  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.revision).toBe(3)
  expect(accepted.project.floors.map((floor: any) => floor.routes)).toEqual(before.project.floors.map((floor: any) => floor.routes))
  expect(accepted.project.engineering.placementDecisions).toBeUndefined()
  expect(accepted.project.engineering.calculationRuns).toEqual([])
  expect(accepted.project.engineering.selections).toHaveLength(3)
  for (const floor of accepted.project.floors) {
    for (const device of floor.devices) {
      const original = before.project.floors.flatMap((item: any) => item.devices).find((item: any) => item.id === device.id)
      const { load: _afterLoad, ...afterDesign } = device
      const { load: _beforeLoad, ...beforeDesign } = original
      expect(afterDesign).toEqual(beforeDesign)
      expect(device.load.nac).toBe(original.load.nac)
    }
  }
  expect(accepted.project.floors[0].devices.find((device: any) => device.id === fixture.ids.hs1).load.nacMa).toBe(61)
  expect(accepted.project.floors[0].devices.find((device: any) => device.id === fixture.ids.hs2).load.nacMa).toBe(61)
  expect(accepted.project.floors[0].devices.find((device: any) => device.id === fixture.ids.mixed).load.nacMa).toBe(30)
  expect(accepted.project.worksheet).toEqual(before.project.worksheet)
})

test('real IPA HS and P2RLED evidence remains inspectable but Unknown and blocked', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openExisting(page)
  await chooseValidScope(page, fixture)
  await selectModel(page, 'Panel model', /IPA-4000/)
  for (const expression of [/HS-24WR/, /P2RLED/]) {
    await selectModel(page, 'Appliance model', expression)
    await expect(wizard(page)).toContainText(/Unknown.*exact model evidence missing/i)
    await button(page, 'Continue to configuration').click()
    await expect(wizard(page)).toContainText(/evidence preview/i)
    if (expression.source.includes('HS')) {
      await expect(wizard(page)).toContainText('8830054 Rev D')
      await expect(wizard(page)).toContainText('5/24')
      await expect(wizard(page)).toContainText('2400 Hz Temporal 3')
    } else {
      await expect(wizard(page)).toContainText('I56-0022-000')
      await expect(wizard(page)).toContainText('8/25/2023')
      await expect(wizard(page)).toContainText('Temporal 3 High')
      await expect(wizard(page)).toContainText('Position 1')
    }
    await expect(button(page, 'Review equipment')).toBeDisabled()
    await button(page, 'Back to equipment').click()
  }
  expect(writes).toEqual([])
})

test('read-only inspection works through both entries and Cancel Reject and Escape never write', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const adminWrites = trackWrites(page)
  for (const close of ['Cancel wizard', 'Reject wizard', 'Escape']) {
    await openExisting(page)
    if (close === 'Reject wizard') await chooseValidScope(page, fixture)
    if (close === 'Escape') await page.keyboard.press('Escape')
    else await button(page, close).click()
    await expect(wizard(page)).toHaveCount(0)
  }
  expect(adminWrites).toEqual([])

  const username = 'WizardViewer' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const created = await request(page, '/api/v1/accounts', 'POST', { username, password, role: 'User', create: false, edit: false })
  expect(created.status()).toBe(201)
  const account = await created.json()
  const access = await request(page, '/api/v1/access', 'POST', {
    id: account.id, disabled: false, role: 'User', create: false, edit: false, projects: [fixture.project.id],
  })
  expect(access.status()).toBe(200)
  await button(page, 'My account').click()
  await button(page, 'Sign out').click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Sign in').click()
  await confirmFactor(page, true)
  await openProject(page, fixture.project.id, true)
  const viewerWrites = trackWrites(page)
  for (const entry of ['Place devices', 'Equipment'] as const) {
    await openExisting(page, entry)
    await expect(wizard(page)).toContainText(/Read-only/i)
    await expect(button(page, 'Accept equipment')).toHaveCount(0)
    await button(page, 'Cancel wizard').click()
  }
  expect(viewerWrites).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})
