import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import type { Locator, Request } from '@playwright/test'
import { confirmFactor, expect, test, type Page } from './signedIn.ts'
import { makeProject, uid, type Project } from '../shared/design.ts'
import { contentDigest } from '../shared/canonical.ts'
import { candidateDigest } from '../shared/equipment.ts'
import { geometryConfirmationDigest } from '../shared/placement.ts'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'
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
let syntheticCatalogPin: { packageId: string; revision: number; digest: string } | undefined
let reversedCatalogPin: { packageId: string; revision: number; digest: string } | undefined
let generatedRulePin: { packageId: string; revision: number; digest: string } | undefined

test.beforeAll(async () => {
  process.env.STUDIO_TEST_CODE = randomUUID()
  process.env.STUDIO_TEST_PASSWORD = randomUUID()
  service = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, `equipment-wizard-${process.pid}.sqlite`),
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
  const updateModel = async (input: any, coverageValue?: string) => {
    const updated = structuredClone(input)
    const coverage = updated.facts.find((fact: any) => fact.fieldPath === 'coverage.visibleAreaSqFt')
    if (coverageValue && coverage) Object.assign(coverage, { value: coverageValue, unit: 'sq ft' })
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
    models: [panel, await updateModel(syntheticHs15, '400'), await updateModel(syntheticHs30, '784')],
    compatibility: structuredClone(syntheticCatalogPackage.compatibility),
  }
  const { digest: _oldSyntheticDigest, ...syntheticContent } = unsignedSynthetic
  const synthetic = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsignedSynthetic,
    digest: await contentDigest(syntheticContent),
  })
  expect(synthetic.status(), await synthetic.text()).toBe(200)
  const publishedSynthetic = await synthetic.json()
  syntheticCatalogPin = {
    packageId: publishedSynthetic.id,
    revision: publishedSynthetic.revision,
    digest: publishedSynthetic.digest,
  }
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

  const fifteen = await updateModel(syntheticHs15, '400')
  const thirty = await updateModel(syntheticHs30, '784')
  const transferredThirtyFacts = thirty.facts.map((fact: any) => ({ ...fact, subjectId: fifteen.id }))
  const sameModel = {
    ...fifteen,
    model: 'SYNTHETIC HS SAME MODEL',
    factIds: [...thirty.factIds, ...fifteen.factIds],
    facts: [...transferredThirtyFacts, ...fifteen.facts],
    configurations: [thirty.configurations[0], fifteen.configurations[0]],
  }
  const compatible = (id: string, configuration: any, currentFactId: string) => ({
    ...structuredClone(syntheticCatalogPackage.compatibility.find((assertion: any) => assertion.id === 'syn-compatible-hs-15')),
    id,
    settings: structuredClone(configuration.settings),
    participants: [
      structuredClone(syntheticCatalogPackage.compatibility[0].participants[0]),
      { role: 'appliance', manufacturer: sameModel.manufacturer, model: sameModel.model, modelRevision: sameModel.revision },
    ],
    factIds: ['syn-panel-nac-rating', currentFactId],
  })
  const unsignedReversed = {
    ...structuredClone(syntheticCatalogPackage),
    id: 'synthetic.m7.catalog',
    revision: 2,
    sources: [source],
    models: [panel, sameModel],
    compatibility: [
      compatible('syn-reversed-compatible-30', thirty.configurations[0], transferredThirtyFacts[0].id),
      compatible('syn-reversed-compatible-15', fifteen.configurations[0], fifteen.facts[0].id),
    ],
  }
  const { digest: _oldReversedDigest, ...reversedContent } = unsignedReversed
  const reversed = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsignedReversed,
    digest: await contentDigest(reversedContent),
  })
  expect(reversed.status(), await reversed.text()).toBe(200)
  const publishedReversed = await reversed.json()
  reversedCatalogPin = {
    packageId: publishedReversed.id,
    revision: publishedReversed.revision,
    digest: publishedReversed.digest,
  }
  catalogReady = true
}

async function seedGeneratedEvidence(page: Page) {
  if (generatedRulePin) return
  const definition = await syntheticPlacementDefinition({
    operation: 'wall-strobe-coverage', constraints: {}, packageId: 'synthetic.m7.wizard.placement',
  })
  const rulePackage = await syntheticPlacementPackage({
    id: 'synthetic.m7.wizard.placement', placementDefinitions: [definition],
  })
  const imported = await request(page, '/api/v1/catalog/packages/import', 'POST', rulePackage)
  expect(imported.status(), await imported.text()).toBe(200)
  const published = await imported.json()
  for (const [gate, decision, reviewer] of [
    ['G3', 'reconciled', 'Synthetic source reviewer'],
    ['G4', 'reviewed', 'Synthetic professional reviewer'],
  ]) {
    const attested = await request(
      page,
      `/api/v1/catalog/packages/rules/${published.id}/${published.revision}/attestations`,
      'POST',
      {
        digest: published.digest, reviewer, subjectDigest: published.digest,
        scope: 'wall-strobe-coverage@1', decision, gate,
        note: 'Synthetic software evidence only; no engineering approval or real code requirement.',
      },
    )
    expect(attested.status(), await attested.text()).toBe(200)
  }
  generatedRulePin = { packageId: published.id, revision: published.revision, digest: published.digest }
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
    room: string
    hs1: string
    hs2: string
    hs3: string
    hs4: string
    mixed: string
    wrongFloor: string
    wrongKind: string
    unresolved: string
  }
}

