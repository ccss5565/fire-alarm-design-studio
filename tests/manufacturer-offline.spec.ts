import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { restore } from '../server/archives.ts'
import { confirmFactor, expect, test, type Page } from './signedIn.ts'
import {
  acceptedPlacementFixture,
  combinedPlacementEquipmentFixture,
  placementProposalFixture,
} from './fixtures/placement-decision.mjs'
import { syntheticFact, syntheticModel, syntheticSource } from './fixtures/catalog.mjs'
import { syntheticHs15 } from './fixtures/m7-catalog.mjs'
import {
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'
import { contentDigest } from '../shared/canonical.ts'
import { generatePlacement } from '../shared/placement.ts'
import { buildPlacementAcceptance, reproducePlacementDecision } from '../shared/placementDecisions.ts'
import { buildPlacementEquipmentAcceptance } from '../shared/placementEquipment.ts'

const mainEnvironment = {
  url: process.env.STUDIO_TEST_URL!,
  code: process.env.STUDIO_TEST_CODE!,
  password: process.env.STUDIO_TEST_PASSWORD!,
}
let service: Awaited<ReturnType<typeof start>> | undefined

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const origin = () => process.env.STUDIO_TEST_URL!
const databasePath = () => join(process.env.STUDIO_TEST_FOLDER!, 'manufacturer-offline.sqlite')

function storedSnapshot(id: string, path = databasePath()) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    const row = db.prepare('SELECT revision,snapshot FROM projects WHERE id=?').get(id) as
      | { revision: number; snapshot: string }
      | undefined
    if (!row) throw new Error(`Stored project ${id} is missing.`)
    return {
      ...row,
      schema: db.prepare('PRAGMA user_version').get()?.user_version,
    }
  } finally {
    db.close()
  }
}

function watchCatalogRequests(page: Page) {
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/catalog/')) requests.push(request.url())
  })
  return requests
}

async function importProject(page: Page, project: unknown, base = origin()) {
  return page.request.fetch(base + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: base, 'content-type': 'application/json' },
    data: JSON.stringify({ project }),
  })
}

async function openHistoricalProject(page: Page, id: string, base = origin()) {
  await page.goto(base + '/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

async function expectV1Rationale(
  page: Page,
  deviceId: string,
  digest: string,
  mode: 'catalog-regenerated' | 'legacy-accepted-output',
) {
  await page.locator(`[data-testid="device"][data-id="${deviceId}"] text`).first().click()
  await expect(page.locator('.inspector')).toContainText('Sealed placement rationale')
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toContainText(`Replay mode: ${mode}.`)
  await expect(rationale).toContainText('Saved placement reproduced from sealed evidence.')
  await expect(rationale).toContainText(digest)
  await button(page, 'Close rationale').click()
}

test.beforeAll(async () => {
  service = await start(
    0,
    databasePath(),
    Date.now,
    process.env.STUDIO_TEST_CODE,
    undefined,
    join(process.env.STUDIO_TEST_FOLDER!, 'manufacturer-offline.catalog.sqlite'),
  )
  process.env.STUDIO_TEST_URL = service.url
})

test.afterAll(async () => {
  await service?.close()
  process.env.STUDIO_TEST_URL = mainEnvironment.url
  process.env.STUDIO_TEST_CODE = mainEnvironment.code
  process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
})

test('combined v2 coverage and rationale replay offline without catalog requests', async ({ page }) => {
  const model = structuredClone(syntheticHs15)
  const coverageRating = model.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt')
  if (!coverageRating) throw new Error('Synthetic coverage fixture is missing its rating.')
  Object.assign(coverageRating, { value: '400', unit: 'sq ft' })
  const fixture = await combinedPlacementEquipmentFixture({ model })
  const accepted = await buildPlacementEquipmentAcceptance(fixture)
  const importedResponse = await page.request.fetch(origin() + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: origin(), 'content-type': 'application/json' },
    data: JSON.stringify({ project: accepted.project }),
  })
  expect(importedResponse.status(), await importedResponse.text()).toBe(200)
  const imported = await importedResponse.json()
  const id = imported.project.id as string
  expect(imported.project.engineering.placementDecisions).toEqual([accepted.decision])

  const catalogRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/catalog/')) catalogRequests.push(request.url())
  })
  await page.goto('/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.locator(`[data-testid="device"][data-id="${fixture.deviceIds[0]}"] text`).first().click()
  await expect(page.locator('.inspector')).toContainText('Sealed placement rationale')
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toContainText('Replay mode: sealed-resolved-configuration.')
  await expect(rationale).toContainText('Saved placement reproduced from sealed evidence.')
  await expect(rationale).toContainText('SYNTHETIC ONLY')
  await expect(rationale).toContainText(fixture.configuration.id)
  await expect(rationale).toContainText(accepted.decision.digest)
  await button(page, 'Close rationale').click()

  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('coverage-horn-strobe')).toBeVisible()
  const coverage = page.getByTestId('coverage-rectangle')
  await expect(coverage).toHaveCount(1)
  await expect(coverage).toHaveAttribute('data-device-id', fixture.deviceIds[0])
  await expect(coverage).toHaveAttribute('data-coverage-sq-ft', '400')
  await expect(coverage).toHaveAttribute('data-coverage-unit', 'sq ft')
  await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'false')
  expect(catalogRequests).toEqual([])
})


