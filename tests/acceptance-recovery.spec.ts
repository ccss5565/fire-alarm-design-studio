import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { AcceptanceLedger, acceptanceIntentDigest } from '../server/acceptanceLedger.ts'
import { expect, test, type Page } from './signedIn.ts'
import { contentDigest } from '../shared/canonical.ts'
import { makeProject, uid, type Project } from '../shared/design.ts'
import { geometryConfirmationDigest } from '../shared/placement.ts'
import {
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticHs30,
  syntheticM7Source,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const wizard = (page: Page) => page.getByTestId('equipment-wizard')
const origin = () => process.env.STUDIO_TEST_URL!
const mainEnvironment = {
  url: process.env.STUDIO_TEST_URL!,
  code: process.env.STUDIO_TEST_CODE!,
  password: process.env.STUDIO_TEST_PASSWORD!,
}
const databasePath = () => join(process.env.STUDIO_TEST_FOLDER!, 'acceptance-recovery.sqlite')
const catalogPath = () => join(process.env.STUDIO_TEST_FOLDER!, 'acceptance-recovery.catalog.sqlite')
let service: Awaited<ReturnType<typeof start>> | undefined
let port = 0
let seeded = false
let catalogPin: { packageId: string; revision: number; digest: string }
let rulePin: { packageId: string; revision: number; digest: string }

test.beforeAll(async () => {
  process.env.STUDIO_TEST_CODE = randomUUID()
  process.env.STUDIO_TEST_PASSWORD = randomUUID()
  service = await start(0, databasePath(), Date.now, process.env.STUDIO_TEST_CODE, undefined, catalogPath())
  port = Number(new URL(service.url).port)
  process.env.STUDIO_TEST_URL = service.url
})

test.afterAll(async () => {
  await service?.close()
  process.env.STUDIO_TEST_URL = mainEnvironment.url
  process.env.STUDIO_TEST_CODE = mainEnvironment.code
  process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
})

async function restartService(page: Page) {
  await service?.close()
  service = await start(port, databasePath(), Date.now, process.env.STUDIO_TEST_CODE, undefined, catalogPath())
  process.env.STUDIO_TEST_URL = service.url
  // Sessions are deliberately in-memory. Reauthenticate the same synthetic account
  // through the request context without navigating away from the retained draft.
  expect((await request(page, '/api/v1/session')).status()).toBe(200)
  const login = await request(page, '/api/v1/login', 'POST', {
    username: 'StudioAdmin', password: process.env.STUDIO_TEST_PASSWORD,
  })
  expect(login.status(), await login.text()).toBe(202)
  const challenge = await login.json()
  const scratch = join(process.env.STUDIO_TEST_FOLDER!, `fixture-${port}.tmp`)
  const codes = JSON.parse(readFileSync(scratch, 'utf8')) as string[]
  const factor = codes.shift()
  expect(factor).toBeTruthy()
  writeFileSync(scratch, JSON.stringify(codes), { mode: 0o600 })
  const verified = await request(page, '/api/v1/factor', 'POST', { ticket: challenge.ticket, factor })
  expect(verified.status(), await verified.text()).toBe(200)
}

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

async function seed(page: Page) {
  if (seeded) return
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
      const { digest: _oldDigest, ...unsigned } = configuration
      configuration.digest = await contentDigest(unsigned)
    }
    return updated
  }
  const panel = await updateModel(syntheticPanel)
  for (const fact of panel.facts) fact.verifier = 'Synthetic Reviewer B'
  const unsignedCatalog = {
    ...structuredClone(syntheticCatalogPackage),
    sources: [source],
    models: [panel, await updateModel(syntheticHs15, '400'), await updateModel(syntheticHs30, '784')],
    compatibility: structuredClone(syntheticCatalogPackage.compatibility),
  }
  const { digest: _oldCatalogDigest, ...catalogContent } = unsignedCatalog
  const catalog = await request(page, '/api/v1/catalog/packages/import', 'POST', {
    ...unsignedCatalog, digest: await contentDigest(catalogContent),
  })
  expect(catalog.status(), await catalog.text()).toBe(200)
  const publishedCatalog = await catalog.json()
  catalogPin = {
    packageId: publishedCatalog.id, revision: publishedCatalog.revision, digest: publishedCatalog.digest,
  }

  const definition = await syntheticPlacementDefinition({
    operation: 'wall-strobe-coverage', constraints: {}, packageId: 'synthetic.m7.recovery.placement',
  })
  const rules = await syntheticPlacementPackage({
    id: 'synthetic.m7.recovery.placement', placementDefinitions: [definition],
  })
  const imported = await request(page, '/api/v1/catalog/packages/import', 'POST', rules)
  expect(imported.status(), await imported.text()).toBe(200)
  const publishedRules = await imported.json()
  for (const [gate, decision, reviewer] of [
    ['G3', 'reconciled', 'Synthetic source reviewer'],
    ['G4', 'reviewed', 'Synthetic professional reviewer'],
  ]) {
    const attested = await request(
      page,
      `/api/v1/catalog/packages/rules/${publishedRules.id}/${publishedRules.revision}/attestations`,
      'POST',
      {
        digest: publishedRules.digest, reviewer, subjectDigest: publishedRules.digest,
        scope: 'wall-strobe-coverage@1', decision, gate,
        note: 'Synthetic recovery evidence only; no engineering approval or real code requirement.',
      },
    )
    expect(attested.status(), await attested.text()).toBe(200)
  }
  rulePin = { packageId: publishedRules.id, revision: publishedRules.revision, digest: publishedRules.digest }
  seeded = true
}