async function createProject(
  page: Page,
  options: { unresolved?: boolean; generated?: boolean; reversed?: boolean; fourDevice?: boolean; nonSquare?: boolean } = {},
): Promise<Fixture> {
  await seedCatalogs(page)
  if (options.generated) await seedGeneratedEvidence(page)
  const actor = options.generated
    ? (await (await request(page, '/api/v1/session')).json()).user.id as string
    : undefined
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
    room: uid(),
    hs1: uid(),
    hs2: uid(),
    hs3: uid(),
    hs4: uid(),
    mixed: uid(),
    wrongFloor: uid(),
    wrongKind: uid(),
    unresolved: uid(),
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
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: options.generated ? 10 : 100, confirmed: true }
  const roomPoints = options.generated
    ? [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: options.nonSquare ? 200 : 300 }, { x: 0, y: options.nonSquare ? 200 : 300 }]
    : [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }]
  floor.routes = [
    { id: ids.nac, label: 'SYNTHETIC N1', kind: 'NAC', locked: false, points: [{ x: 0, y: 0 }, { x: options.generated ? 1000 : 100, y: 0 }], circuit: circuit('SYNTHETIC N1 inputs · Rev 1') },
    { id: ids.otherNac, label: 'SYNTHETIC N2', kind: 'NAC', locked: false, points: [{ x: 0, y: 120 }, { x: 100, y: 120 }], circuit: circuit('SYNTHETIC N2 inputs · Rev 1') },
    { id: ids.slc, label: 'SYNTHETIC wrong-kind SLC', kind: 'SLC', locked: false, points: [{ x: 0, y: 240 }, { x: 100, y: 240 }], circuit: circuit('SYNTHETIC SLC inputs · Rev 1') },
    {
      id: ids.room, label: 'SYNTHETIC Room 1', kind: 'Room', locked: false, points: roomPoints,
      ...(options.generated ? { geometryConfirmation: {
        polygonDigest: await geometryConfirmationDigest(roomPoints),
        confirmedAt: '2026-12-19T02:00:00.000Z', confirmedBy: actor!,
      } } : {}),
    },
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
      ...device(ids.wrongKind, 'S-WRONG-FAMILY', 'S', 3, ids.nac),
      load: { standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0, nac: ids.nac, source: 'SYNTHETIC known wrong-family zero loads' },
    },
  ]
  if (options.fourDevice) {
    floor.devices.push(
      device(ids.hs3, 'HS-03', 'HS', 6, ids.nac),
      device(ids.hs4, 'HS-04', 'HS', 7, ids.nac),
    )
  }
  if (options.unresolved) {
    floor.devices.push({
      ...device(ids.unresolved, 'HS-UNRESOLVED', 'HS', 5, ids.nac),
      load: { ...device(ids.unresolved, 'HS-UNRESOLVED', 'HS', 5, ids.nac).load!, nacMa: undefined },
    })
  }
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
  project.engineering = {
    catalogPackages: options.generated && (options.reversed ? reversedCatalogPin : syntheticCatalogPin)
      ? [options.reversed ? reversedCatalogPin! : syntheticCatalogPin!] : [],
    rulePackages: options.generated && generatedRulePin ? [generatedRulePin] : [],
    selections: [], calculationRuns: [],
    ...(options.generated ? { codeProfile: syntheticPlacementCodeProfile() } : {}),
  }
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

async function openExisting(page: Page, entry: 'Equipment' | 'Place devices' = 'Equipment', expectRestored = false) {
  await button(page, entry).click()
  await expect(wizard(page)).toBeVisible()
  const restored = page.getByTestId('wizard-review')
  if (expectRestored) {
    await expect(restored).toBeVisible()
    return
  }
  const existing = wizard(page).getByRole('button', { name: 'Existing devices', exact: true })
  await expect(existing).toBeVisible()
  if (await existing.getAttribute('aria-pressed') !== 'true') await existing.click()
  await expect(existing).toHaveAttribute('aria-pressed', 'true')
}

async function chooseValidScope(page: Page, fixture: Fixture) {
  await page.getByLabel('Target HS-01', { exact: true }).check()
  await page.getByLabel('Target HS-02', { exact: true }).check()
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
}

async function selectModel(page: Page, label: 'Panel model' | 'Appliance model', text: RegExp, revision?: number) {
  const select = page.getByLabel(label, { exact: true })
  const option = select.locator('option').filter({ hasText: text })
  // Back to equipment remounts the select while its catalog is still loading.
  // evaluateAll returns immediately even if no matching option has mounted.
  await expect(option.first()).toBeAttached()
  const values = await option.evaluateAll((items) => items.map((item) => item.getAttribute('value')))
  if (revision === undefined && values.length === 1) {
    await select.selectOption(values[0]!)
    return
  }
  const value = values.find((candidate) => candidate?.split(':')[1] === String(revision ?? 1))
  expect(value).toBeTruthy()
  await select.selectOption(value!)
}

async function expectFact(scope: Locator, input: {
  id: string
  value: string
  unit: string
  document: string
  revision: string
  locator: string
}) {
  const fact = scope.getByTestId(`wizard-fact-${input.id}`)
  await expect(fact).toContainText(`${input.id}@1`)
  await expect(fact).toContainText(`${input.value} ${input.unit}`)
  await expect(fact).toContainText(input.document)
  await expect(fact).toContainText(input.revision)
  await expect(fact).toContainText(input.locator)
}

