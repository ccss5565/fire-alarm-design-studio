import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { test, expect, confirmFactor, type Page } from './signedIn.ts'
import { installWorkflowHarness } from './workflowHarness.ts'
import { makeProject, uid } from '../shared/design.ts'
import { generatePlacement, geometryConfirmationDigest, type PlacementGenerationInput } from '../shared/placement.ts'
import { buildPlacementAcceptance } from '../shared/placementDecisions.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  sealPlacementDefinition,
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'
import { syntheticFact, syntheticModel, syntheticSource } from './fixtures/catalog.mjs'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const panel = (page: Page) => page.getByTestId('placement-panel')
const origin = () => process.env.STUDIO_TEST_URL!
const mainEnvironment = {
  url: process.env.STUDIO_TEST_URL!,
  code: process.env.STUDIO_TEST_CODE!,
  password: process.env.STUDIO_TEST_PASSWORD!,
}
let placementService: Awaited<ReturnType<typeof start>> | undefined

// This file needs its own real service so the shared administrator's catalog
// mutation budget remains independent of the other browser suites.
test.beforeAll(async () => {
  process.env.STUDIO_TEST_CODE = randomUUID()
  process.env.STUDIO_TEST_PASSWORD = randomUUID()
  placementService = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, 'placement-families.sqlite'),
    Date.now,
    process.env.STUDIO_TEST_CODE,
  )
  process.env.STUDIO_TEST_URL = placementService.url
})

test.afterAll(async () => {
  await placementService?.close()
  process.env.STUDIO_TEST_URL = mainEnvironment.url
  process.env.STUDIO_TEST_CODE = mainEnvironment.code
  process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
})

async function request(page: Page, path: string, method = 'GET', body?: unknown, editor?: string, revision?: number) {
  const response = await page.request.fetch(origin() + path, {
    method,
    headers: {
      origin: origin(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(editor ? { 'x-studio-editor': editor } : {}),
      ...(revision === undefined ? {} : { 'x-studio-revision': String(revision) }),
    },
    ...(body === undefined ? {} : { data: JSON.stringify(body) }),
  })
  return response
}

async function familyDefinition(operation: string, packageId: string) {
  if (operation === 'rectangular-smoke-grid' || operation === 'rectangular-heat-grid') {
    return syntheticPlacementDefinition({ operation, packageId })
  }
  if (operation === 'exit-adjacent-pull-station') {
    const base = await syntheticPlacementDefinition({ operation, constraints: {}, packageId })
    const source = base.sources[0]
    const fact = syntheticFact({
      id: 'synthetic-adjacency-radius',
      subjectId: 'synthetic.rectangular-room',
      fieldPath: 'adjacencyRadius',
      value: '5',
      unit: 'ft',
      source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
    })
    return sealPlacementDefinition({
      ...base,
      constraints: { adjacencyRadius: { value: '5', unit: 'ft', fact } },
    })
  }
  return syntheticPlacementDefinition({ operation, constraints: {}, packageId })
}

async function publishRules(page: Page, operation: string) {
  const packageId = `synthetic.browser.family.${operation}.${randomUUID().slice(0, 8)}`
  const definition = await familyDefinition(operation, packageId)
  const rulePackage = await syntheticPlacementPackage({
    id: packageId,
    placementDefinitions: [definition],
  })
  const imported = await request(page, '/api/v1/catalog/packages/import', 'POST', rulePackage)
  expect(imported.status()).toBe(200)
  const published = await imported.json()
  const scope = `${definition.operation}@${definition.operationVersion}`
  async function attest(gate: string, decision: string, reviewer: string) {
    const response = await request(
      page,
      `/api/v1/catalog/packages/rules/${published.id}/${published.revision}/attestations`,
      'POST',
      {
        digest: published.digest,
        reviewer,
        subjectDigest: published.digest,
        scope,
        decision,
        note: 'Synthetic software evidence only; no engineering approval or real code requirement.',
        gate,
      },
    )
    expect(response.status()).toBe(200)
    return response.json()
  }
  return {
    package: published,
    comparisons: [await attest('G3', 'reconciled', 'Synthetic source reviewer')],
    reviews: [await attest('G4', 'reviewed', 'Synthetic professional reviewer')],
  }
}

let strobeCatalogCache: Promise<unknown> | undefined

async function publishStrobeCatalog(page: Page) {
  if (!strobeCatalogCache) strobeCatalogCache = importStrobeCatalog(page)
  return strobeCatalogCache
}

async function importStrobeCatalog(page: Page) {
  const packageId = `synthetic.browser.strobe.catalog.${randomUUID().slice(0, 8)}`
  const source = syntheticSource({ packageId, applicability: ['Synthetic strobe models'] })
  const sourceDigest = await contentDigest(source)
  const ratedModel = (id: string, name: string, conditions: Record<string, string>) => {
    const facts = [syntheticFact({
      id: `${id}-coverage`,
      subjectId: id,
      fieldPath: 'coverage.visibleAreaSqFt',
      value: '900',
      unit: 'sq ft',
      conditions,
      source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    })]
    return syntheticModel({
      id, model: name, deviceClass: 'notification-appliance',
      factIds: facts.map((fact) => fact.id), facts,
    })
  }
  const unsigned = {
    kind: 'catalog',
    id: packageId,
    revision: 1,
    sources: [source],
    models: [
      ratedModel('synthetic-strobe-wall', 'Wall Strobe C', { candela: '15', mounting: 'wall' }),
      ratedModel('synthetic-hs-ceiling', 'Ceiling Horn Strobe C', { candela: '15', mounting: 'ceiling' }),
      ratedModel('synthetic-hs-lf', 'Wall Horn Strobe LF', { candela: '15', mounting: 'wall', tone: 'low-frequency-520hz' }),
    ],
    compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z',
    createdBy: 'Synthetic fixture',
    reason: 'Synthetic strobe fixture',
    rollbackOf: null,
  }
  const imported = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsigned,
    digest: await contentDigest(unsigned),
  })
  expect(imported.status()).toBe(200)
  return imported.json()
}