type Fixture = {
  project: Project
  ids: { floor: string; nac: string; room: string; hs1: string; hs2: string }
}

async function createProject(page: Page, generated: boolean): Promise<Fixture> {
  await seed(page)
  const actor = (await (await request(page, '/api/v1/session')).json()).user.id as string
  const project = makeProject(`SYNTHETIC recovery ${randomUUID().slice(0, 8)}`)
  const floor = project.floors[0]
  const ids = { floor: floor.id, nac: uid(), room: uid(), hs1: uid(), hs2: uid() }
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true }
  floor.routes = [{
    id: ids.nac, label: 'SYNTHETIC recovery NAC', kind: 'NAC', locked: false,
    points: [{ x: 0, y: 0 }, { x: 1000, y: 0 }],
    circuit: {
      source: 'SYNTHETIC recovery route · Rev 1', wire: 'SYNTHETIC pair', ampacity: 3000,
      limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  }]
  if (generated) {
    const points = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 300 }, { x: 0, y: 300 }]
    floor.routes.push({
      id: ids.room, label: 'SYNTHETIC recovery Room', kind: 'Room', locked: false, points,
      geometryConfirmation: {
        polygonDigest: await geometryConfirmationDigest(points),
        confirmedAt: '2026-12-19T02:00:00.000Z', confirmedBy: actor,
      },
    })
  }
  floor.devices = [ids.hs1, ids.hs2].map((id, index) => ({
    id, label: `HS-0${index + 1}`, kind: 'HS' as const,
    at: { x: 180 + index * 90, y: 160 }, angle: 0, locked: false,
    load: {
      standby: 1, alarm: 2, aux: 0, other: 0, nacMa: 30, slcMa: 0, addresses: 0,
      nac: ids.nac, source: `SYNTHETIC existing HS-0${index + 1} load · Rev 1`,
    },
  }))
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50, hours: 24, minutes: 10,
    factor: 1.2, battery: 20, charger: 25, supplyLimit: 10000, auxLimit: 100,
    source: 'SYNTHETIC recovery worksheet · Rev 1',
  }
  project.engineering = {
    catalogPackages: [catalogPin], rulePackages: generated ? [rulePin] : [],
    selections: [], calculationRuns: [],
    ...(generated ? { codeProfile: syntheticPlacementCodeProfile() } : {}),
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

function trackProjectPuts(page: Page, id: string) {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'PUT' && new URL(request.url()).pathname === `/api/v1/projects/${id}`) {
      writes.push(request.postData() ?? '')
    }
  })
  return writes
}

async function chooseSynthetic(page: Page) {
  const select = async (label: string, expression: RegExp) => {
    const input = page.getByLabel(label, { exact: true })
    const option = input.locator('option').filter({ hasText: expression })
    await expect(option).toHaveCount(1)
    await input.selectOption((await option.getAttribute('value'))!)
  }
  await select('Panel model', /SYNTHETIC PANEL A/)
  await select('Appliance model', /SYNTHETIC HS 15/)
  await button(page, 'Continue to configuration').click()
  await page.getByRole('button', { name: /Use SYNTHETIC HS 15 cd/ }).click()
  await button(page, 'Review equipment').click()
  await expect(page.getByTestId('wizard-review')).toBeVisible()
}