async function expectSyntheticFact(scope: Locator, id: string, value: string, unit: string) {
  await expectFact(scope, {
    id, value, unit,
    document: 'SYNTHETIC-M7-ONLY',
    revision: 'SYN-1',
    locator: `Page 1; section SYNTHETIC ONLY; table Synthetic complete configuration facts; row ${id}; column Synthetic value`,
  })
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

async function openGenerated(page: Page, fixture: Fixture) {
  await button(page, 'Place devices').click()
  await expect(wizard(page)).toBeVisible()
  await button(page, 'Generated Room').click()
  await wizard(page).getByLabel('Generated Room scope', { exact: true }).selectOption(fixture.ids.room)
  await wizard(page).getByLabel('Generated NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
}

async function chooseGeneratedSynthetic(
  page: Page,
  model: 'syn-hs-15' | 'syn-hs-30' = 'syn-hs-15',
) {
  await chooseSynthetic(page, model)
  await expect(button(page, 'Accept placement + equipment')).toBeVisible()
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
  await expect(wizard(page)).toContainText(/confirmed Room.*exact existing NAC/i)
  await expect(button(page, 'Accept placement + equipment')).toHaveCount(0)
  await button(page, 'Cancel wizard').click()
  await expect(wizard(page)).toHaveCount(0)
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('keyboard target checkboxes and drawing toggles produce the same set without changing single selection', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await page.locator(`[data-testid="device"][data-id="${fixture.ids.hs1}"]`).click()
  await expect(page.locator('.inspector').getByLabel('Label', { exact: true })).toHaveValue('HS-01')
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
  await button(page, 'Reject wizard').click()
  await expect(wizard(page)).toHaveCount(0)
  await expect(page.locator('.inspector').getByLabel('Label', { exact: true })).toHaveValue('HS-01')
  await page.locator(`[data-testid="device"][data-id="${fixture.ids.hs2}"]`).click()
  await expect(page.locator('.inspector').getByLabel('Label', { exact: true })).toHaveValue('HS-02')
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
  await expectSyntheticFact(review, 'syn-hs-combined-15', '61', 'mA')
  await expectSyntheticFact(review, 'syn-panel-nac-rating', '3', 'A')
  await expectSyntheticFact(review, 'syn-panel-shared-supply', '10', 'A')
  await expect(wizard(page).locator('[aria-current="step"]')).toHaveCount(1)
  await expect(wizard(page).locator('[aria-current="step"]')).toHaveText('5. Accept')
  await expect(review).toContainText('SYNTHETIC-M7-ONLY')
  await expect(review).toContainText('SYN-1')
  await expect(review).toContainText('Page 1')
  await expect(review).toContainText('Synthetic complete configuration facts')
  await expect(review).toContainText('SYNTHETIC ONLY')
  await expect(review).toContainText(/Published.*61 mA/i)
  await expect(review).toContainText(/Partial.*122 mA/i)
  await expect(review).toContainText(/Full route.*122 mA/i)
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop 0.1952 V; end 23.8048 V; margin 7.8048 V.')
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
  await expectSyntheticFact(review, 'syn-hs-combined-30', '82', 'mA')
  await expect(review).toContainText(/Published.*82 mA/i)
  await expect(review).toContainText(/Partial.*164 mA/i)
  await expect(review).toContainText(/Full route.*164 mA/i)
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop 0.2624 V; end 23.7376 V; margin 7.7376 V.')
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

  const beforeReopen = JSON.stringify(await savedProject(page, fixture.project.id))
  await openExisting(page, 'Equipment', true)
  const restored = page.getByTestId('wizard-review')
  await expect(restored).toBeVisible()
  await expect(restored).toContainText('Persisted Equipment inspection — no new acceptance or draft was created.')
  await expect(restored).toContainText('SYNTHETIC HS 15')
  await expect(restored).toContainText('syn-hs-15-complete')
  await expect(restored).toContainText(/Partial.*122 mA/i)
  await expect(restored).toContainText(/Full route.*122 mA/i)
  await expect(restored).toContainText('Full-route loop 1.6 Ω; drop 0.1952 V; end 23.8048 V; margin 7.8048 V.')
  await expect(restored).toContainText('SYNTHETIC ONLY')
  for (const selection of accepted.project.engineering.selections) {
    await expect(restored).toContainText(selection.content.selectionId)
  }
  expect(writes).toHaveLength(1)
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(beforeReopen)
  await page.reload()
  await openExisting(page, 'Equipment', true)
  await expect(page.getByTestId('wizard-review')).toContainText('syn-hs-15-complete')
  expect(writes).toHaveLength(1)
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
      const card = wizard(page).locator('.wizardConfiguration').filter({ hasText: 'Settings: candela 15;' })
      await expect(card).toContainText('2400 Hz Temporal 3')
      await expectFact(card, {
        id: 'hs-strobe-15', value: '42', unit: 'mA',
        document: '8830054 Rev D', revision: '5/24',
        locator: 'Page 3; table UL maximum current; row HS-24WR 15 cd; column Strobe',
      })
      await expectFact(card, {
        id: 'hs-horn-high-2400-t3', value: '28', unit: 'mA',
        document: '8830054 Rev D', revision: '5/24',
        locator: 'Page 3; table UL maximum current; row High 2400 Hz Temporal 3; column Horn',
      })
      await expect(card).toContainText('Derived decimal-sum@1: 42 mA + 28 mA = 70 mA.')
      const allowance = card.getByTestId('wizard-allowance-studio.hs-24wr.15cd.70ma')
      await expect(allowance).toContainText('70 mA')
      await expect(allowance).toContainText('Potter HS-24WR; regulated DC; 24 VDC; 15 cd; Temporal 3; high volume; mechanical and 2400 Hz tones')
      await expect(allowance).toContainText('Separate owner/Studio comparison allowance only; never a manufacturer rating, applied load, compatibility fact, or saved-run source fact.')
      await expect(allowance).toContainText('Owner-approved Studio policy recorded in evidence/m3-source-validation.md; M7 specification §4.4 retains the exact scope and separation.')
      await expect(card).not.toContainText(/synthetic/i)
    } else {
      const card = wizard(page).locator('.wizardConfiguration').filter({ hasText: 'Settings: candela 15;' })
      await expect(card).toContainText('Temporal 3 High')
      await expect(card).toContainText('Position 1')
      await expectFact(card, {
        id: 'p2rled-combined-15', value: '35', unit: 'mA RMS',
        document: 'I56-0022-000', revision: '8/25/2023',
        locator: 'Page 6; table Table 3; row P2RLED 15 cd; column Combined horn/strobe maximum',
      })
      await expect(card).toContainText('Derived: Not used; the published combined NAC current is selected.')
      await expect(card).toContainText('Allowance: None; no Studio allowance applies to this configuration.')
      await expect(card).not.toContainText(/synthetic/i)
    }
    await button(page, `Use ${expression.source.includes('HS') ? 'HS-24WR' : 'P2RLED'} 15 cd`).click()
    await expect(button(page, 'Review equipment')).toBeEnabled()
    await button(page, 'Back to equipment').click()
  }
  expect(writes).toEqual([])
})