async function createFamilyProject(
  page: Page,
  rulePackages: Array<{ id: string; revision: number; digest: string }>,
  options: { doors?: boolean; roomless?: boolean } = {},
) {
  const session = await (await request(page, '/api/v1/session')).json()
  const actor = session.user.id as string
  const project = makeProject(`Synthetic family placement ${randomUUID().slice(0, 6)}`)
  const points = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }]
  const room = {
    id: uid(), label: 'Synthetic confirmed Room', locked: false, kind: 'Room' as const, points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z',
      confirmedBy: actor,
    },
  }
  const door = {
    id: uid(), label: 'Synthetic exit Door', locked: false, kind: 'Door' as const,
    ceilingFt: 8, note: 'Synthetic door',
    points: [{ x: 350, y: 50 }, { x: 450, y: 50 }],
  }
  project.floors[0] = {
    ...project.floors[0],
    width: 1200,
    height: 800,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: [],
    routes: options.roomless ? [] : options.doors ? [room, door] : [room],
  }
  project.engineering = {
    catalogPackages: [],
    rulePackages: rulePackages.map((pin) => ({
      packageId: pin.id, revision: pin.revision, digest: pin.digest,
    })),
    selections: [],
    calculationRuns: [],
    codeProfile: syntheticPlacementCodeProfile(),
  }
  const initial = structuredClone(project)
  delete initial.engineering
  delete initial.floors[0].routes[0]?.geometryConfirmation
  const setupEditor = randomUUID()
  let response = await request(page, `/api/v1/projects/${project.id}`, 'PUT', { revision: 0, project: initial }, setupEditor)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}/lease`, 'POST', undefined, setupEditor, 1)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}`, 'PUT', { revision: 1, project }, setupEditor)
  expect(response.status()).toBe(200)
  response = await request(page, `/api/v1/projects/${project.id}/lease`, 'DELETE', undefined, setupEditor)
  expect(response.status()).toBe(200)
  return { project, actor }
}

async function openProject(page: Page, id: string, integrated = false) {
  if (integrated) await page.goto(origin() + '/#' + id)
  else {
    await installWorkflowHarness(page)
    await page.goto(`${origin()}/__workflow-test?mode=placement&id=${encodeURIComponent(id)}`)
  }
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

async function savedProject(page: Page, id: string) {
  const response = await request(page, `/api/v1/projects/${id}`)
  expect(response.status()).toBe(200)
  return response.json()
}

async function chooseRoomAndPackage(page: Page, packageId: string) {
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
  await page.getByLabel('Reviewed rule package').selectOption({ label: `${packageId} · revision 1` })
}

test('wall strobe placement ghosts, accepts, and persists V devices across reload', async ({ page }) => {
  test.setTimeout(90000)
  const evidence = await publishRules(page, 'wall-strobe-coverage')
  await publishStrobeCatalog(page)
  const fixture = await createFamilyProject(page, [evidence.package])
  await openProject(page, fixture.project.id)
  await button(page, 'Place devices').click()
  await expect(panel(page)).toBeVisible()
  await button(page, 'Place strobes').click()
  await chooseRoomAndPackage(page, evidence.package.id)
  await page.getByLabel('Strobe model').selectOption({ label: 'Wall Strobe C · Wall · 900 sq ft' })
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await expect(panel(page)).toContainText(/1 strobe/)
  await expect(panel(page)).toContainText(/coverage 900 sq ft/i)
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(1)
  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.project.floors[0].devices[0].label).toBe('V-01')
  expect(accepted.project.floors[0].devices[0].kind).toBe('V')
  expect(accepted.project.engineering.placementDecisions).toHaveLength(1)
  const decision = accepted.project.engineering.placementDecisions[0].content
  expect(decision.family).toBe('V')
  expect(decision.operation).toBe('wall-strobe-coverage')
  expect(decision.catalogModel.modelId).toBe('synthetic-strobe-wall')
  await page.reload()
  await expect(page.getByTestId('device')).toHaveCount(1)
})