test('schema-1 v1 smoke history replays offline without migration or a project rewrite', async ({ page }) => {
  const accepted = await acceptedPlacementFixture()
  expect(accepted.project.schema).toBe(1)
  expect(accepted.decision.content.algorithmVersion).toBe(1)
  const importedResponse = await importProject(page, accepted.project)
  expect(importedResponse.status(), await importedResponse.text()).toBe(200)
  const imported = await importedResponse.json()
  const id = imported.project.id as string
  expect(imported.project.engineering.placementDecisions).toEqual([accepted.decision])
  const before = storedSnapshot(id)
  expect(before.schema).toBe(1)

  const catalogRequests = watchCatalogRequests(page)
  await openHistoricalProject(page, id)
  await expectV1Rationale(
    page,
    accepted.project.floors[0].devices[0].id,
    accepted.decision.digest,
    'catalog-regenerated',
  )
  await button(page, 'Review issues').click()
  await expect(page.getByText('Placement integrity finding')).toHaveCount(0)
  await expect(page.getByText('Placement finding', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  expect(storedSnapshot(id)).toEqual(before)
  expect(catalogRequests).toEqual([])
})

async function legacyStrobeAcceptance() {
  const base = await placementProposalFixture()
  const definition = await syntheticPlacementDefinition({
    operation: 'wall-strobe-coverage',
    constraints: {},
  })
  const rulePackage = await syntheticPlacementPackage({ placementDefinitions: [definition] })
  const evidence = await syntheticPlacementEvidence({ package: rulePackage })
  for (const row of [...evidence.comparisons, ...evidence.reviews]) {
    row.scope = 'wall-strobe-coverage@1'
  }
  const source = syntheticSource({
    packageId: 'synthetic.offline.v1.strobe',
    applicability: ['Synthetic offline strobe'],
  })
  const sourceDigest = await contentDigest(source)
  const fact = syntheticFact({
    id: 'synthetic-offline-v1-strobe-coverage',
    subjectId: 'synthetic-offline-v1-strobe',
    fieldPath: 'coverage.visibleAreaSqFt',
    value: '900',
    unit: 'sq ft',
    conditions: { candela: '15', mounting: 'wall' },
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
  })
  const model = syntheticModel({
    id: 'synthetic-offline-v1-strobe',
    model: 'Offline Wall Strobe',
    deviceClass: 'notification-appliance',
    factIds: [fact.id],
    facts: [fact],
  })
  const unsignedCatalog = {
    kind: 'catalog' as const,
    id: source.packageId,
    revision: 1,
    sources: [source],
    models: [model],
    compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z',
    createdBy: 'Synthetic fixture',
    reason: 'Synthetic offline v1 strobe history',
    rollbackOf: null,
  }
  const catalog = { ...unsignedCatalog, digest: await contentDigest(unsignedCatalog) }
  const project = base.project
  project.name = 'Synthetic offline v1 strobe history'
  project.engineering!.catalogPackages = [{
    packageId: catalog.id,
    revision: catalog.revision,
    digest: catalog.digest,
  }]
  project.engineering!.rulePackages = [{
    packageId: rulePackage.id,
    revision: rulePackage.revision,
    digest: rulePackage.digest,
  }]
  const proposal = await generatePlacement({
    baseRevision: 7,
    floor: project.floors[0],
    room: base.room,
    evidence,
    codeProfile: base.codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    family: 'V',
    catalogModel: {
      package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
      modelId: model.id,
      modelRevision: model.revision,
      model,
    },
    algorithmVersion: 1,
    proposalId: 'synthetic-offline-v1-strobe-proposal',
    generatedAt: '2026-12-15T03:00:00.000Z',
    generatedBy: 'Synthetic administrator',
  })
  if (proposal.kind !== 'proposal') throw new Error(JSON.stringify(proposal.findings))
  return buildPlacementAcceptance(
    project,
    7,
    proposal,
    'Synthetic administrator',
    '2026-12-15T05:00:00.000Z',
    { catalogPackage: catalog },
  )
}

test('v1 strobe export, encrypted restore, re-import, and corruption rejection stay offline', async ({ page }) => {
  test.setTimeout(120000)
  const accepted = await legacyStrobeAcceptance()
  expect(accepted.project.schema).toBe(1)
  expect(accepted.decision.content.algorithmVersion).toBe(1)
  const importedResponse = await importProject(page, accepted.project)
  expect(importedResponse.status(), await importedResponse.text()).toBe(200)
  const imported = await importedResponse.json()
  const id = imported.project.id as string
  const before = storedSnapshot(id)
  const catalogRequests = watchCatalogRequests(page)

  await openHistoricalProject(page, id)
  await expectV1Rationale(
    page,
    accepted.project.floors[0].devices[0].id,
    accepted.decision.digest,
    'legacy-accepted-output',
  )
  expect(storedSnapshot(id)).toEqual(before)
  expect(catalogRequests).toEqual([])

  const downloadPromise = page.waitForEvent('download')
  await button(page, 'Export').click()
  await button(page, 'Project backup').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.fads$/)
  const exported = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(exported.schema).toBe(1)
  expect(exported.id).toBe(id)
  expect(exported.engineering.placementDecisions).toEqual([accepted.decision])
  await page.keyboard.press('Escape')

  const backupDirectory = join(process.env.STUDIO_TEST_FOLDER!, 'ProjectBackups')
  const priorArchives = new Set(
    existsSync(backupDirectory)
      ? (await readdir(backupDirectory)).filter((name) => name.endsWith('.fadsenc'))
      : [],
  )
  const backupResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/backups')
  await button(page, 'My account').click()
  await button(page, 'Project backups').click()
  await button(page, 'Back up now').click()
  await expect(page.getByRole('dialog')).toContainText('Backup verified.')
  const backupResult = await backupResponse
  expect(backupResult.status()).toBe(200)
  const backup = await backupResult.json()
  expect(backup.destination).toBe(backupDirectory)
  expect(backup.keyPath).toBe(databasePath() + '.recovery-key')
  const archiveNames = (await readdir(backup.destination)).filter((name) =>
    name.endsWith('.fadsenc') && !priorArchives.has(name))
  expect(archiveNames).toHaveLength(1)
  const archiveName = archiveNames[0]!

  const destination = join(process.env.STUDIO_TEST_FOLDER!, `manufacturer-offline-restored-${randomUUID()}`)
  await restore(join(backup.destination, archiveName!), backup.keyPath, destination)
  const restoredDatabase = join(destination, 'studio.sqlite')
  expect(storedSnapshot(id, restoredDatabase)).toEqual(before)
  expect(existsSync(join(destination, 'studio.catalog.sqlite'))).toBe(false)

  const restoredCode = randomUUID()
  const restoredPassword = randomUUID()
  const restored = await start(
    0,
    restoredDatabase,
    Date.now,
    restoredCode,
    undefined,
    join(destination, 'restored.catalog.sqlite'),
  )
  try {
    process.env.STUDIO_TEST_URL = restored.url
    process.env.STUDIO_TEST_CODE = restoredCode
    process.env.STUDIO_TEST_PASSWORD = restoredPassword
    await page.goto(restored.url)
    await page.getByLabel('Setup code').fill(restoredCode)
    await page.getByLabel('Username').fill('StudioAdmin')
    await page.getByLabel('Password', { exact: true }).fill(restoredPassword)
    await page.getByLabel('Confirm password').fill(restoredPassword)
    await button(page, 'Create administrator').click()
    await confirmFactor(page, true)
    await expect(button(page, 'New project')).toBeEnabled()
    expect(await (await page.request.get(restored.url + '/api/v1/catalog/packages')).json()).toEqual([])

    const reimportedResponse = await importProject(page, exported, restored.url)
    expect(reimportedResponse.status(), await reimportedResponse.text()).toBe(200)
    const reimported = await reimportedResponse.json()
    const reimportedId = reimported.project.id as string
    expect(reimportedId).not.toBe(id)
    expect(reimported.project.schema).toBe(1)
    expect(reimported.project.engineering.placementDecisions).toEqual([accepted.decision])
    const reimportedBefore = storedSnapshot(reimportedId, restoredDatabase)
    catalogRequests.length = 0
    await openHistoricalProject(page, reimportedId, restored.url)
    await expectV1Rationale(
      page,
      accepted.project.floors[0].devices[0].id,
      accepted.decision.digest,
      'legacy-accepted-output',
    )
    expect(storedSnapshot(reimportedId, restoredDatabase)).toEqual(reimportedBefore)
    expect(storedSnapshot(id, restoredDatabase)).toEqual(before)

    const projectsBefore = await (await page.request.get(restored.url + '/api/v1/projects')).json()
    const corrupted = structuredClone(exported)
    corrupted.engineering.placementDecisions[0].content.acceptedOutputs.points[0].plan.x = '999'
    const replay = await reproducePlacementDecision(corrupted.engineering.placementDecisions[0])
    expect(replay.outputs).toBeNull()
    expect(replay.findings.some((finding) => finding.code === 'snapshot-digest-mismatch')).toBe(true)
    expect(replay.findings.some((finding) => 'outcome' in finding && finding.outcome === 'Pass')).toBe(false)
    const rejected = await importProject(page, corrupted, restored.url)
    expect(rejected.status()).toBe(400)
    expect((await rejected.json()).error.code).toBe('snapshot-digest-mismatch')
    expect(await (await page.request.get(restored.url + '/api/v1/projects')).json()).toEqual(projectsBefore)
    expect(catalogRequests).toEqual([])
  } finally {
    await restored.close()
    process.env.STUDIO_TEST_URL = mainEnvironment.url
    process.env.STUDIO_TEST_CODE = mainEnvironment.code
    process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
  }
})