test('real four-device evidence previews rebuild exact arithmetic for every sealed configuration without Accept or writes', async ({ page }) => {
  test.setTimeout(180000)
  const fixture = await createProject(page, { fourDevice: true })
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackWrites(page)
  await openExisting(page)
  for (const label of ['HS-01', 'HS-02', 'HS-03', 'HS-04']) {
    await page.getByLabel(`Target ${label}`, { exact: true }).check()
  }
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
  await selectModel(page, 'Panel model', /IPA-4000/)

  const cases = [
    { model: /HS-24WR/, name: 'HS-24WR', candela: '15', current: '70', total: '280', drop: '0.448', end: '23.552', margin: '7.552' },
    { model: /HS-24WR/, name: 'HS-24WR', candela: '30', current: '86', total: '344', drop: '0.5504', end: '23.4496', margin: '7.4496' },
    { model: /P2RLED/, name: 'P2RLED', candela: '15', current: '35', total: '140', drop: '0.224', end: '23.776', margin: '7.776' },
    { model: /P2RLED/, name: 'P2RLED', candela: '30', current: '38', total: '152', drop: '0.2432', end: '23.7568', margin: '7.7568' },
  ]
  for (const item of cases) {
    await selectModel(page, 'Appliance model', item.model)
    await button(page, 'Continue to configuration').click()
    await button(page, `Use ${item.name} ${item.candela} cd`).click()
    await expect(button(page, 'Review equipment')).toBeEnabled()
    await button(page, 'Review equipment').click()
    const review = page.getByTestId('wizard-review')
    await expect(review).toBeVisible()
    await expect(review).toContainText('Evidence preview — inspection only; cannot Accept')
    await expect(review).toContainText('Compatibility: unknown')
    await expect(review).toContainText('Unknown — exact model evidence missing')
    await expect(review).toContainText(`Partial — selected devices only: ${item.total} mA`)
    await expect(review).toContainText(`Full route: ${item.total} mA`)
    await expect(review).toContainText(`Full-route loop 1.6 Ω; drop ${item.drop} V; end ${item.end} V; margin ${item.margin} V.`)
    await expect(button(page, 'Accept equipment')).toBeDisabled()
    if (item.name === 'HS-24WR') {
      await expect(review).toContainText(`Derived decimal-sum@1: ${item.candela === '15' ? '42' : '58'} mA + 28 mA = ${item.current} mA.`)
      await expect(review.getByTestId(`wizard-fact-hs-square-side-${item.candela}`)).toContainText('Four-light entries are NA at 15/30 cd; no four-light coverage is inferred.')
      await expect(review.getByTestId(`wizard-fact-hs-square-side-${item.candela}`)).toContainText('Sleeping-area visible-appliance limitations block these 15/30 cd configurations')
    } else {
      await expect(review).toContainText(`Published ${item.current} mA RMS`)
      await expect(review).toContainText('Coverage: Unknown — no exact applicable coverage evidence; no placement count or coverage overlay is produced.')
    }
    await button(page, 'Back to equipment').click()
  }
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('read-only inspection works through both entries and Cancel Reject and Escape never write', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page, { generated: true })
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
    await expect(wizard(page)).toContainText(/Read-only inspection/i)
    await expect(button(page, 'Accept equipment')).toHaveCount(0)
    await expect(page.getByLabel('Target HS-01', { exact: true })).toBeEnabled()
    await page.getByLabel('Target HS-01', { exact: true }).check()
    await page.getByLabel('Target HS-02', { exact: true }).check()
    await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
    await button(page, 'Continue to equipment').click()
    await selectModel(page, 'Panel model', /IPA-4000/)
    await expectFact(wizard(page), {
      id: 'ipa-nac-rating', value: '3', unit: 'A',
      document: '8830102-K', revision: '08/26', locator: 'Page 1; row Each NAC',
    })
    await expectFact(wizard(page), {
      id: 'ipa-shared-supply', value: '10', unit: 'A',
      document: '8830102-K', revision: '08/26', locator: 'Page 1; row Separate supply shared by NACs/I/O/P-Link',
    })
    await selectModel(page, 'Appliance model', /HS-24WR/)
    await expect(wizard(page)).toContainText(/Unknown.*exact model evidence missing/i)
    await button(page, 'Continue to configuration').click()
    const hsCard = wizard(page).locator('.wizardConfiguration').filter({ hasText: 'Settings: candela 15;' })
    await expect(hsCard).toContainText('Derived decimal-sum@1: 42 mA + 28 mA = 70 mA.')
    await expect(hsCard.getByTestId('wizard-allowance-studio.hs-24wr.15cd.70ma')).toContainText('Separate owner/Studio comparison allowance only')
    await button(page, 'Back to equipment').click()
    await selectModel(page, 'Appliance model', /P2RLED/)
    await button(page, 'Continue to configuration').click()
    const p2Card = wizard(page).locator('.wizardConfiguration').filter({ hasText: 'Settings: candela 15;' })
    await expect(p2Card).toContainText('I56-0022-000')
    await expect(p2Card).not.toContainText(/synthetic/i)
    await button(page, 'Use P2RLED 15 cd').click()
    await expect(button(page, 'Review equipment')).toBeEnabled()
    await button(page, 'Back to equipment').click()
    await button(page, 'Back to scope').click()

    await button(page, 'Generated Room').click()
    await wizard(page).getByLabel('Generated Room scope', { exact: true }).selectOption(fixture.ids.room)
    await wizard(page).getByLabel('Generated NAC route', { exact: true }).selectOption(fixture.ids.nac)
    await button(page, 'Continue to equipment').click()
    await expect(wizard(page)).toContainText('SYNTHETIC Room 1')
    await expect(wizard(page)).toContainText('SYNTHETIC N1')
    await selectModel(page, 'Panel model', /SYNTHETIC PANEL A/)
    await selectModel(page, 'Appliance model', /SYNTHETIC HS 15/)
    await button(page, 'Continue to configuration').click()
    await page.getByRole('button', { name: /Use SYNTHETIC HS 15 cd/ }).click()
    await expect(button(page, 'Review equipment')).toBeEnabled()
    await button(page, 'Review equipment').click()
    await expect(page.getByTestId('wizard-review')).toBeVisible()
    await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
    await expect(button(page, 'Accept placement + equipment')).toHaveCount(0)
    await button(page, 'Reject wizard').click()
    await expect(wizard(page)).toHaveCount(0)
  }
  expect(viewerWrites).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})