test('ceiling horn strobes ghost a coverage grid and Sleeping area restricts models', async ({ page }) => {
  test.setTimeout(90000)
  const wall = await publishRules(page, 'wall-strobe-coverage')
  const ceiling = await publishRules(page, 'ceiling-strobe-coverage')
  await publishStrobeCatalog(page)
  const fixture = await createFamilyProject(page, [wall.package, ceiling.package])
  await openProject(page, fixture.project.id)
  await button(page, 'Place devices').click()
  await button(page, 'Place horn strobes').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
  await page.getByLabel('Strobe model').selectOption({ label: 'Ceiling Horn Strobe C · Ceiling · 900 sq ft' })
  await page.getByLabel('Reviewed rule package').selectOption({ label: `${ceiling.package.id} · revision 1` })
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  await expect(panel(page)).toContainText(/2 horn strobes/)
  await button(page, 'Reject proposal').click()

  await button(page, 'Place devices').click()
  await button(page, 'Place horn strobes').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
  await page.getByLabel('Sleeping area').check()
  const options = page.getByLabel('Strobe model').locator('option')
  await expect(options).toHaveCount(2)
  await expect(options.nth(1)).toContainText('Wall Horn Strobe LF')
  await page.getByLabel('Strobe model').selectOption({ label: 'Wall Horn Strobe LF · Wall · 900 sq ft' })
  await page.getByLabel('Reviewed rule package').selectOption({ label: `${wall.package.id} · revision 1` })
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await expect(panel(page)).toContainText(/sleeping area/i)
  await button(page, 'Reject proposal').click()
})

test('pull station placement proposes door-adjacent points and accepts in Simple mode', async ({ page }) => {
  test.setTimeout(90000)
  const evidence = await publishRules(page, 'exit-adjacent-pull-station')
  const fixture = await createFamilyProject(page, [evidence.package], { doors: true })
  await openProject(page, fixture.project.id)
  await button(page, 'Simple').click()
  await button(page, 'Place devices').click()
  await button(page, 'Place pull stations').click()
  await expect(panel(page)).toContainText(/Door route/i)
  await chooseRoomAndPackage(page, evidence.package.id)
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await expect(panel(page)).toContainText(/1 pull station/)
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(1)
  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.project.floors[0].devices[0].label).toBe('F-01')
  expect(accepted.project.floors[0].devices[0].kind).toBe('F')
  const decision = accepted.project.engineering.placementDecisions[0].content
  expect(decision.family).toBe('F')
  expect(decision.operation).toBe('exit-adjacent-pull-station')
  expect(decision.exitDoors).toHaveLength(1)
})

test('coverage overlays show family extents, gaps, and unknown coverage, persist, and print', async ({ page }) => {
  test.setTimeout(90000)
  const actor = 'Synthetic administrator'
  const codeProfile = syntheticPlacementCodeProfile()
  const smokePackage = await syntheticPlacementPackage()
  const smokeEvidence = await syntheticPlacementEvidence({ package: smokePackage })
  const strobeDefinition = await familyDefinition('wall-strobe-coverage', 'synthetic.coverage.strobe.rules')
  const strobePackage = await syntheticPlacementPackage({
    id: 'synthetic.coverage.strobe.rules',
    placementDefinitions: [strobeDefinition],
  })
  const strobeEvidence = await syntheticPlacementEvidence({ package: strobePackage })
  for (const row of [...strobeEvidence.comparisons, ...strobeEvidence.reviews]) {
    row.scope = 'wall-strobe-coverage@1'
  }
  // The strobe catalog package is deliberately never published to the service:
  // its pinned model is unresolvable at render time, exercising Unknown coverage.
  const catalogSource = syntheticSource({
    packageId: 'synthetic.coverage.strobe.catalog',
    applicability: ['Synthetic strobe models'],
  })
  const catalogSourceDigest = await contentDigest(catalogSource)
  const strobeFacts = [syntheticFact({
    id: 'synthetic-coverage-strobe-rating',
    subjectId: 'synthetic-coverage-strobe',
    fieldPath: 'coverage.visibleAreaSqFt',
    value: '900',
    unit: 'sq ft',
    conditions: { candela: '15', mounting: 'wall' },
    source: { documentId: catalogSource.id, revision: catalogSource.revision, digest: catalogSourceDigest },
  })]
  const strobeModel = syntheticModel({
    id: 'synthetic-coverage-strobe',
    model: 'Wall Strobe C',
    deviceClass: 'notification-appliance',
    factIds: strobeFacts.map((fact) => fact.id),
    facts: strobeFacts,
  })
  const unsignedCatalog = {
    kind: 'catalog' as const,
    id: 'synthetic.coverage.strobe.catalog',
    revision: 1,
    sources: [catalogSource],
    models: [strobeModel],
    compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z',
    createdBy: 'Synthetic fixture',
    reason: 'Synthetic coverage fixture',
    rollbackOf: null,
  }
  const catalog = { ...unsignedCatalog, digest: await contentDigest(unsignedCatalog) }

  const project = makeProject(`Synthetic coverage overlay ${randomUUID().slice(0, 6)}`)
  const points = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }]
  const room = {
    id: uid(), label: 'Synthetic confirmed Room', locked: false, kind: 'Room' as const, points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z',
      confirmedBy: actor,
    },
  }
  project.floors[0] = {
    ...project.floors[0],
    width: 10000,
    height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: [],
    routes: [room],
  }
  project.engineering = {
    catalogPackages: [],
    rulePackages: [],
    selections: [],
    calculationRuns: [],
    codeProfile,
  }
  const smokeProposal = await generatePlacement({
    baseRevision: 2,
    floor: project.floors[0],
    room,
    evidence: smokeEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'S',
    proposalId: 'coverage-smoke',
    generatedAt: '2026-12-15T03:00:00.000Z',
    generatedBy: actor,
  })
  if (smokeProposal.kind !== 'proposal') throw new Error('Synthetic smoke coverage proposal failed')
  const smokeAcceptance = await buildPlacementAcceptance(
    project, 2, smokeProposal, actor, '2026-12-15T05:00:00.000Z')
  const strobeProposal = await generatePlacement({
    baseRevision: 3,
    floor: smokeAcceptance.project.floors[0],
    room,
    evidence: strobeEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'V',
    catalogModel: {
      package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
      modelId: strobeModel.id,
      modelRevision: strobeModel.revision,
      model: strobeModel,
    },
    proposalId: 'coverage-strobe',
    generatedAt: '2026-12-15T04:00:00.000Z',
    generatedBy: actor,
  })
  if (strobeProposal.kind !== 'proposal') throw new Error('Synthetic strobe coverage proposal failed')
  const strobeAcceptance = await buildPlacementAcceptance(
    smokeAcceptance.project, 3, strobeProposal, actor, '2026-12-15T06:00:00.000Z',
    { catalogPackage: catalog })
  expect(strobeAcceptance.project.floors[0].devices.map((device) => device.label))
    .toEqual(['S-01', 'S-02', 'V-01'])

  const imported = await request(page, '/api/v1/projects/import', 'POST', {
    project: strobeAcceptance.project,
  })
  expect(imported.status()).toBe(200)
  const importedMeta = await imported.json()

  await openProject(page, importedMeta.project.id, true)
  const smokeLayer = page.getByTestId('coverage-smoke')
  const strobeLayer = page.getByTestId('coverage-strobe')
  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(smokeLayer).toBeVisible()
  await expect(strobeLayer).toBeVisible()
  await expect(smokeLayer.locator('rect')).toHaveCount(2)
  await expect(strobeLayer.getByTestId('coverage-unknown')).toHaveCount(1)
  await expect(page.getByTestId('coverage-gap')).toHaveCount(2)
  const legend = page.getByTestId('coverage-legend')
  await expect(legend).toContainText('Smoke coverage')
  await expect(legend).toContainText('Strobe coverage')
  await expect(legend).toContainText('Unknown coverage')
  await page.emulateMedia({ media: 'print' })
  await expect(smokeLayer).toBeVisible()
  await expect(strobeLayer).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await button(page, 'Coverage').click()
  await expect(page.getByTestId('coverage-smoke')).toHaveCount(0)
  await button(page, 'Coverage').click()
  await expect(smokeLayer).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(button(page, 'Coverage')).toHaveAttribute('aria-pressed', 'true')
  await expect(smokeLayer).toBeVisible()
  await expect(strobeLayer).toBeVisible()
})

