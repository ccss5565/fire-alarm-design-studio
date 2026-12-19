import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { test, expect, type Page } from './signedIn.ts'
import { installWorkflowHarness } from './workflowHarness.ts'
import { makeProject, uid } from '../shared/design.ts'
import {
  generateSmokeGrid,
  geometryConfirmationDigest,
  type PlacementPackageEvidence,
  type PlacementProposal,
} from '../shared/placement.ts'
import { buildPlacementAcceptance } from '../shared/placementDecisions.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import {
  sealPlacementDefinition,
  sealPlacementPackage,
  syntheticPlacementCodeProfile,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'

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
    join(process.env.STUDIO_TEST_FOLDER!, 'placement.sqlite'),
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

type Variant = 'valid' | 'unconfirmed' | 'suggested' | 'dismissed' | 'missing-scale' |
  'unconfirmed-scale' | 'inapplicable-scale' | 'existing-smoke' | 'missing-review' | 'conflicting'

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

const evidenceCache = new Map<Variant, Promise<PlacementPackageEvidence>>()

async function publishEvidence(page: Page, variant: Variant): Promise<PlacementPackageEvidence> {
  const id = `synthetic.browser.placement.${variant}.${randomUUID().slice(0, 8)}`
  let rulePackage = await syntheticPlacementPackage({ id })
  if (variant === 'conflicting') {
    const first = rulePackage.placementDefinitions[0]
    const spacingU = {
      ...first.constraints.spacingU,
      value: '31',
      fact: { ...first.constraints.spacingU.fact, value: '31' },
    }
    const second = await sealPlacementDefinition({
      ...first,
      id: 'synthetic.rectangular-grid-conflict',
      constraints: { ...first.constraints, spacingU },
    })
    rulePackage = await sealPlacementPackage({
      ...rulePackage,
      placementDefinitions: [first, second],
    })
  }
  const imported = await request(page, '/api/v1/catalog/packages/import', 'POST', rulePackage)
  expect(imported.status()).toBe(200)
  const published = await imported.json()
  const synthetic = await syntheticPlacementEvidence({ package: published })
  async function attest(row: any) {
    const response = await request(
      page,
      `/api/v1/catalog/packages/rules/${published.id}/${published.revision}/attestations`,
      'POST',
      {
        digest: row.digest,
        reviewer: row.reviewer,
        subjectDigest: row.subjectDigest,
        scope: row.scope,
        decision: row.decision,
        note: row.note,
        gate: row.gate,
      },
    )
    expect(response.status()).toBe(200)
    return response.json()
  }
  return {
    package: published,
    comparisons: await Promise.all(synthetic.comparisons.map(attest)),
    reviews: variant === 'missing-review' ? [] : await Promise.all(synthetic.reviews.map(attest)),
  }
}

async function importEvidence(page: Page, variant: Variant): Promise<PlacementPackageEvidence> {
  const cached = evidenceCache.get(variant)
  if (cached) return cached
  const pending = publishEvidence(page, variant)
  evidenceCache.set(variant, pending)
  try {
    return await pending
  } catch (error) {
    evidenceCache.delete(variant)
    throw error
  }
}