test('non-square HS generation reports missing exact square-room coverage without ghosts or writes', async ({ page }) => {
  const fixture = await createProject(page, { generated: true, nonSquare: true })
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackWrites(page)
  await openGenerated(page, fixture)
  await selectModel(page, 'Panel model', /IPA-4000/)
  await selectModel(page, 'Appliance model', /HS-24WR/)
  await button(page, 'Continue to configuration').click()
  await button(page, 'Use HS-24WR 15 cd').click()
  await button(page, 'Review equipment').click()
  await expect(wizard(page).getByRole('alert')).toContainText('placement-coverage-fact-missing')
  await expect(wizard(page).getByRole('alert')).toContainText(/No exact applicable coverage fact.*non-square Room/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
  await expect(button(page, 'Accept placement + equipment')).toHaveCount(0)
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('P2RLED generation reports missing exact coverage and cannot create an evidence-preview placement', async ({ page }) => {
  const fixture = await createProject(page, { generated: true })
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackWrites(page)
  await openGenerated(page, fixture)
  await selectModel(page, 'Panel model', /IPA-4000/)
  await selectModel(page, 'Appliance model', /P2RLED/)
  await button(page, 'Continue to configuration').click()
  await button(page, 'Use P2RLED 15 cd').click()
  await button(page, 'Review equipment').click()
  await expect(wizard(page).getByRole('alert')).toContainText('placement-coverage-fact-missing')
  await expect(wizard(page).getByRole('alert')).toContainText(/No exact applicable coverage fact/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
  await expect(button(page, 'Accept placement + equipment')).toHaveCount(0)
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('generated 15 to 30 cd restaging and one combined Accept preserve stable identities and sealed replay', async ({ page }) => {
  test.setTimeout(180000)
  const fixture = await createProject(page, { generated: true })
  await openProject(page, fixture.project.id)
  const before = await savedProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openGenerated(page, fixture)
  await chooseGeneratedSynthetic(page)

  const review = page.getByTestId('wizard-review')
  await expect(review).toContainText('Settings: candela 15; tone synthetic-temporal-3-high; synchronization synthetic-sync; waveform synthetic-regulated-dc; mode synthetic-horn-strobe; voltage synthetic-24-vdc; volume synthetic-high; selector Unknown; switch positions 1 SYNTHETIC-ON; mounting synthetic-wall.')
  const ghosts = page.getByTestId('placement-ghost')
  await expect(ghosts).toHaveCount(3)
  expect(await ghosts.evaluateAll((items) => items.map((item) => item.getAttribute('data-kind')))).toEqual(Array(3).fill('HS'))
  expect(await ghosts.evaluateAll((items) => items.map((item) => [
    item.getAttribute('data-plan-x'), item.getAttribute('data-plan-y'),
  ]))).toEqual([['75', '5'], ['225', '5'], ['150', '295']])
  const coverage = page.getByTestId('wizard-placement-coverage')
  await expect(coverage).toHaveCount(3)
  expect(await coverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(3).fill('400'))
  expect(await coverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-unit')))).toEqual(Array(3).fill('sq ft'))
  await expect(review).toContainText('900 sq ft ÷ 400 sq ft = 3 generated devices.')
  await expect(review).toContainText(/Generated subtotal.*183 mA/i)
  await expect(review).toContainText(/Full route.*243 mA/i)
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop 0.3888 V; end 23.6112 V; margin 7.6112 V.')
  const fifteenDigest = await page.getByTestId('wizard-placement-proposal-digest').innerText()
  const fifteenCandidateDigest = await page.getByTestId('wizard-candidate-digest').innerText()
  expect(writes).toEqual([])

  await button(page, 'Back to equipment').click()
  await expect(ghosts).toHaveCount(0)
  await expect(coverage).toHaveCount(0)
  await selectModel(page, 'Appliance model', /SYNTHETIC HS 30/)
  await button(page, 'Continue to configuration').click()
  await page.getByRole('button', { name: /Use SYNTHETIC HS 30 cd/ }).click()
  await button(page, 'Review equipment').click()
  await expect(ghosts).toHaveCount(2)
  expect(await ghosts.evaluateAll((items) => items.map((item) => [
    item.getAttribute('data-plan-x'), item.getAttribute('data-plan-y'),
  ]))).toEqual([['150', '5'], ['150', '295']])
  await expect(coverage).toHaveCount(2)
  expect(await coverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(2).fill('784'))
  await expect(review).toContainText('900 sq ft ÷ 784 sq ft = 2 generated devices.')
  await expect(review).toContainText(/Generated subtotal.*164 mA/i)
  await expect(review).toContainText(/Full route.*224 mA/i)
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop 0.3584 V; end 23.6416 V; margin 7.6416 V.')
  await expect(review).toContainText(/prohibited/i)
  await expect(button(page, 'Accept placement + equipment')).toBeDisabled()
  expect(await page.getByTestId('wizard-placement-proposal-digest').innerText()).not.toBe(fifteenDigest)
  expect(await page.getByTestId('wizard-candidate-digest').innerText()).not.toBe(fifteenCandidateDigest)
  expect(writes).toEqual([])

  await button(page, 'Back to equipment').click()
  await expect(ghosts).toHaveCount(0)
  await selectModel(page, 'Appliance model', /SYNTHETIC HS 15/)
  await button(page, 'Continue to configuration').click()
  await page.getByRole('button', { name: /Use SYNTHETIC HS 15 cd/ }).click()
  await button(page, 'Review equipment').click()
  await expect(ghosts).toHaveCount(3)
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' &&
    response.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placementEquipment"'))
  await button(page, 'Accept placement + equipment').click()
  const acceptedPut = await acceptedResponse
  expect(acceptedPut.status()).toBe(200)
  const command = JSON.parse(acceptedPut.request().postData()!)
  expect(command.placementEquipment.kind).toBe('placementEquipment')
  expect(command.placementEquipment.expectedDeviceIds).toHaveLength(3)
  expect(command.placementEquipment.selectionIdentities).toHaveLength(4)
  expect(command.applyEquipment).toBeUndefined()
  expect(command.equipment).toBeUndefined()
  await expect(wizard(page)).toHaveCount(0)
  await expect(ghosts).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(writes).toEqual([`/api/v1/projects/${fixture.project.id}`])

  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.revision).toBe(3)
  expect(accepted.project.engineering.calculationRuns).toEqual(before.project.engineering.calculationRuns)
  expect(accepted.project.engineering.placementDecisions).toHaveLength(1)
  expect(accepted.project.engineering.selections).toHaveLength(4)
  const decision = accepted.project.engineering.placementDecisions[0]
  expect(decision.content.algorithmVersion).toBe(2)
  expect(decision.content.decisionId).toBe(command.placementEquipment.decisionId)
  expect(decision.content.configuration).toEqual(command.placementEquipment.placement.configuration)
  expect(decision.content.resolvedConfiguration).toEqual(command.placementEquipment.placement.resolvedConfiguration)
  expect(decision.content.generatedOutputs).toEqual(command.placementEquipment.placement.generatedOutputs)
  expect(decision.content.acceptedOutputs).toEqual(command.placementEquipment.placement.outputs)
  expect(decision.content.devices.map((item: any) => item.deviceId)).toEqual(command.placementEquipment.expectedDeviceIds)
  expect(accepted.project.worksheet).toEqual(before.project.worksheet)
  expect(accepted.project.floors.map((floor: any) => floor.routes)).toEqual(before.project.floors.map((floor: any) => floor.routes))
  const originalDevices = before.project.floors.flatMap((floor: any) => floor.devices)
  for (const device of accepted.project.floors.flatMap((floor: any) => floor.devices)) {
    const original = originalDevices.find((candidate: any) => candidate.id === device.id)
    if (original) expect(device).toEqual(original)
  }
  const generated = accepted.project.floors[0].devices.filter((device: any) =>
    command.placementEquipment.expectedDeviceIds.includes(device.id))
  expect(generated).toHaveLength(3)
  expect(generated.map((device: any) => device.kind)).toEqual(['HS', 'HS', 'HS'])
  expect(generated.map((device: any) => device.at)).toEqual([
    { x: 75, y: 5 }, { x: 225, y: 5 }, { x: 150, y: 295 },
  ])
  for (const device of generated) {
    expect(device.load).toMatchObject({
      nac: fixture.ids.nac, nacMa: 61, standby: 0, alarm: 0, aux: 0, other: 0, slcMa: 0, addresses: 0,
    })
    const selection = accepted.project.engineering.selections.find((item: any) =>
      item.content.target.kind === 'device' && item.content.target.id === device.id)
    expect(selection.content.configuration).toEqual(command.placementEquipment.placement.resolvedConfiguration.content.configuration)
    expect(selection.content.sources).toEqual(command.placementEquipment.placement.resolvedConfiguration.content.sources)
    expect(selection.content.settings).toBeUndefined()
  }
  expect(accepted.project.engineering.selections[0].content.target).toEqual({ kind: 'worksheet', id: fixture.project.id })

  await button(page, 'Undo').click()
  await expect(page.getByText('Rev 4', { exact: true })).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect((await savedProject(page, fixture.project.id)).project).toEqual(before.project)
  await button(page, 'Redo').click()
  await expect(page.getByText('Rev 5', { exact: true })).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect((await savedProject(page, fixture.project.id)).project).toEqual(accepted.project)
  expect(writes).toEqual([
    `/api/v1/projects/${fixture.project.id}`,
    `/api/v1/projects/${fixture.project.id}/draft`,
    `/api/v1/projects/${fixture.project.id}`,
    `/api/v1/projects/${fixture.project.id}/draft`,
    `/api/v1/projects/${fixture.project.id}`,
  ])

  await openProject(page, fixture.project.id)
  const generatedDevice = page.locator(`[data-testid="device"][data-id="${generated[0].id}"]`)
  await generatedDevice.locator('text').first().click()
  await expect(page.locator('.inspector')).toContainText('Sealed placement rationale')
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toContainText('Replay mode: sealed-resolved-configuration.')
  await expect(rationale).toContainText('Saved placement reproduced from sealed evidence.')
  await expect(rationale).toContainText('SYNTHETIC ONLY')
  await expect(rationale).toContainText('syn-hs-15-complete')
  await expect(rationale).toContainText('syn-hs-combined-15')
  await expect(rationale).toContainText('SYNTHETIC-M7-ONLY')
  await expect(rationale).toContainText(decision.digest)
  await button(page, 'Close rationale').click()
  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('coverage-horn-strobe')).toBeVisible()
  const persistedCoverage = page.getByTestId('coverage-rectangle')
  await expect(persistedCoverage).toHaveCount(3)
  expect(await persistedCoverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(3).fill('400'))
  expect(await persistedCoverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-device-id'))).then((ids) => ids.sort())).toEqual([...command.placementEquipment.expectedDeviceIds].sort())
})


test('same-model reversed fact order keeps 15 and 30 cd coverage exact through preview persistence reload and offline replay', async ({ page }) => {
  test.setTimeout(180000)
  const fixture = await createProject(page, { generated: true, reversed: true })
  await openProject(page, fixture.project.id)
  await openGenerated(page, fixture)
  await selectModel(page, 'Panel model', /SYNTHETIC PANEL A/, 2)
  await selectModel(page, 'Appliance model', /SYNTHETIC HS SAME MODEL/, 2)
  await button(page, 'Continue to configuration').click()
  await button(page, 'Use SYNTHETIC HS SAME MODEL 15 cd').click()
  await button(page, 'Review equipment').click()
  const review = page.getByTestId('wizard-review')
  const coverage = page.getByTestId('wizard-placement-coverage')
  await expect(review).toBeVisible()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
  await expect(coverage).toHaveCount(3)
  expect(await coverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(3).fill('400'))
  await expect(review).toContainText('900 sq ft ÷ 400 sq ft = 3 generated devices.')

  await button(page, 'Back to equipment').click()
  await button(page, 'Continue to configuration').click()
  await button(page, 'Use SYNTHETIC HS SAME MODEL 30 cd').click()
  await button(page, 'Review equipment').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  expect(await coverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(2).fill('784'))
  await expect(review).toContainText('900 sq ft ÷ 784 sq ft = 2 generated devices.')

  await button(page, 'Back to equipment').click()
  await button(page, 'Continue to configuration').click()
  await button(page, 'Use SYNTHETIC HS SAME MODEL 15 cd').click()
  await button(page, 'Review equipment').click()
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
  await button(page, 'Accept placement + equipment').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(wizard(page)).toHaveCount(0)
  const accepted = await savedProject(page, fixture.project.id)
  const decision = accepted.project.engineering.placementDecisions[0]
  expect(decision.content.configuration.id).toBe('syn-hs-15-complete')
  expect(decision.content.generatedOutputs.count).toBe(3)
  const selectionIds = accepted.project.engineering.selections.map((selection: any) => selection.content.selectionId)

  await button(page, 'Place devices').click()
  await expect(review).toBeVisible()
  await expect(review).toContainText('Persisted generated placement inspection — no new acceptance or draft was created.')
  await expect(review).toContainText('SYNTHETIC HS SAME MODEL')
  await expect(review).toContainText('syn-hs-15-complete')
  await expect(review).toContainText('900 sq ft ÷ 400 sq ft = 3 generated devices.')
  await expect(review).toContainText(/Generated subtotal.*183 mA/i)
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop 0.3888 V; end 23.6112 V; margin 7.6112 V.')
  await expect(review).toContainText('SYNTHETIC ONLY')
  for (const id of selectionIds) await expect(review).toContainText(id)
  await button(page, 'Reject wizard').click()

  const catalogRequests: string[] = []
  await page.route('**/api/v1/catalog/**', async (route) => {
    catalogRequests.push(route.request().url())
    await route.abort('failed')
  })
  await openProject(page, fixture.project.id)
  await page.locator(`[data-testid="device"][data-id="${decision.content.devices[0].deviceId}"] text`).first().click()
  await button(page, 'Why is this here?').click()
  await expect(page.getByTestId('placement-rationale')).toContainText('Replay mode: sealed-resolved-configuration.')
  await button(page, 'Close rationale').click()
  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  const persistedCoverage = page.getByTestId('coverage-rectangle')
  await expect(persistedCoverage).toHaveCount(3)
  expect(await persistedCoverage.evaluateAll((items) => items.map((item) => item.getAttribute('data-coverage-sq-ft')))).toEqual(Array(3).fill('400'))
  expect(catalogRequests).toEqual([])
})


test('placement-linked generated devices block model candela and mounting reconfiguration through Existing devices', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page, { generated: true })
  await openProject(page, fixture.project.id)
  await openGenerated(page, fixture)
  await chooseGeneratedSynthetic(page)
  await button(page, 'Accept placement + equipment').click()
  await expect(wizard(page)).toHaveCount(0)
  const accepted = await savedProject(page, fixture.project.id)
  const before = JSON.stringify(accepted)
  const decision = accepted.project.engineering.placementDecisions[0]
  const generatedDevices = accepted.project.floors[0].devices.filter((device: any) =>
    decision.content.devices.some((item: any) => item.deviceId === device.id))
  const writes = trackWrites(page)

  await openExisting(page)
  for (const device of generatedDevices) {
    await page.getByLabel(`Target ${device.label}`, { exact: true }).check()
  }
  await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  await button(page, 'Continue to equipment').click()
  await selectModel(page, 'Panel model', /SYNTHETIC PANEL A/)
  for (const item of [
    { model: /SYNTHETIC HS 30/, name: 'SYNTHETIC HS 30', candela: '30', button: 'Use SYNTHETIC HS 30 cd' },
    { model: /HS-24WR/, name: 'HS-24WR', candela: '15', button: 'Use HS-24WR 15 cd' },
    { model: /P2RLED/, name: 'P2RLED', candela: '15', button: 'Use P2RLED 15 cd' },
  ]) {
    await selectModel(page, 'Appliance model', item.model)
    await button(page, 'Continue to configuration').click()
    await button(page, item.button).click()
    await button(page, 'Review equipment').click()
    const review = page.getByTestId('wizard-review')
    await expect(review).toBeVisible()
    await expect(review).toContainText('placement-equipment-reconfiguration')
    await expect(review).toContainText('Equipment-only acceptance cannot change a placement-linked model, configuration, candela, mounting, or package.')
    await expect(button(page, 'Accept equipment')).toBeDisabled()
    await button(page, 'Back to equipment').click()
  }
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('an external placement selection mismatch reports staleness and blocks affected numeric coverage', async ({ page }) => {
  const fixture = await createProject(page, { generated: true })
  await openProject(page, fixture.project.id)
  await openGenerated(page, fixture)
  await chooseGeneratedSynthetic(page)
  await button(page, 'Accept placement + equipment').click()
  await expect(wizard(page)).toHaveCount(0)
  const accepted = await savedProject(page, fixture.project.id)
  const before = JSON.stringify(accepted)
  const writes = trackWrites(page)
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    const response = await route.fetch()
    const payload = await response.json()
    const decision = payload.project.engineering.placementDecisions[0]
    decision.content.equipmentSelections[0].digest = '0'.repeat(64)
    decision.digest = await contentDigest({ content: decision.content })
    await route.fulfill({ response, json: payload })
  })
  await openProject(page, fixture.project.id)
  await page.unroute(`**/api/v1/projects/${fixture.project.id}`)
  await button(page, 'Review issues').click()
  await expect(page.getByText(/placement-selection-stale: The linked Equipment selection identity, digest, target, model, or package differs/)).toBeVisible()
  await page.keyboard.press('Escape')
  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(page.getByTestId('coverage-unknown')).toHaveCount(3)
  await expect(page.getByTestId('coverage-rectangle')).toHaveCount(0)
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('generated unresolved route arithmetic remains diagnostic and blocks combined Accept without writes', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page, { generated: true, unresolved: true })
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackWrites(page)
  await openGenerated(page, fixture)
  await chooseGeneratedSynthetic(page)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
  const review = page.getByTestId('wizard-review')
  await expect(review).toContainText(/Generated subtotal.*183 mA/i)
  await expect(review).toContainText('Full route: Unavailable mA.')
  await expect(review).toContainText('full-route-current-unavailable')
  await expect(review).toContainText('Floor 1 · HS-UNRESOLVED: Complete each current and address count. Use zero only when known.')
  await expect(button(page, 'Accept placement + equipment')).toBeDisabled()
  expect(writes).toEqual([])
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})


test('known-success Accept adopts the returned Snapshot without a post-commit project GET', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await openExisting(page)
  await chooseValidScope(page, fixture)
  await chooseSynthetic(page)
  const projectReads: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'GET' && new URL(req.url()).pathname === `/api/v1/projects/${fixture.project.id}`) {
      projectReads.push(req.url())
    }
  })
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
  await button(page, 'Accept equipment').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(wizard(page)).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(projectReads).toEqual([])
})