// --- Task 6: edge and failure browser coverage ---

function watchProjectPuts(page: Page) {
  const forbidden: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'PUT' && /\/api\/v1\/projects\/[^/]+(?:\/draft)?$/.test(new URL(req.url()).pathname)) {
      forbidden.push(req.url())
    }
  })
  return forbidden
}

async function offlineRoomProject(name: string, actor: string, options: { doors?: boolean } = {}) {
  const codeProfile = syntheticPlacementCodeProfile()
  const project = makeProject(name)
  const points = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }]
  const room = {
    id: uid(), label: 'Synthetic confirmed Room', locked: false, kind: 'Room' as const, points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z',
      confirmedBy: actor,
    },
  }
  const door = {
    id: uid(), label: 'Synthetic exit Door', locked: false, kind: 'Door' as const,
    ceilingFt: 8, note: 'Synthetic door',
    points: [{ x: 350, y: 50 }, { x: 450, y: 50 }],
  }
  project.floors[0] = {
    ...project.floors[0],
    width: 10000,
    height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: [],
    routes: options.doors ? [room, door] : [room],
  }
  project.engineering = {
    catalogPackages: [],
    rulePackages: [],
    selections: [],
    calculationRuns: [],
    codeProfile,
  }
  return { project, room, codeProfile }
}

async function offlineWallStrobeEvidence(packageId: string) {
  const definition = await familyDefinition('wall-strobe-coverage', packageId)
  const rulePackage = await syntheticPlacementPackage({ id: packageId, placementDefinitions: [definition] })
  const evidence = await syntheticPlacementEvidence({ package: rulePackage })
  for (const row of [...evidence.comparisons, ...evidence.reviews]) {
    row.scope = 'wall-strobe-coverage@1'
  }
  return evidence
}

async function offlinePullEvidence(packageId: string) {
  const definition = await familyDefinition('exit-adjacent-pull-station', packageId)
  const rulePackage = await syntheticPlacementPackage({ id: packageId, placementDefinitions: [definition] })
  const evidence = await syntheticPlacementEvidence({ package: rulePackage })
  for (const row of [...evidence.comparisons, ...evidence.reviews]) {
    row.scope = 'exit-adjacent-pull-station@1'
  }
  return evidence
}