async function createProject(
  page: Page,
  variant: Variant = 'valid',
  options: { accepted?: boolean; wide?: boolean; name?: string } = {},
) {
  const evidence = await importEvidence(page, variant)
  const session = await (await request(page, '/api/v1/session')).json()
  const actor = session.user.id as string
  const project = makeProject(options.name ?? `Synthetic placement ${variant} ${randomUUID().slice(0, 6)}`)
  const width = options.wide ? 800 : 400
  const points = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: 200 }, { x: 0, y: 200 }]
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
    devices: variant === 'existing-smoke'
      ? [{ id: uid(), label: 'S-existing', kind: 'S' as const, at: { x: 100, y: 100 }, angle: 0, locked: false }]
      : [],
    routes: variant === 'suggested' || variant === 'dismissed' ? [] : [room],
  }
  if (variant === 'suggested' || variant === 'dismissed') {
    project.floors[0].candidates = [{
      id: uid(), kind: 'Room', label: `${variant} Room`, text: `${variant} synthetic architecture`,
      confidence: 0.5, provenance: 'Synthetic browser fixture', status: variant, points,
    }]
  }
  if (variant === 'unconfirmed') delete project.floors[0].routes[0].geometryConfirmation
  if (variant === 'missing-scale') project.floors[0].scale = null
  if (variant === 'unconfirmed-scale') project.floors[0].scale!.confirmed = false
  if (variant === 'inapplicable-scale') {
    project.floors[0].details = [{ a: { x: 0, y: 0 }, b: { x: 100, y: 100 }, scale: null }]
  }
  const codeProfile = syntheticPlacementCodeProfile()
  project.engineering = {
    catalogPackages: [],
    rulePackages: [{ packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest }],
    selections: [],
    calculationRuns: [],
    codeProfile,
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

  let proposal: PlacementProposal | null = null
  if (variant === 'valid') {
    const generated = await generateSmokeGrid({
      baseRevision: 2,
      floor: project.floors[0],
      room,
      evidence,
      codeProfile,
      ceiling: 'flat-smooth-unobstructed',
      proposalId: `browser-${randomUUID()}`,
      generatedAt: '2026-12-15T03:00:00.000Z',
      generatedBy: actor,
    })
    expect(generated.kind).toBe('proposal')
    proposal = generated as PlacementProposal
  }
  if (options.accepted) {
    const acceptance = await buildPlacementAcceptance(
      project, 2, proposal!, actor, '2026-12-15T05:00:00.000Z',
    )
    const editor = randomUUID()
    response = await request(page, `/api/v1/projects/${project.id}/lease`, 'POST', undefined, editor, 2)
    expect(response.status()).toBe(200)
    response = await request(page, `/api/v1/projects/${project.id}`, 'PUT', {
      revision: 2, project: acceptance.project, placement: acceptance.intent,
    }, editor)
    expect(response.status()).toBe(200)
    response = await request(page, `/api/v1/projects/${project.id}/lease`, 'DELETE', undefined, editor)
    expect(response.status()).toBe(200)
  }
  return { project, proposal, evidence, actor }
}

async function openProject(page: Page, id: string, integrated = false) {
  if (integrated) await page.goto('/#' + id)
  else {
    await installWorkflowHarness(page)
    await page.goto(`/__workflow-test?mode=placement&id=${encodeURIComponent(id)}`)
  }
  const leaseRequest = page.waitForRequest((req) =>
    req.url().endsWith(`/api/v1/projects/${id}/lease`) && req.method() === 'POST')
  await page.reload()
  const editor = (await leaseRequest).headers()['x-studio-editor']
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  return editor
}

async function savedProject(page: Page, id: string) {
  const response = await request(page, `/api/v1/projects/${id}`)
  expect(response.status()).toBe(200)
  return response.json()
}

async function review(page: Page, roomLabel = 'Synthetic confirmed Room') {
  await button(page, 'Place devices').click()
  await expect(panel(page)).toBeVisible()
  await button(page, 'Place smoke detectors').click()
  await page.getByLabel('Room', { exact: true }).selectOption({ label: roomLabel })
  await page.getByLabel('Ceiling condition').selectOption('flat-smooth-unobstructed')
  await button(page, 'Review proposal').click()
}

async function dragGhost(page: Page, index: number, x: number, y: number) {
  const ghost = page.getByTestId('placement-ghost').nth(index)
  const box = await ghost.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width / 2 + x, box!.y + box!.height / 2 + y, { steps: 8 })
  await page.mouse.up()
}