test('a sealed wrong-family forgery with recomputed candidate and selection digests is rejected without a project write', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await openExisting(page)
  await chooseValidScope(page, fixture)
  await chooseSynthetic(page)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  let captured: { body: any; editor: string; revision: string } | undefined
  const intercepted = page.waitForRequest((item) =>
    item.method() === 'PUT' && item.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!item.postData()?.includes('"acceptanceId"'))
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    const headers = route.request().headers()
    captured = {
      body: JSON.parse(route.request().postData()!),
      editor: headers['x-studio-editor'],
      revision: headers['x-studio-revision'],
    }
    await route.abort('failed')
  }, { times: 1 })
  await button(page, 'Accept equipment').click()
  await intercepted
  await expect(wizard(page).getByRole('alert')).toContainText(/Failed to fetch|Accept failed|outcome|unknown/i)
  expect(captured).toBeTruthy()
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)

  const forged = structuredClone(captured!.body)
  const candidate = forged.equipment.candidate
  candidate.groups[0].deviceIds = [fixture.ids.wrongKind]
  forged.equipment.candidateDigest = await candidateDigest(candidate)
  const deviceIdentity = forged.equipment.selectionIdentities.find((identity: any) =>
    identity.target.kind === 'device' && identity.target.id === fixture.ids.hs1)
  deviceIdentity.target.id = fixture.ids.wrongKind
  forged.equipment.selectionIdentities = forged.equipment.selectionIdentities.filter((identity: any) =>
    identity.target.kind === 'worksheet' || identity.target.id === fixture.ids.wrongKind)

  const project = structuredClone(JSON.parse(before).project)
  const wrongFamily = project.floors[0].devices.find((device: any) => device.id === fixture.ids.wrongKind)
  wrongFamily.load.nacMa = 61
  wrongFamily.load.source = 'SYNTHETIC forged but internally sealed wrong-family load'
  const sourceDeviceSelection = forged.project.engineering.selections.find((selection: any) =>
    selection.content.target.kind === 'device' && selection.content.target.id === fixture.ids.hs1)
  sourceDeviceSelection.content.target.id = fixture.ids.wrongKind
  sourceDeviceSelection.content.appliedFields[0].previousValue = '0'
  sourceDeviceSelection.content.appliedFields[0].previousSource = 'SYNTHETIC known wrong-family zero loads'
  sourceDeviceSelection.digest = await contentDigest({ content: sourceDeviceSelection.content })
  project.engineering.selections = [
    forged.project.engineering.selections.find((selection: any) => selection.content.target.kind === 'worksheet'),
    sourceDeviceSelection,
  ]
  forged.project = project
  const response = await page.request.fetch(`${origin()}/api/v1/projects/${fixture.project.id}`, {
    method: 'PUT',
    headers: {
      origin: origin(),
      'content-type': 'application/json',
      'x-studio-editor': captured!.editor,
      'x-studio-revision': captured!.revision,
    },
    data: JSON.stringify(forged),
  })
  expect(response.status(), await response.text()).toBe(400)
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('pending Accept excludes competing actions and known success needs no project readback', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openExisting(page, 'Place devices')
  await chooseValidScope(page, fixture)
  await chooseSynthetic(page)

  const projectReads: string[] = []
  const observeRead = (req: Request) => {
    if (req.method() === 'GET' && new URL(req.url()).pathname === `/api/v1/projects/${fixture.project.id}`) {
      projectReads.push(req.url())
    }
  }
  page.on('request', observeRead)
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const requestStarted = page.waitForRequest((req) =>
    req.method() === 'PUT' && req.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!req.postData()?.includes('"acceptanceId"'))
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    await gate
    await route.continue()
  }, { times: 1 })
  await button(page, 'Accept equipment').click()
  const acceptedRequest = await requestStarted
  await expect(button(page, 'Accepting…')).toBeDisabled()
  await expect(button(page, 'Close wizard')).toBeDisabled()
  await expect(button(page, 'Reject wizard')).toBeDisabled()
  await expect(button(page, 'Back to equipment')).toBeDisabled()
  await expect(button(page, 'Undo')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(wizard(page)).toBeVisible()
  expect(writes).toHaveLength(1)

  release()
  expect((await acceptedRequest.response())!.status()).toBe(200)
  await expect(wizard(page)).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(writes).toHaveLength(1)
  expect(projectReads).toEqual([])
  page.off('request', observeRead)
})