async function stage(page: Page, fixture: Fixture, generated: boolean) {
  await openProject(page, fixture.project.id)
  await button(page, generated ? 'Place devices' : 'Equipment').click()
  await expect(wizard(page)).toBeVisible()
  if (generated) {
    await button(page, 'Generated Room').click()
    await wizard(page).getByLabel('Generated Room scope', { exact: true }).selectOption(fixture.ids.room)
    await wizard(page).getByLabel('Generated NAC route', { exact: true }).selectOption(fixture.ids.nac)
  } else {
    await page.getByLabel('Target HS-01', { exact: true }).check()
    await page.getByLabel('Target HS-02', { exact: true }).check()
    await wizard(page).getByLabel('NAC route', { exact: true }).selectOption(fixture.ids.nac)
  }
  await button(page, 'Continue to equipment').click()
  await chooseSynthetic(page)
}

for (const generated of [false, true]) {
  const kind = generated ? 'generated' : 'existing'
  test(`${kind} commit-then-dropped response reconciles after service restart with exactly one PUT`, async ({ page }) => {
    test.setTimeout(180000)
    const fixture = await createProject(page, generated)
    await stage(page, fixture, generated)
    const writes = trackProjectPuts(page, fixture.project.id)
    let committedStatus = 0
    await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
      if (route.request().method() !== 'PUT') return route.continue()
      const response = await route.fetch()
      committedStatus = response.status()
      await route.abort('failed')
    }, { times: 1 })
    await button(page, generated ? 'Accept placement + equipment' : 'Accept equipment').click()
    await expect(button(page, 'Reconcile acceptance')).toBeVisible()
    await expect(button(page, 'Undo')).toBeDisabled()
    await expect(button(page, 'Close wizard')).toBeDisabled()
    await expect(button(page, 'Back to equipment')).toBeDisabled()
    expect(committedStatus).toBe(200)
    expect(writes).toHaveLength(1)
    const command = JSON.parse(writes[0])
    const acceptanceId = (generated ? command.placementEquipment : command.equipment).acceptanceId as string
    const committed = await savedProject(page, fixture.project.id)
    expect(committed.revision).toBe(3)
    await page.waitForTimeout(300)
    expect(writes).toHaveLength(1)

    await restartService(page)
    const ledger = page.waitForResponse((response) =>
      response.request().method() === 'GET' &&
      response.url().endsWith(`/api/v1/projects/${fixture.project.id}/acceptances/${acceptanceId}`))
    await button(page, 'Reconcile acceptance').click()
    expect((await ledger).status()).toBe(200)
    await expect(wizard(page)).toHaveCount(0)
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    expect(writes).toHaveLength(1)
    expect(await savedProject(page, fixture.project.id)).toEqual(committed)

    await openProject(page, fixture.project.id)
    expect(await savedProject(page, fixture.project.id)).toEqual(committed)
    const history = await (await request(page, `/api/v1/projects/${fixture.project.id}/history`)).json()
    expect(history.map((entry: any) => entry.revision)).toEqual([3, 2, 1])
    const devices = committed.project.floors[0].devices
    expect(new Set(devices.map((device: any) => device.id)).size).toBe(devices.length)
    expect(devices).toHaveLength(generated ? 5 : 2)
    expect(committed.project.engineering.selections).toHaveLength(generated ? 4 : 3)
    expect(committed.project.engineering.placementDecisions ?? []).toHaveLength(generated ? 1 : 0)
  })
}