test('Simple mode blocks every unconfirmed or unsupported placement input without ghosts', async ({ page }) => {
  test.setTimeout(90000)
  const cases: Array<[Variant, RegExp]> = [
    ['unconfirmed', /Confirm and save the Room geometry/i],
    ['suggested', /suggested|confirmed Room/i],
    ['dismissed', /dismissed|confirmed Room/i],
    ['missing-scale', /confirmed, applicable, unambiguous scale/i],
    ['unconfirmed-scale', /confirmed, applicable, unambiguous scale/i],
    ['inapplicable-scale', /confirmed, applicable, unambiguous scale/i],
    ['existing-smoke', /existing smoke detector/i],
    ['missing-review', /reviewed G4 attestation/i],
    ['conflicting', /definitions conflict/i],
  ]
  for (const [variant, finding] of cases) {
    const fixture = await createProject(page, variant)
    await openProject(page, fixture.project.id)
    await button(page, 'Place devices').click()
    await expect(panel(page)).toBeVisible()
    await button(page, 'Place smoke detectors').click()
    if (variant === 'unconfirmed') {
      await expect(button(page, 'Confirm room geometry')).toBeVisible()
      await expect(button(page, 'Review proposal')).toHaveCount(0)
      const beforeConfirmation = await savedProject(page, fixture.project.id)
      const confirmationSave = page.waitForResponse((response) =>
        response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
      await button(page, 'Confirm room geometry').click()
      expect((await confirmationSave).status()).toBe(200)
      await expect(panel(page)).toHaveCount(0)
      await expect(page.getByText('Saved', { exact: true })).toBeVisible()
      const confirmed = await savedProject(page, fixture.project.id)
      expect(confirmed.revision).toBe(beforeConfirmation.revision + 1)
      expect(confirmed.project.floors[0].routes[0].geometryConfirmation.confirmedBy).toBe(fixture.actor)
      await button(page, 'Place devices').click()
      await button(page, 'Place smoke detectors').click()
      await expect(button(page, 'Review proposal')).toBeVisible()
    } else if (variant === 'suggested' || variant === 'dismissed') {
      await expect(panel(page)).toContainText(finding)
    } else {
      await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Synthetic confirmed Room' })
      await page.getByLabel('Ceiling condition').selectOption('flat-smooth-unobstructed')
      await button(page, 'Review proposal').click()
      await expect(panel(page)).toContainText(finding)
    }
    await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
    await button(page, 'Reject proposal').click()
  }
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await button(page, 'Place devices').click()
  await button(page, 'Place smoke detectors').click()
  await page.getByLabel('Ceiling condition').selectOption('unsupported')
  await button(page, 'Review proposal').click()
  await expect(panel(page)).toContainText(/flat, smooth, unobstructed ceiling/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(0)
})

test('Simple and Advanced previews expose the complete deterministic grid and evidence in text', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  for (const mode of ['Simple', 'Advanced']) {
    await button(page, mode).click()
    await review(page)
    await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
    await expect(panel(page)).toContainText(/40(\.0+)? ft/)
    await expect(panel(page)).toContainText(/20(\.0+)? ft/)
    await expect(panel(page)).toContainText(/2 columns/i)
    await expect(panel(page)).toContainText(/1 row/i)
    await expect(panel(page)).toContainText(/U pitch.*20/i)
    await expect(panel(page)).toContainText(/V pitch.*20/i)
    for (const label of ['U start', 'U end', 'V start', 'V end']) {
      await expect(panel(page)).toContainText(new RegExp(label + '.*10', 'i'))
    }
    await expect(panel(page)).toContainText(fixture.evidence.package.id)
    await expect(panel(page)).toContainText(fixture.evidence.package.digest)
    await expect(panel(page)).toContainText(/revision 1/i)
    await expect(panel(page)).toContainText('Synthetic adopted edition 1')
    await expect(panel(page)).toContainText(/amendments/i)
    await expect(panel(page)).toContainText(/assumptions/i)
    await expect(panel(page)).toContainText(/routing, circuit assignment, and other devices are excluded/i)
    await expect(panel(page)).toContainText(/G3 reconciled.*Synthetic source reviewer.*rectangular-smoke-grid@1/i)
    await expect(panel(page)).toContainText(/G4 reviewed.*Synthetic professional reviewer.*rectangular-smoke-grid@1/i)
    await expect(panel(page)).toContainText('Synthetic constraints')
    await expect(panel(page)).toContainText('Grid inputs')
    await expect(panel(page)).toContainText('synthetic-spacing-u')
    await expect(panel(page)).toContainText('No manufacturer or model was selected; no manufacturer placement constraint was applied.')
    await expect(page.getByTestId('placement-point')).toHaveCount(2)
    const firstPoint = page.getByTestId('placement-point').first()
    await expect(firstPoint).toContainText(/10(\.0+)? ft/)
    await firstPoint.getByRole('button', { name: 'Why is this here?', exact: true }).click()
    await expect(button(page, 'Remove selected')).toBeEnabled()
    await button(page, 'Reject proposal').click()
  }
})

test('real ghost movement recalculates metrics and every invalid edit blocks Accept but remains visible', async ({ page }) => {
  page.on('pageerror', (error) => console.error('Placement browser page error:', error.message))
  const fixture = await createProject(page, 'valid', { wide: true })
  await openProject(page, fixture.project.id)
  await review(page)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
  await button(page, 'Move detectors').click()
  const before = await page.getByTestId('placement-point').first().innerText()
  await dragGhost(page, 0, 17, 0)
  expect(await page.getByTestId('placement-point').first().innerText()).not.toBe(before)
  for (const [index, x, finding] of [
    [0, -500, /outside the confirmed Room/i],
    [0, -620, /wall clearance/i],
    [1, -300, /neighbor|spacing/i],
    [0, 260, /coverage|uncovered/i],
  ] as Array<[number, number, RegExp]>) {
    await button(page, 'Regenerate grid').click()
    await button(page, 'Move detectors').click()
    await dragGhost(page, index, x, 0)
    await expect(panel(page)).toContainText(finding)
    await expect(button(page, 'Accept placement')).toBeDisabled()
    await expect(page.getByTestId('placement-ghost')).toHaveCount(3)
  }
  expect((await savedProject(page, fixture.project.id)).revision).toBe(2)
})

test('Remove records the point and Regenerate grid discards only the unsaved candidate', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  await review(page)
  const pointId = fixture.proposal!.outputs.points[0].proposalPointId
  await page.getByTestId('placement-ghost').first().click()
  await button(page, 'Remove selected').click()
  await expect(panel(page)).toContainText(new RegExp(`Removed.*${pointId}`, 'i'))
  await expect(panel(page)).toContainText(/1 detector/i)
  await expect(panel(page)).toContainText(/coverage|uncovered/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(1)
  await expect(button(page, 'Accept placement')).toBeDisabled()
  await button(page, 'Regenerate grid').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  await expect(panel(page)).not.toContainText(new RegExp(`Removed.*${pointId}`, 'i'))
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
})

test('Reject Escape and preview close are byte stable and issue no placement or draft writes', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  const forbidden: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'PUT' && /\/api\/v1\/projects\/[^/]+(?:\/draft)?$/.test(new URL(req.url()).pathname)) {
      forbidden.push(req.url())
    }
  })
  for (const close of ['Reject proposal', 'Escape', 'Close placement']) {
    await review(page)
    if (close === 'Escape') await page.keyboard.press('Escape')
    else await button(page, close).click()
    await expect(panel(page)).toHaveCount(0)
    expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
  }
  expect(forbidden).toEqual([])
})