test('generated pending Accept locks editing Undo competing actions and prohibited dismissal', async ({ page }) => {
  test.setTimeout(120000)
  const fixture = await createProject(page, { generated: true })
  await openProject(page, fixture.project.id)
  await openGenerated(page, fixture)
  await chooseGeneratedSynthetic(page)
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const requestStarted = page.waitForRequest((request) =>
    request.method() === 'PUT' && request.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!request.postData()?.includes('"placementEquipment"'))
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    await gate
    await route.continue()
  }, { times: 1 })
  await button(page, 'Accept placement + equipment').click()
  const acceptedRequest = await requestStarted
  await expect(button(page, 'Accepting…')).toBeDisabled()
  await expect(button(page, 'Close wizard')).toBeDisabled()
  await expect(button(page, 'Reject wizard')).toBeDisabled()
  await expect(button(page, 'Back to equipment')).toBeDisabled()
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(button(page, 'Equipment')).toBeDisabled()
  await expect(button(page, 'Place devices')).toBeDisabled()
  await expect(button(page, 'Coverage')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(wizard(page)).toBeVisible()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
  release()
  expect((await acceptedRequest.response())!.status()).toBe(200)
  await expect(wizard(page)).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
})

test('an unresolved unselected route member blocks full-route arithmetic and Accept without writes', async ({ page }) => {
  test.setTimeout(90000)
  const fixture = await createProject(page, { unresolved: true })
  await openProject(page, fixture.project.id)
  const writes = trackWrites(page)
  await openExisting(page)
  await chooseValidScope(page, fixture)
  await chooseSynthetic(page)
  const review = page.getByTestId('wizard-review')
  await expect(review).toContainText('Full route: Unavailable mA.')
  await expect(review).toContainText('full-route-current-unavailable')
  await expect(review).toContainText('Every current route member needs resolved NAC current; unselected members are not omitted.')
  await expect(review).toContainText('Full-route loop 1.6 Ω; drop Unavailable V; end Unavailable V; margin Unavailable V.')
  await expect(review).toContainText('Floor 1 · HS-UNRESOLVED: Complete each current and address count. Use zero only when known.')
  await expect(button(page, 'Accept equipment')).toBeDisabled()
  expect(writes).toEqual([])
  expect((await savedProject(page, fixture.project.id)).revision).toBe(2)
})