function ratedStrobeModel(source: { id: string; revision: string }, sourceDigest: string,
  id: string, name: string, conditions: Record<string, string>) {
  const facts = [syntheticFact({
    id: `${id}-coverage`,
    subjectId: id,
    fieldPath: 'coverage.visibleAreaSqFt',
    value: '900',
    unit: 'sq ft',
    conditions,
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
  })]
  return syntheticModel({
    id, model: name, deviceClass: 'notification-appliance',
    factIds: facts.map((fact) => fact.id), facts,
  })
}

test('unrated, mounting-mismatched, and standard-tone strobe models are blocked before any save', async ({ page }) => {
  test.setTimeout(120000)
  const actor = 'Synthetic administrator'
  const { project, room, codeProfile } = await offlineRoomProject(
    `Synthetic edge guards ${randomUUID().slice(0, 6)}`, actor)
  const wallEvidence = await offlineWallStrobeEvidence('synthetic.edge.wall.rules')

  const edgeSource = syntheticSource({ packageId: 'synthetic.edge.catalog', applicability: ['Synthetic strobe models'] })
  const edgeSourceDigest = await contentDigest(edgeSource)
  const unratedModel = syntheticModel({
    id: 'synthetic-edge-unrated', model: 'Unrated Strobe', deviceClass: 'notification-appliance',
    factIds: [], facts: [],
  })
  const ceilingModel = ratedStrobeModel(edgeSource, edgeSourceDigest,
    'synthetic-edge-ceiling', 'Ceiling Strobe C', { candela: '15', mounting: 'ceiling' })
  const unsignedEdgeCatalog = {
    kind: 'catalog' as const, id: 'synthetic.edge.catalog', revision: 1,
    sources: [edgeSource], models: [unratedModel, ceilingModel], compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z', createdBy: 'Synthetic fixture',
    reason: 'Synthetic edge fixture', rollbackOf: null,
  }
  const edgeCatalog = { ...unsignedEdgeCatalog, digest: await contentDigest(unsignedEdgeCatalog) }

  const standardCatalogId = `synthetic.edge.standard.catalog.${randomUUID().slice(0, 8)}`
  const standardSource = syntheticSource({ packageId: standardCatalogId, applicability: ['Synthetic strobe models'] })
  const standardSourceDigest = await contentDigest(standardSource)
  const standardToneModel = ratedStrobeModel(standardSource, standardSourceDigest,
    'synthetic-edge-standard', 'Wall Horn Strobe S', { candela: '15', mounting: 'wall', tone: 'continuous' })
  const unsignedStandardCatalog = {
    kind: 'catalog' as const, id: standardCatalogId, revision: 1,
    sources: [standardSource], models: [standardToneModel], compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z', createdBy: 'Synthetic fixture',
    reason: 'Synthetic standard-tone fixture', rollbackOf: null,
  }
  const standardCatalog = { ...unsignedStandardCatalog, digest: await contentDigest(unsignedStandardCatalog) }

  const pin = (catalog: typeof edgeCatalog, model: typeof unratedModel) => ({
    package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
    modelId: model.id,
    modelRevision: model.revision,
    model,
  })
  const baseInput: PlacementGenerationInput = {
    baseRevision: 2,
    floor: project.floors[0],
    room,
    evidence: wallEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'V',
    proposalId: 'edge-guard',
    generatedAt: '2026-12-15T03:00:00.000Z',
    generatedBy: actor,
  }
  const failureCode = async (overrides: Partial<PlacementGenerationInput>) => {
    const result = await generatePlacement({ ...baseInput, ...overrides })
    return result.kind === 'failure' ? result.findings[0]?.code ?? '' : ''
  }
  expect(await failureCode({ catalogModel: pin(edgeCatalog, unratedModel) }))
    .toBe('placement-coverage-rating-missing')
  expect(await failureCode({ catalogModel: pin(edgeCatalog, ceilingModel) }))
    .toBe('placement-mounting-mismatch')
  expect(await failureCode({ family: 'HS', sleepingArea: true, catalogModel: pin(standardCatalog, standardToneModel) }))
    .toBe('placement-low-frequency-required')

  // Browser behavior needs a service whose catalog starts empty; the shared
  // service already has the rated fixture catalog from the earlier tests.
  const savedEnvironment = {
    url: process.env.STUDIO_TEST_URL!,
    code: process.env.STUDIO_TEST_CODE!,
    password: process.env.STUDIO_TEST_PASSWORD!,
  }
  const isolatedCode = randomUUID()
  const isolatedName = `placement-edge-${randomUUID().slice(0, 8)}`
  const isolated = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, `${isolatedName}.sqlite`),
    Date.now,
    isolatedCode,
    undefined,
    // The catalog store defaults to a shared file beside the project database;
    // this scenario needs a service whose catalog starts genuinely empty.
    join(process.env.STUDIO_TEST_FOLDER!, `${isolatedName}.catalog.sqlite`),
  )
  try {
    process.env.STUDIO_TEST_URL = isolated.url
    process.env.STUDIO_TEST_CODE = isolatedCode
    process.env.STUDIO_TEST_PASSWORD = randomUUID()
    await page.goto(isolated.url)
    await page.getByLabel('Setup code').fill(isolatedCode)
    await page.getByLabel('Username').fill('StudioAdmin')
    await page.getByLabel('Password', { exact: true }).fill(process.env.STUDIO_TEST_PASSWORD)
    await page.getByLabel('Confirm password').fill(process.env.STUDIO_TEST_PASSWORD)
    await page.getByRole('button', { name: 'Create administrator', exact: true }).click()
    await confirmFactor(page, true)
    await expect(page.getByRole('button', { name: 'New project' })).toBeEnabled()

    const evidence = await publishRules(page, 'wall-strobe-coverage')
    const fixture = await createFamilyProject(page, [evidence.package])
    await openProject(page, fixture.project.id)
    const forbidden = watchProjectPuts(page)

    // No rated catalog model installed: picker stays empty, generation cannot start.
    await button(page, 'Place devices').click()
    await button(page, 'Place strobes').click()
    await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
    await expect(page.getByLabel('Strobe model').locator('option')).toHaveCount(1)
    await expect(panel(page)).toContainText(/No installed catalog model with a verified visible coverage rating/)
    await expect(button(page, 'Review proposal')).toBeDisabled()
    await expect(page.getByTestId('placement-ghost')).toHaveCount(0)

    // A rated model exists, but none documents a low-frequency tone: the
    // sleeping-area requirement must surface as a blocking finding in the panel.
    const importedCatalog = await request(page, '/api/v1/catalog/packages/import', 'POST', standardCatalog)
    expect(importedCatalog.status()).toBe(200)
    await page.reload()
    await expect(page.getByTestId('sheet')).toBeVisible()
    await button(page, 'Place devices').click()
    await button(page, 'Place horn strobes').click()
    await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
    const options = page.getByLabel('Strobe model').locator('option')
    await expect(options).toHaveCount(2)
    await page.getByLabel('Sleeping area').check()
    await expect(options).toHaveCount(1)
    await expect(page.getByTestId('placement-findings')).toContainText('placement-low-frequency-required')
    await expect(button(page, 'Review proposal')).toBeDisabled()
    await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
    expect(forbidden).toEqual([])
  } finally {
    process.env.STUDIO_TEST_URL = savedEnvironment.url
    process.env.STUDIO_TEST_CODE = savedEnvironment.code
    process.env.STUDIO_TEST_PASSWORD = savedEnvironment.password
    await isolated.close()
  }
})