test('Accept saves devices and one sealed revision then reload and Undo preserve immutable history', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await review(page)
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(2)
  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.revision).toBe(3)
  expect(accepted.project.engineering.placementDecisions).toHaveLength(1)
  const decisionDigest = accepted.project.engineering.placementDecisions[0].digest
  let historySave = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
  await button(page, 'Undo').click()
  await expect(page.getByTestId('device')).toHaveCount(0)
  expect((await historySave).status()).toBe(200)
  const undone = await savedProject(page, fixture.project.id)
  expect(undone.revision).toBe(4)
  const historical = await request(page, `/api/v1/projects/${fixture.project.id}/3`)
  expect(historical.status()).toBe(200)
  expect((await historical.json()).project.engineering.placementDecisions[0].digest).toBe(decisionDigest)
  historySave = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`))
  await button(page, 'Redo').click()
  expect((await historySave).status()).toBe(200)
  await page.reload()
  await expect(page.getByTestId('device')).toHaveCount(2)
  const reopened = await savedProject(page, fixture.project.id)
  expect(reopened.project.engineering.placementDecisions[0].digest).toBe(decisionDigest)
})

test('pending Accept blocks project edits after closing the placement panel', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await button(page, 'Rename floor').click()
  await page.getByLabel('Floor name').fill('Before placement')
  await button(page, 'Save name').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const before = await savedProject(page, fixture.project.id)
  expect(before.project.floors[0].name).toBe('Before placement')
  await review(page)

  let notifyStarted!: () => void
  const requestStarted = new Promise<void>((resolve) => { notifyStarted = resolve })
  let releaseAccept!: () => void
  const holdAccept = new Promise<void>((resolve) => { releaseAccept = resolve })
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    const req = route.request()
    if (req.method() === 'PUT' && req.postData()?.includes('"placement"')) {
      notifyStarted()
      await holdAccept
    }
    await route.continue()
  })
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  await requestStarted
  try {
    await button(page, 'Close placement').click()
    await button(page, 'Undo').evaluate((element) => (element as HTMLButtonElement).click())
    await expect(page.getByRole('button', { name: 'Before placement', exact: true })).toBeVisible()
    await expect(button(page, 'Undo')).toBeDisabled()

    await button(page, 'Rename floor').click()
    await page.getByLabel('Floor name').fill('Concurrent edit')
    await button(page, 'Save name').click()
    await expect(page.getByRole('button', { name: 'Before placement', exact: true })).toBeVisible()
    await expect(page.getByLabel('Floor name')).toBeVisible()
    await button(page, 'Close').click()
  } finally {
    releaseAccept()
  }

  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const accepted = await savedProject(page, fixture.project.id)
  expect(accepted.project.floors[0].name).toBe('Before placement')
  expect(accepted.revision).toBe(before.revision + 1)
  expect(accepted.project.engineering.placementDecisions).toHaveLength(1)
})

test('stale Accept preserves the proposal and never retries until explicit regeneration', async ({ page }) => {
  const fixture = await createProject(page)
  const editor = await openProject(page, fixture.project.id)
  await review(page)
  let attempts = 0
  let storedAfterExternal = ''
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    const req = route.request()
    if (req.method() !== 'PUT' || !req.postData()?.includes('"placement"')) return route.continue()
    attempts += 1
    const current = await savedProject(page, fixture.project.id)
    const changed = { ...current.project, name: 'External synthetic revision' }
    const response = await request(page, `/api/v1/projects/${fixture.project.id}`, 'PUT', {
      revision: current.revision, project: changed,
    }, editor)
    expect(response.status()).toBe(200)
    storedAfterExternal = JSON.stringify(await savedProject(page, fixture.project.id))
    await route.continue()
  })
  const staleResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().endsWith(`/api/v1/projects/${fixture.project.id}`) &&
    !!response.request().postData()?.includes('"placement"'))
  await button(page, 'Accept placement').click()
  expect((await staleResponse).status()).toBe(409)
  await expect(panel(page)).toContainText(/current proposal and modifications remain open/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  expect(attempts).toBe(1)
  expect(storedAfterExternal).not.toBe('')
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(storedAfterExternal)
  expect((await savedProject(page, fixture.project.id)).project.floors[0].devices).toHaveLength(0)
  await button(page, 'Regenerate grid').click()
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  expect(attempts).toBe(1)
})

test('failed Accept preserves modified ghosts and exact stored project bytes', async ({ page }) => {
  const fixture = await createProject(page)
  await openProject(page, fixture.project.id)
  await review(page)
  await button(page, 'Move detectors').click()
  await dragGhost(page, 0, -4, 0)
  await expect(panel(page)).toContainText(/Moved point-1/i)
  await expect(button(page, 'Accept placement')).toBeEnabled()
  const before = JSON.stringify(await savedProject(page, fixture.project.id))
  let attempts = 0
  await page.route(`**/api/v1/projects/${fixture.project.id}`, async (route) => {
    if (route.request().method() !== 'PUT' || !route.request().postData()?.includes('"placement"')) {
      return route.continue()
    }
    attempts += 1
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'synthetic-failed-accept', message: 'Synthetic failed Accept' } }),
    })
  })
  await button(page, 'Accept placement').click()
  await expect(panel(page)).toContainText(/Could not access this project|Placement save failed|Synthetic failed Accept/i)
  await expect(panel(page)).toContainText(/Moved point-1/i)
  await expect(page.getByTestId('placement-ghost')).toHaveCount(2)
  expect(attempts).toBe(1)
  expect(JSON.stringify(await savedProject(page, fixture.project.id))).toBe(before)
  await button(page, 'Reject proposal').click()
})

test('Why is this here explains sealed rationale and reports later coordinate mismatch', async ({ page }) => {
  const fixture = await createProject(page, 'valid', { accepted: true })
  await openProject(page, fixture.project.id)
  await page.getByTestId('device').first().locator('rect').first().click({ position: { x: 2, y: 2 } })
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toBeVisible()
  await expect(rationale).toContainText(/Generated coordinate/i)
  await expect(rationale).toContainText(/Accepted coordinate/i)
  await expect(rationale).toContainText(/Local axes/i)
  await expect(rationale).toContainText(/Sources and reviews/i)
  await expect(rationale).toContainText(/G3 reconciled.*Synthetic source reviewer.*rectangular-smoke-grid@1/i)
  await expect(rationale).toContainText(/G4 reviewed.*Synthetic professional reviewer.*rectangular-smoke-grid@1/i)
  await expect(rationale).toContainText('Synthetic constraints')
  await expect(rationale).toContainText('Grid inputs')
  await expect(rationale).toContainText('synthetic-spacing-u')
  await expect(rationale).toContainText('No manufacturer or model was selected; no manufacturer placement constraint was applied.')
  await expect(rationale).toContainText(/Modifications/i)
  await expect(rationale).toContainText(fixture.actor)
  await expect(rationale).toContainText(fixture.proposal!.inputDigest)
  await expect(rationale).toContainText(/Current coordinates match/i)
  await button(page, 'Close rationale').click()
  const device = page.getByTestId('device').first().locator('rect').first()
  const box = await device.boundingBox()
  await page.mouse.move(box!.x + 2, box!.y + 2)
  await page.mouse.down()
  await page.mouse.move(box!.x + 32, box!.y + 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await button(page, 'Why is this here?').click()
  await expect(rationale).toContainText(/Current coordinates differ/i)
  await expect(rationale).toContainText(/historical rationale/i)
})

test('damaged decision point links show an integrity diagnostic without crashing rationale', async ({ page }) => {
  const fixture = await createProject(page, 'valid', { accepted: true })
  const saved = await savedProject(page, fixture.project.id)
  const damaged = structuredClone(saved.project.engineering.placementDecisions[0])
  damaged.content.devices[0].proposalPointId = 'missing-proposal-point'
  const sealed = await sealSnapshot(damaged.content)
  const db = new DatabaseSync(join(process.env.STUDIO_TEST_FOLDER!, 'placement.sqlite'))
  const row = db.prepare('SELECT snapshot FROM projects WHERE id=? AND revision=?').get(fixture.project.id, saved.revision)
  const stored = JSON.parse(String(row!.snapshot))
  stored.engineering.placementDecisions[0] = sealed
  db.prepare('UPDATE projects SET snapshot=? WHERE id=? AND revision=?').run(
    JSON.stringify(stored), fixture.project.id, saved.revision,
  )
  db.close()

  await openProject(page, fixture.project.id)
  await page.getByTestId('device').first().locator('rect').first().click({ position: { x: 2, y: 2 } })
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toBeVisible()
  await expect(rationale.getByRole('alert')).toContainText(/missing generated or accepted proposal point/i)
  await expect(rationale).toContainText(sealed.digest)
  await expect(page.getByTestId('sheet')).toBeVisible()
  await button(page, 'Close rationale').click()
  await expect(page.getByTestId('sheet')).toBeVisible()
})

test('offline saved-evidence replay needs no catalog and ordinary legacy projects remain editable', async ({ page }) => {
  const accepted = await createProject(page, 'valid', { accepted: true })
  const legacy = makeProject('Ordinary legacy placement compatibility')
  let response = await request(page, `/api/v1/projects/${legacy.id}`, 'PUT', { revision: 0, project: legacy }, randomUUID())
  expect(response.status()).toBe(200)
  const catalog: string[] = []
  const external: string[] = []
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin() && !url.pathname.startsWith('/api/v1/catalog')) return route.continue()
    if (url.origin === origin()) catalog.push(url.href)
    else external.push(url.href)
    return route.abort('internetdisconnected')
  })
  await openProject(page, accepted.project.id)
  await page.reload()
  await page.getByTestId('device').first().locator('rect').first().click({ position: { x: 2, y: 2 } })
  await button(page, 'Why is this here?').click()
  await expect(page.getByTestId('placement-rationale')).toContainText(/reproduced|Current coordinates match/i)
  await openProject(page, legacy.id, true)
  await button(page, 'Heat detector').click()
  await page.getByTestId('sheet').click({ position: { x: 200, y: 180 } })
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect((await savedProject(page, legacy.id)).revision).toBe(2)
  expect(catalog).toEqual([])
  expect(external).toEqual([])
})