test('outcome-unknown Accept reconciles the identical draft without saving then requires explicit Accept', async ({ page }) => {
  test.setTimeout(180000)
  for (const entry of ['Place devices', 'Equipment'] as const) {
    const fixture = await createProject(page)
    await openProject(page, fixture.project.id)
    const writes = trackWrites(page)
    await openExisting(page, entry)
    await chooseValidScope(page, fixture)
    await chooseSynthetic(page)
    const review = page.getByTestId('wizard-review')
    let initialBody = ''
    await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
      initialBody = route.request().postData() ?? ''
      await route.abort('failed')
    }, { times: 1 })
    await button(page, 'Accept equipment').click()
    await expect(button(page, 'Reconcile acceptance')).toBeVisible()
    const initial = JSON.parse(initialBody)
    const acceptanceId = initial.equipment.acceptanceId as string
    await expect(review).toContainText(acceptanceId)
    await expect(button(page, 'Close wizard')).toBeDisabled()
    await expect(button(page, 'Reject wizard')).toBeDisabled()
    await expect(button(page, 'Back to equipment')).toBeDisabled()
    await expect(button(page, 'Undo')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(wizard(page)).toBeVisible()
    expect(writes).toHaveLength(1)

    const ledgerResponse = page.waitForResponse((response) =>
      response.request().method() === 'GET' &&
      response.url().endsWith(`/api/v1/projects/${fixture.project.id}/acceptances/${acceptanceId}`))
    await button(page, 'Reconcile acceptance').click()
    expect((await ledgerResponse).status()).toBe(200)
    expect(await (await ledgerResponse).json()).toEqual({ state: 'absent' })
    await expect(button(page, 'Reconcile acceptance')).toHaveCount(0)
    await expect(button(page, 'Accept equipment')).toBeEnabled()
    await expect(button(page, 'Close wizard')).toBeEnabled()
    await expect(button(page, 'Reject wizard')).toBeEnabled()
    await expect(button(page, 'Back to equipment')).toBeEnabled()
    await expect(review).toContainText(acceptanceId)
    expect(writes).toHaveLength(1)

    const committedResponse = page.waitForResponse((response) =>
      response.request().method() === 'PUT' &&
      response.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
      !!response.request().postData()?.includes('"acceptanceId"'))
    await button(page, 'Accept equipment').click()
    const committed = await committedResponse
    expect(committed.status()).toBe(200)
    expect(committed.request().postData()).toBe(initialBody)
    await expect(wizard(page)).toHaveCount(0)
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    expect(writes).toHaveLength(2)
    expect((await savedProject(page, fixture.project.id)).revision).toBe(3)
  }
})