test('pull station placement without a Door route shows the blocking finding and saves nothing', async ({ page }) => {
  test.setTimeout(90000)
  const evidence = await publishRules(page, 'exit-adjacent-pull-station')
  const fixture = await createFamilyProject(page, [evidence.package])
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const forbidden = watchProjectPuts(page)
  await button(page, 'Place devices').click()
  await button(page, 'Place pull stations').click()
  await chooseRoomAndPackage(page, evidence.package.id)
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-findings')).toContainText('placement-exit-unmarked')
  await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
  await expect(button(page, 'Accept placement')).toHaveCount(0)
  await button(page, 'Reject proposal').click()
  await expect(panel(page)).toHaveCount(0)
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
  expect(forbidden).toEqual([])
})

test('rejecting strobe and pull proposals is byte stable and issues no project writes', async ({ page }) => {
  test.setTimeout(90000)
  const wall = await publishRules(page, 'wall-strobe-coverage')
  const pull = await publishRules(page, 'exit-adjacent-pull-station')
  await publishStrobeCatalog(page)
  const strobeFixture = await createFamilyProject(page, [wall.package])
  const pullFixture = await createFamilyProject(page, [pull.package], { doors: true })
  const forbidden = watchProjectPuts(page)

  await openProject(page, strobeFixture.project.id)
  const strobeBefore = JSON.stringify(await savedProject(page, strobeFixture.project.id))
  await button(page, 'Place devices').click()
  await button(page, 'Place strobes').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
  await page.getByLabel('Strobe model').selectOption({ label: 'Wall Strobe C · Wall · 900 sq ft' })
  await page.getByLabel('Reviewed rule package').selectOption({ label: `${wall.package.id} · revision 1` })
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await button(page, 'Reject proposal').click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
  expect(JSON.stringify(await savedProject(page, strobeFixture.project.id))).toBe(strobeBefore)

  await openProject(page, pullFixture.project.id)
  const pullBefore = JSON.stringify(await savedProject(page, pullFixture.project.id))
  await button(page, 'Place devices').click()
  await button(page, 'Place pull stations').click()
  await chooseRoomAndPackage(page, pull.package.id)
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await button(page, 'Reject proposal').click()
  await expect(panel(page)).toHaveCount(0)
  expect(JSON.stringify(await savedProject(page, pullFixture.project.id))).toBe(pullBefore)
  expect(forbidden).toEqual([])
})