for (const generated of [false, true]) {
  const kind = generated ? 'generated' : 'existing'
  const acceptanceKind = generated ? 'placementEquipment' : 'equipment'
  const acceptLabel = generated ? 'Accept placement + equipment' : 'Accept equipment'
  for (const recovered of ['absent', 'retryable'] as const) {
    test(`${kind} ${recovered} restart reconciliation requires an explicit byte-identical same-ID retry`, async ({ page }) => {
      test.setTimeout(180000)
      const fixture = await createProject(page, generated)
      await stage(page, fixture, generated)
      const before = await savedProject(page, fixture.project.id)
      const writes = trackProjectPuts(page, fixture.project.id)
      await page.route(`**/api/v1/projects/${fixture.project.id}`, (route) =>
        route.request().method() === 'PUT' ? route.abort('failed') : route.continue(), { times: 1 })
      await button(page, acceptLabel).click()
      await expect(button(page, 'Reconcile acceptance')).toBeVisible()
      expect(writes).toHaveLength(1)
      expect(await savedProject(page, fixture.project.id)).toEqual(before)
      const command = JSON.parse(writes[0])
      const intent = command[acceptanceKind]
      if (recovered === 'retryable') {
        const db = new DatabaseSync(databasePath())
        try {
          db.prepare('ATTACH DATABASE ? AS identity').run(databasePath() + '.accounts.sqlite')
          const ledger = new AcceptanceLedger(db)
          expect(ledger.begin({
            projectId: fixture.project.id,
            acceptanceId: intent.acceptanceId,
            kind: acceptanceKind,
            intentDigest: await acceptanceIntentDigest(intent),
          })).toEqual({ action: 'execute' })
        } finally {
          db.close()
        }
      }

      await restartService(page)
      const ledgerResponse = page.waitForResponse((response) =>
        response.request().method() === 'GET' &&
        response.url().endsWith(`/api/v1/projects/${fixture.project.id}/acceptances/${intent.acceptanceId}`))
      await button(page, 'Reconcile acceptance').click()
      expect((await ledgerResponse).status()).toBe(200)
      expect(await (await ledgerResponse).json()).toEqual(recovered === 'absent'
        ? { state: 'absent' }
        : { state: 'retryable', code: 'acceptance-interrupted' })
      await expect(button(page, acceptLabel)).toBeEnabled()
      await expect(button(page, 'Reconcile acceptance')).toHaveCount(0)
      expect(writes).toHaveLength(1)
      expect(await savedProject(page, fixture.project.id)).toEqual(before)

      const committedResponse = page.waitForResponse((response) =>
        response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
      await button(page, acceptLabel).click()
      expect((await committedResponse).status()).toBe(200)
      await expect(wizard(page)).toHaveCount(0)
      await expect(page.getByText('Saved', { exact: true })).toBeVisible()
      expect(writes).toHaveLength(2)
      expect(writes[1]).toBe(writes[0])
      const committed = await savedProject(page, fixture.project.id)
      expect(committed.revision).toBe(3)
      expect(committed.project.floors[0].devices).toHaveLength(generated ? 5 : 2)
      expect(committed.project.engineering.placementDecisions ?? []).toHaveLength(generated ? 1 : 0)
    })
  }

  test(`${kind} same-ID different-digest acceptance conflicts without changing stored bytes`, async ({ page }) => {
    test.setTimeout(180000)
    const fixture = await createProject(page, generated)
    await stage(page, fixture, generated)
    const writes = trackProjectPuts(page, fixture.project.id)
    const acceptedRequest = page.waitForRequest((request) =>
      request.method() === 'PUT' && request.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
    await button(page, acceptLabel).click()
    const originalRequest = await acceptedRequest
    expect((await originalRequest.response())!.status()).toBe(200)
    await expect(wizard(page)).toHaveCount(0)
    const committed = await savedProject(page, fixture.project.id)
    const command = JSON.parse(writes[0])
    const intent = command[acceptanceKind]
    const originalDigest = await acceptanceIntentDigest(intent)
    intent.candidateTimestamp = '2026-12-19T12:30:01.000Z'
    expect(await acceptanceIntentDigest(intent)).not.toBe(originalDigest)
    const conflict = await request(
      page,
      `/api/v1/projects/${fixture.project.id}`,
      'PUT',
      command,
      originalRequest.headers()['x-studio-editor'],
      command.revision,
    )
    expect(conflict.status(), await conflict.text()).toBe(409)
    expect(await conflict.json()).toEqual({
      error: { code: 'acceptance-conflict', message: 'Engineering evidence could not be validated.' },
    })
    expect(await savedProject(page, fixture.project.id)).toEqual(committed)
    expect(writes).toHaveLength(1)
  })
}

test('generated known 400 preserves stored bytes and never retries automatically', async ({ page }) => {
  const fixture = await createProject(page, true)
  await stage(page, fixture, true)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const writes = trackProjectPuts(page, fixture.project.id)
  await page.route(`**/api/v1/projects/${fixture.project.id}`, (route) => {
    if (route.request().method() !== 'PUT') return route.continue()
    return route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'synthetic-known-rejection', message: 'Synthetic known rejection' } }),
    })
  }, { times: 1 })
  await button(page, 'Accept placement + equipment').click()
  await expect(wizard(page)).toContainText('Synthetic known rejection')
  await expect(button(page, 'Accept placement + equipment')).toBeEnabled()
  await expect(button(page, 'Reconcile acceptance')).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(writes).toHaveLength(1)
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})
