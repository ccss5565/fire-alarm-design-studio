import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { test, expect, type Page } from './signedIn.ts'
import { makeProject, uid } from '../shared/design.ts'
import { geometryConfirmationDigest } from '../shared/placement.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  sealPlacementDefinition,
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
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
  options: { doors?: boolean } = {},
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
    width: 10000,
    height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: [],
    routes: options.doors ? [room, door] : [room],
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

async function openProject(page: Page, id: string) {
  await page.goto('/#' + id)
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