test('heat grid accept seals the moved point as a recorded modification', async ({ page }) => {
  test.setTimeout(90000)
  const evidence = await publishRules(page, 'rectangular-heat-grid')
  const fixture = await createFamilyProject(page, [evidence.package])
  await openProject(page, fixture.project.id)
  await button(page, 'Place devices').click()
  await button(page, 'Place heat detectors').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
  await page.getByLabel('Ceiling condition').selectOption({ label: 'Flat, smooth, unobstructed' })
  await page.getByLabel('Reviewed rule package').selectOption({ label: `${evidence.package.id} · revision 1` })
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  await expect(panel(page)).toContainText(/2 detectors/)
  await button(page, 'Move detectors').click()
  // Calibrate the drag against the rendered ghost spacing (200 plan px between
  // the two points) so the move lands at 17 plan px = 1.7 ft at any zoom.
  const firstBox = await page.getByTestId('placement-ghost').nth(0).boundingBox()
  const secondBox = await page.getByTestId('placement-ghost').nth(1).boundingBox()
  expect(firstBox).not.toBeNull()
  expect(secondBox).not.toBeNull()
  const planPixelsPerScreenPixel = 200 / (secondBox!.x - firstBox!.x)
  const dx = 17 / planPixelsPerScreenPixel
  const center = { x: firstBox!.x + firstBox!.width / 2, y: firstBox!.y + firstBox!.height / 2 }
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + dx, center.y, { steps: 8 })
  await page.mouse.up()
  await expect(panel(page)).toContainText(/Moved point-1/)
  await expect(button(page, 'Accept placement')).toBeEnabled()
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(2)
  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.project.floors[0].devices.map((device: { label: string }) => device.label)).toEqual(['H-01', 'H-02'])
  expect(accepted.project.engineering.placementDecisions).toHaveLength(1)
  const decision = accepted.project.engineering.placementDecisions[0].content
  expect(decision.family).toBe('H')
  expect(decision.operation).toBe('rectangular-heat-grid')
  // Each pointermove of the drag seals as its own modification step.
  expect(decision.modifications.length).toBeGreaterThan(0)
  const lastModification = decision.modifications[decision.modifications.length - 1]
  expect(lastModification.action).toBe('move')
  expect(lastModification.proposalPointId).toBe('point-1')
  expect(lastModification.actor).toBe(fixture.actor)
})

test('read-only user sees coverage overlays and can inspect through the shared wizard', async ({ page }) => {
  test.setTimeout(120000)
  const actor = 'Synthetic administrator'
  const { project, room, codeProfile } = await offlineRoomProject(
    `Synthetic read only placement ${randomUUID().slice(0, 6)}`, actor)
  const smokePackage = await syntheticPlacementPackage()
  const smokeEvidence = await syntheticPlacementEvidence({ package: smokePackage })
  const proposal = await generatePlacement({
    baseRevision: 2,
    floor: project.floors[0],
    room,
    evidence: smokeEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'S',
    proposalId: 'readonly-smoke',
    generatedAt: '2026-12-15T03:00:00.000Z',
    generatedBy: actor,
  })
  if (proposal.kind !== 'proposal') throw new Error('Synthetic smoke proposal failed')
  const acceptance = await buildPlacementAcceptance(project, 2, proposal, actor, '2026-12-15T05:00:00.000Z')
  const imported = await request(page, '/api/v1/projects/import', 'POST', { project: acceptance.project })
  expect(imported.status()).toBe(200)
  const importedMeta = await imported.json()
  const id = importedMeta.project.id as string

  const username = 'Viewer' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const created = await page.request.post(origin() + '/api/v1/accounts', {
    headers: { origin: origin(), 'content-type': 'application/json' },
    data: { username, password, role: 'User', create: false, edit: false },
  })
  expect(created.status()).toBe(201)
  const accounts = await (await page.request.get(origin() + '/api/v1/accounts')).json()
  const account = accounts.find((entry: { username: string }) => entry.username === username)
  const access = await page.request.fetch(origin() + '/api/v1/access', {
    method: 'POST',
    headers: { origin: origin(), 'content-type': 'application/json' },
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
  await expect(button(page, 'Place devices')).toBeEnabled()
  await button(page, 'Place devices').click()
  await expect(page.getByTestId('equipment-wizard')).toBeVisible()
  await button(page, 'Close wizard').click()
  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('coverage-smoke')).toBeVisible()
  await expect(page.getByTestId('coverage-smoke').locator('rect')).toHaveCount(2)
})

test('exported backup re-imports every family decision and replays with zero placement findings', async ({ page }) => {
  test.setTimeout(120000)
  const actor = 'Synthetic administrator'
  const { project, room, codeProfile } = await offlineRoomProject(
    `Synthetic export replay ${randomUUID().slice(0, 6)}`, actor, { doors: true })
  const smokePackage = await syntheticPlacementPackage()
  const smokeEvidence = await syntheticPlacementEvidence({ package: smokePackage })
  const wallEvidence = await offlineWallStrobeEvidence('synthetic.export.wall.rules')
  const pullEvidence = await offlinePullEvidence('synthetic.export.pull.rules')

  const strobeSource = syntheticSource({
    packageId: 'synthetic.export.strobe.catalog',
    applicability: ['Synthetic strobe models'],
  })
  const strobeSourceDigest = await contentDigest(strobeSource)
  const strobeModel = ratedStrobeModel(strobeSource, strobeSourceDigest,
    'synthetic-export-strobe', 'Wall Strobe C', { candela: '15', mounting: 'wall' })
  const unsignedCatalog = {
    kind: 'catalog' as const, id: 'synthetic.export.strobe.catalog', revision: 1,
    sources: [strobeSource], models: [strobeModel], compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z', createdBy: 'Synthetic fixture',
    reason: 'Synthetic export fixture', rollbackOf: null,
  }
  const catalog = { ...unsignedCatalog, digest: await contentDigest(unsignedCatalog) }

  const smokeProposal = await generatePlacement({
    baseRevision: 2,
    floor: project.floors[0],
    room,
    evidence: smokeEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'S',
    proposalId: 'export-smoke',
    generatedAt: '2026-12-15T03:00:00.000Z',
    generatedBy: actor,
  })
  if (smokeProposal.kind !== 'proposal') throw new Error('Synthetic smoke proposal failed')
  const smokeAcceptance = await buildPlacementAcceptance(
    project, 2, smokeProposal, actor, '2026-12-15T05:00:00.000Z')
  const strobeProposal = await generatePlacement({
    baseRevision: 3,
    floor: smokeAcceptance.project.floors[0],
    room,
    evidence: wallEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'V',
    catalogModel: {
      package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
      modelId: strobeModel.id,
      modelRevision: strobeModel.revision,
      model: strobeModel,
    },
    proposalId: 'export-strobe',
    generatedAt: '2026-12-15T04:00:00.000Z',
    generatedBy: actor,
  })
  if (strobeProposal.kind !== 'proposal') throw new Error('Synthetic strobe proposal failed')
  const strobeAcceptance = await buildPlacementAcceptance(
    smokeAcceptance.project, 3, strobeProposal, actor, '2026-12-15T06:00:00.000Z',
    { catalogPackage: catalog })
  const pullProposal = await generatePlacement({
    baseRevision: 4,
    floor: strobeAcceptance.project.floors[0],
    room,
    evidence: pullEvidence,
    codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'F',
    proposalId: 'export-pull',
    generatedAt: '2026-12-15T04:30:00.000Z',
    generatedBy: actor,
  })
  if (pullProposal.kind !== 'proposal') throw new Error('Synthetic pull proposal failed')
  const pullAcceptance = await buildPlacementAcceptance(
    strobeAcceptance.project, 4, pullProposal, actor, '2026-12-15T07:00:00.000Z')
  expect(pullAcceptance.project.floors[0].devices.map((device) => device.label))
    .toEqual(['S-01', 'S-02', 'V-01', 'F-01'])

  const imported = await request(page, '/api/v1/projects/import', 'POST', { project: pullAcceptance.project })
  expect(imported.status()).toBe(200)
  const firstMeta = await imported.json()

  await openProject(page, firstMeta.project.id, true)
  await button(page, 'Review issues').click()
  await expect(page.getByText('Placement integrity finding')).toHaveCount(0)
  await expect(page.getByText('Placement finding', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  const downloadPromise = page.waitForEvent('download')
  await button(page, 'Export').click()
  await button(page, 'Project backup').click()
  const backup = await downloadPromise
  const exported = JSON.parse(await readFile((await backup.path())!, 'utf8'))
  const reimported = await request(page, '/api/v1/projects/import', 'POST', { project: exported })
  expect(reimported.status()).toBe(200)
  const secondMeta = await reimported.json()

  await openProject(page, secondMeta.project.id, true)
  await expect(page.getByTestId('device')).toHaveCount(4)
  const stored = await savedProject(page, secondMeta.project.id)
  expect(stored.project.engineering.placementDecisions).toHaveLength(3)
  expect(stored.project.engineering.placementDecisions.map(
    (envelope: { content: { family: string } }) => envelope.content.family)).toEqual(['S', 'V', 'F'])
  await button(page, 'Review issues').click()
  await expect(page.getByText('Placement integrity finding')).toHaveCount(0)
  await expect(page.getByText('Placement finding', { exact: true })).toHaveCount(0)
})

test('a dimension-entered room reaches an accepted smoke proposal without tracing', async ({ page }) => {
  test.setTimeout(90000)
  const rules = await publishRules(page, 'rectangular-smoke-grid')
  // Recorded deviation: the code profile comes from the fixture project — pre-production
  // placement requires a resolved project code profile, which has no adoption UI yet.
  // Project creation and UI calibration are covered in workspace.spec.ts.
  const fixture = await createFamilyProject(page, [rules.package], { roomless: true })
  await openProject(page, fixture.project.id, true)
  await button(page, 'Add room').click()
  await page.getByLabel('Width (feet)').fill('30')
  await page.getByLabel('Depth (feet)').fill('20')
  await button(page, 'Create room').click()
  await expect(page.getByTestId('route')).toHaveCount(1)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await openProject(page, fixture.project.id)
  await button(page, 'Place devices').click()
  await expect(panel(page)).toBeVisible()
  await button(page, 'Place smoke detectors').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Room-1' })
  await button(page, 'Confirm room geometry').click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await button(page, 'Place devices').click()
  await button(page, 'Place smoke detectors').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Room-1' })
  await page.getByLabel('Ceiling condition').selectOption('flat-smooth-unobstructed')
  await page.getByLabel('Reviewed rule package').selectOption(
    `${rules.package.id}:${rules.package.revision}:${rules.package.digest}`)
  await button(page, 'Review proposal').click()
  await expect(page.getByTestId('placement-ghost').first()).toBeVisible()
  await button(page, 'Accept placement').click()
  await expect(page.getByTestId('device').first()).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  expect(await page.getByTestId('device').count()).toBeGreaterThan(0)
})
