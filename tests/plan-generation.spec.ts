import { createHash } from 'node:crypto'
import { test, expect, type Page } from '@playwright/test'
import { installWorkflowHarness } from './workflowHarness.ts'
import {
  syntheticTwoRoomConflictPdf,
  syntheticTwoRoomMultipagePdf,
  syntheticTwoRoomPdf,
} from './fixtures/vectorDocuments.mjs'
import {
  syntheticCompletedSheetInput,
  syntheticGenerationEquipmentSelection,
  syntheticPlanWizardProject,
} from './fixtures/plan-generation.mjs'
import { syntheticGenerationCandidateInput } from './fixtures/generation-acceptance.mjs'
import { buildGenerationSheet } from '../shared/sheetScene.ts'
import { writeVectorPdf } from '../shared/vectorPdf.ts'

type MountOptions = { readOnly?: boolean; delegate?: 'fulfil' | 'reject' | 'pending' | 'false' | 'strict'; initialTemplate?: boolean }
type Stored = { project: any; revision: number; updated: string }
let preparedResult: Promise<any> | undefined

async function delegateResult() {
  preparedResult ??= (async () => {
    const input = await syntheticCompletedSheetInput({
      families: ['P'], includePowerSupply: false,
      sheetScale: '0.75', sheetWidthPt: 1800, sheetHeightPt: 900,
      sheet: { identifier: 'SYN-FA-12', title: 'SYNTHETIC TASK 12 — NOT FOR CONSTRUCTION' },
    })
    const generated = await buildGenerationSheet(input as any)
    const strict = await syntheticGenerationCandidateInput()
    const output = await writeVectorPdf(generated.scene, input.template, input.generatedAt)
    return {
      scene: generated.scene,
      findings: generated.findings,
      output: { ...output, bytes: undefined, base64: Buffer.from(output.bytes).toString('base64') },
      equipmentSelection: syntheticGenerationEquipmentSelection(),
      strictEvidence: strict.evidence,
      strictConfirmedDetectionId: strict.confirmedDetectionId,
      strictEquipmentSelection: strict.equipmentSelection,
      strictSourceBase64: Buffer.from(strict.bytes).toString('base64'),
    }
  })()
  return preparedResult
}

async function mountPlanGenerationWizard(page: Page, options: MountOptions = {}) {
  page.on('pageerror', error => console.error('TASK12_BROWSER_ERROR', error.stack ?? error.message))
  page.on('console', message => { if (message.type() === 'error') console.error('TASK12_CONSOLE_ERROR', message.text()) })
  page.on('requestfailed', request => console.error('TASK12_REQUEST_FAILED', request.url(), request.failure()?.errorText))
  page.on('response', response => { if (response.status() >= 400) console.error('TASK12_HTTP_ERROR', response.status(), response.url()) })
  const project: any = await syntheticPlanWizardProject()
  if (options.initialTemplate === false) delete project.engineering.companyTemplate
  let stored: Stored = { project, revision: 1, updated: '2026-12-21T00:00:00.000Z' }
  const writes: { method: string; body: string }[] = []
  await page.route('**/api/v1/session', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ user: { id: 'synthetic-task-12-reviewer', role: 'Admin' } }),
  }))
  await page.route(`**/api/v1/projects/${project.id}`, async route => {
    const request = route.request()
    if (request.method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored) })
      return
    }
    if (request.method() === 'PUT') {
      const body = request.postData() ?? ''
      writes.push({ method: 'PUT', body })
      const command = JSON.parse(body)
      stored = { project: command.project, revision: stored.revision + 1, updated: '2026-12-21T00:01:00.000Z' }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored) })
      return
    }
    await route.fulfill({ status: 405, body: 'Unexpected project command' })
  })
  await installWorkflowHarness(page)
  await page.route('**/__workflow-test/delegate-result', async route => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(await delegateResult()) })
  })
  const query = new URLSearchParams({
    mode: 'plan-generation', id: project.id,
    readOnly: String(options.readOnly ?? false), delegate: options.delegate ?? 'fulfil',
  })
  await page.goto(`${process.env.STUDIO_TEST_URL}/__workflow-test?${query}`)
  await expect(page.getByTestId('plan-generation-wizard')).toBeVisible({ timeout: 5000 })
  return {
    writes,
    stored: () => stored,
    snapshot: () => page.evaluate(() => (globalThis as any).planGenerationTest.snapshot()),
  }
}

async function uploadTwoRoom(page: Page, bytes = syntheticTwoRoomPdf(), name = 'synthetic-two-room.pdf') {
  await page.getByTestId('plan-source-input').setInputFiles({
    name, mimeType: 'application/pdf', buffer: Buffer.from(bytes),
  })
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible().catch(async error => {
    console.error('TASK12_UPLOAD_STATE', await page.locator('body').innerText())
    throw error
  })
}

async function fillBasic(page: Page) {
  await page.getByLabel('Building use').selectOption('Residential')
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic Panels')
  await page.getByLabel('Notification manufacturer').selectOption('Synthetic Notification')
  await page.getByLabel('Panel model').selectOption('SYN-PANEL-EXACT')
  await page.getByLabel('Notification configuration').selectOption('15 cd / low frequency')
  await page.getByLabel('Sheet identifier').fill('SYN-FA-12')
  await page.getByLabel('Sheet title').fill('Synthetic generated fire alarm plan')
}

async function completeBasic(page: Page, options: { confirm?: boolean; bytes?: Uint8Array } = {}) {
  await uploadTwoRoom(page, options.bytes ?? syntheticTwoRoomPdf())
  await fillBasic(page)
  if (options.confirm !== false) {
    await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  }
}

async function resolveRooms(page: Page, skipLast = true, firstType?: string) {
  await page.getByRole('button', { name: 'Review rooms' }).click()
  if (firstType) await page.getByLabel('Room type').selectOption(firstType)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: skipLast ? 'Skip' : 'Next', exact: true }).click()
}

async function readyDraft(page: Page, options: MountOptions = {}, skipLast = true) {
  const mounted = await mountPlanGenerationWizard(page, options)
  await completeBasic(page)
  await resolveRooms(page, skipLast)
  await expect.poll(async () => (await mounted.snapshot()).canGenerate).toBe(true)
  return mounted
}

type ControlledOperation = 'fileRead' | 'detectRooms' | 'proposePlanScale' | 'confirmPlanScale' | 'createRoomReview' | 'reviewRoom'

async function holdOperation(page: Page, operation: ControlledOperation) {
  await page.evaluate(name => (globalThis as any).planGenerationTest.holdOperation(name), operation)
}

async function expectOperationPending(page: Page, operation: ControlledOperation, count = 1) {
  await expect.poll(() => page.evaluate(name =>
    (globalThis as any).planGenerationTest.snapshot().pendingOperations[name] ?? 0, operation)).toBe(count)
}

async function releaseOperation(page: Page, operation: ControlledOperation) {
  await page.evaluate(name => (globalThis as any).planGenerationTest.releaseOperation(name), operation)
  await expectOperationPending(page, operation, 0)
}

async function replaceSource(page: Page, bytes: Uint8Array, name: string) {
  await page.getByTestId('plan-source-input').setInputFiles({
    name, mimeType: 'application/pdf', buffer: Buffer.from(bytes),
  })
}

test('basic scale, stable two-room Back/Next/Skip, cache reuse, and one Generate delegate call', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  const originalProject = projectJson(mounted.stored().project)
  const initial = await mounted.snapshot()
  expect(initial.draft.basic).toEqual({})
  expect(initial.stage).toBe('basic')
  expect(initial.canGenerate).toBe(false)
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()

  await uploadTwoRoom(page)
  await expect(page.getByTestId('plan-scale-proposal')).toContainText(/12[’']-0"/)
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Exterior dimension')
  await page.getByLabel('Building use').selectOption('Residential')
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic Panels')
  await page.getByLabel('Notification manufacturer').selectOption('Synthetic Notification')
  await page.getByLabel('Panel model').selectOption('SYN-PANEL-EXACT')
  await page.getByLabel('Notification configuration').selectOption('15 cd / low frequency')
  await page.getByLabel('Sheet identifier').fill('SYN-FA-12')
  await page.getByLabel('Sheet title').fill('Synthetic generated fire alarm plan')
  await expect(page.getByText('Synthetic address — not a real premises', { exact: true })).toBeVisible()
  await expect(page.getByText('Synthetic jurisdiction — retained setup fact', { exact: true })).toBeVisible()
  await expect(page.getByText('engineering-reviewed', { exact: true })).toBeVisible()
  await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')

  const confirmed = await mounted.snapshot()
  expect(confirmed.draft.basic.scale.planFeetPerPdfPoint).toEqual({ numerator: '1', denominator: '10' })
  expect(confirmed.draft.basic.scale.paperInchesPerPlanFoot).toEqual({ numerator: '5', denominator: '36' })
  expect(confirmed.draft.basic.scale.ratioDenominator).toEqual({ numerator: '432', denominator: '5' })
  expect(confirmed.draft.basic.construction).toBe('New construction')
  expect(confirmed.draft.basic.template.id).toBe(mounted.stored().project.engineering.companyTemplate.id)
  expect(confirmed.parseCount).toBe(1)
  await page.getByRole('button', { name: 'Review rooms' }).click()

  await expect(page.getByTestId('room-crop')).toHaveCount(1)
  await expect(page.getByTestId('room-highlight')).toHaveCount(1)
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')
  await expect(page.getByTestId('room-raw-labels')).toContainText('BEDROOM 101')
  await expect(page.getByTestId('room-evidence')).toContainText('source-text:')
  await expect(page.getByLabel('Room type')).toHaveValue('bedroom')
  const first = await mounted.snapshot()
  const firstId = first.draft.detection.rooms[0].detectionId
  const secondId = first.draft.detection.rooms[1].detectionId
  await expect(page.getByTestId('room-crop')).toHaveAttribute('data-detection-id', firstId)
  await expect(page.getByTestId('room-highlight')).toHaveAttribute('data-detection-id', firstId)
  expect(first.draft.detection.rooms.map((room: any) => room.labelEvidence[0].label)).toEqual(['BEDROOM 101', 'BATH 102'])
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('2 of 2')
  await expect(page.getByLabel('Room type')).toHaveValue('bathroom')
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByLabel('Room type')).toHaveValue('bedroom')
  await expect(page.getByTestId('room-crop')).toHaveAttribute('data-detection-id', firstId)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')
  await page.getByRole('button', { name: 'Review rooms' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByTestId('room-resolution-summary')).toContainText('1 unresolved')
  await expect.poll(async () => (await mounted.snapshot()).canGenerate).toBe(true)
  const ready = await mounted.snapshot()
  expect(ready.stage).toBe('rooms')
  expect(ready.canGenerate).toBe(true)
  expect(ready.parseCount).toBe(1)
  expect(ready.draft.review.rooms.find((room: any) => room.detectionId === secondId).state).toBe('skipped')

  await page.getByRole('button', { name: 'Use comparison target only', exact: true }).click()
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('generate-call-count')).toHaveText('1')
  await expect(page.getByTestId('saved-revision')).toHaveText('1')
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  await expect(page.getByTestId('generation-incomplete')).toContainText('INCOMPLETE')
  await expect(page.getByTestId('generation-incomplete')).toContainText(secondId)
  await expect(page.getByTestId('generation-incomplete')).toContainText('no requirement, device, address, or load')
  const generated = await mounted.snapshot()
  expect(generated.generateCallCount).toBe(1)
  expect(generated.generateRequests[0].basic.sheet).toEqual({ identifier: 'SYN-FA-12', title: 'Synthetic generated fire alarm plan' })
  expect(generated.generateRequests[0].comparisonTarget).not.toBeNull()
  expect(generated.generationSeedProbe.comparisonTarget).toBeUndefined()
  expect(generated.skippedEvidence).toEqual([{
    detectionId: secondId, requirement: null, device: null, address: null, load: null,
  }])
  expect(JSON.stringify(generated.draft.result.scene)).not.toContain(secondId)
  await expect(page.getByRole('button', { name: /Accept|Trace|Calibrate/i })).toHaveCount(0)
  await expect(page.getByLabel(/Ceiling height|Roof slope/i)).toHaveCount(0)
  expect(mounted.writes).toEqual([])
  expect(mounted.stored().project).toEqual(originalProject)
})

function projectJson(project: any) {
  return JSON.parse(JSON.stringify(project))
}

test('scale conflicts require explicit selection, valid correction, and complete conflict rationale', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  await uploadTwoRoom(page, syntheticTwoRoomConflictPdf(), 'synthetic-scale-conflict.pdf')
  await expect(page.getByText('scale-title-conflict', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Review rooms' })).toBeDisabled()
  await page.getByTestId('plan-scale-proposal').getByRole('combobox', { name: 'Exterior dimension', exact: true }).selectOption({ index: 1 })
  await page.getByLabel('Corrected dimension').fill('not a measurement')
  await page.getByLabel('Conflict rationale').fill('Use the independently selected exterior dimension for this synthetic conflict.')
  await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  await expect(page.getByText('scale-correction-invalid', { exact: true })).toBeVisible()
  let snapshot = await mounted.snapshot()
  expect(snapshot.draft.basic.scale).toBeUndefined()

  await page.getByLabel('Corrected dimension').fill("12'-0\"")
  await page.getByLabel('Conflict rationale').fill('')
  await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  await expect(page.getByText('scale-conflict-resolution-invalid', { exact: true })).toBeVisible()
  await page.getByLabel('Conflict rationale').fill('Use the corrected exterior dimension; the title note is inconsistent synthetic evidence.')
  await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')
  snapshot = await mounted.snapshot()
  expect(snapshot.draft.basic.scale.correctedText).toBe("12'-0\"")
  expect(snapshot.draft.basic.scale.conflictResolution.findingCodes).toEqual(['scale-title-conflict'])
  expect(snapshot.draft.basic.scale.conflictResolution.action).toBe('use-corrected-dimension')
  expect(snapshot.canGenerate).toBe(false)
  expect(mounted.writes).toEqual([])
})

test('room suggestions remain editable and stable while only reviewRoom changes review state', async ({ page }) => {
  const mounted = await readyDraft(page, {}, false)
  const before = await mounted.snapshot()
  const originalDigest = before.draft.detection.digest
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByLabel('Room type').selectOption('office')
  await page.getByLabel('Room display label').fill('Synthetic review office')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByLabel('Room type')).toHaveValue('office')
  await expect(page.getByLabel('Room display label')).toHaveValue('Synthetic review office')
  const after = await mounted.snapshot()
  expect(after.draft.detection.digest).toBe(originalDigest)
  expect(after.draft.detection.rooms.map((room: any) => room.detectionId)).toEqual(
    before.draft.detection.rooms.map((room: any) => room.detectionId),
  )
  expect(after.parseCount).toBe(1)
  expect(after.draft.review.rooms[0].type).toBe('office')
  expect(mounted.writes).toEqual([])
})

test('Storage cache enforces exact versioned keys, byte limit, JSON, digest, and source/page/algorithm identity', async ({ page }) => {
  await mountPlanGenerationWizard(page)
  await uploadTwoRoom(page)
  const evidence = await page.evaluate(() => (globalThis as any).planGenerationTest.cacheExercise())
  expect(evidence.key).toMatch(/^studio-plan-analysis@1:/)
  expect(evidence.key).toContain(evidence.sourceSha256)
  expect(evidence.key).toContain(':1:pdfjs-operator-text:1')
  expect(evidence.defaultMaximumBytes).toBe(2 * 1024 * 1024)
  expect(evidence.roundTripDigest).toBe(evidence.extractionDigest)
  expect(evidence.wrongSource).toBeNull()
  expect(evidence.wrongPage).toBeNull()
  expect(evidence.wrongAlgorithm).toBeNull()
  expect(evidence.wrongVersion).toBeNull()
  expect(evidence.corruptJson).toBeNull()
  expect(evidence.corruptDigest).toBeNull()
  expect(evidence.wrongIdentity).toBeNull()
  expect(evidence.oversizedStored).toBe(false)
  expect(evidence.oversizedRead).toBeNull()
  expect(evidence.validAfterMissesDigest).toBe(evidence.extractionDigest)
})

test('guard rejects missing, stale, pending, and already-generated drafts without asynchronous digest claims', async ({ page }) => {
  await readyDraft(page)
  const cases = await page.evaluate(() => (globalThis as any).planGenerationTest.guardCases())
  expect(cases.ready).toBe(true)
  for (const name of [
    'missing-source', 'wrong-source', 'wrong-page', 'wrong-extraction-source', 'wrong-extraction-page',
    'wrong-room-source', 'wrong-room-page', 'wrong-room-detection-digest', 'missing-scale',
    'malformed-proposal-digest', 'missing-scale-proposal', 'wrong-scale-proposal-digest',
    'wrong-scale-selected-dimension', 'malformed-scale-digest', 'wrong-review-algorithm', 'pending-room',
    'existing-result', 'missing-equipment', 'missing-template', 'missing-sheet',
  ]) expect(cases[name], name).toBe(false)
  expect(cases.stages).toEqual({ empty: 'basic', partial: 'basic', ready: 'rooms', result: 'result' })
})

test('every changed input invalidates dependent candidates and comparison data never enters generation seed', async ({ page }) => {
  await readyDraft(page)
  const invalidated = await page.evaluate(() => (globalThis as any).planGenerationTest.invalidationCases())
  for (const change of ['source', 'scale', 'rooms', 'equipment', 'configuration', 'template']) {
    expect(invalidated[change].result, change).toBeNull()
  }
  expect(invalidated.source.extraction).toBeNull()
  expect(invalidated.source.detection).toBeNull()
  expect(invalidated.source.review).toBeNull()
  expect(invalidated.source.basic.source).toBeUndefined()
  expect(invalidated.source.basic.scale).toBeUndefined()
  expect(invalidated.source.scaleProposal).toBeNull()
  expect(invalidated.scale.basic.scale).toBeUndefined()
  expect(invalidated.rooms.detection).toBeNull()
  expect(invalidated.rooms.review).toBeNull()
  expect(invalidated.equipment.basic.equipmentSelection).toBeUndefined()
  expect(invalidated.configuration.basic.equipmentSelection).toBeUndefined()
  expect(invalidated.template.basic.template).toBeUndefined()
  expect(invalidated.equipment.extraction.digest).toBe(invalidated.originalExtractionDigest)
  expect(invalidated.template.review.digest).toBe(invalidated.originalReviewDigest)

  await page.getByRole('button', { name: 'Use comparison target only', exact: true }).click()
  await expect.poll(async () =>
    (await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot()))
      .draft.comparisonTarget !== null
  ).toBe(true)
  const compared = await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot())
  expect(compared.draft.comparisonTarget.sourceSha256).toBe(compared.draft.basic.source.sha256)
  expect(compared.draft.comparisonTarget.sheet.identifier).toBe('SYNTHETIC-COMPARISON-ONLY')
  expect(compared.draft.basic).not.toHaveProperty('comparisonTarget')
  expect(compared.draft.extraction).not.toHaveProperty('comparisonTarget')
  expect(compared.draft.review).not.toHaveProperty('comparisonTarget')
})

test('read-only, Cancel, and Escape abort local interaction without any project write', async ({ page }) => {
  const readOnly = await mountPlanGenerationWizard(page, { readOnly: true })
  await expect(page.getByTestId('plan-source-input')).toBeDisabled()
  await expect(page.getByLabel('Building use')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Save source and company setup' })).toBeDisabled()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByTestId('plan-generation-wizard')).toHaveCount(0)
  expect((await readOnly.snapshot()).closeCount).toBe(1)
  expect(readOnly.writes).toEqual([])

  const editable = await mountPlanGenerationWizard(page)
  await uploadTwoRoom(page)
  const before = await editable.snapshot()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('plan-generation-wizard')).toHaveCount(0)
  expect((await editable.snapshot()).closeCount).toBe(1)
  expect((await editable.snapshot()).projectJson).toBe(before.projectJson)
  expect(editable.writes).toEqual([])
})

test('pending Generate suppresses double click and Enter; known rejection preserves byte-identical state', async ({ page }) => {
  const pending = await readyDraft(page, { delegate: 'pending' })
  const before = await pending.snapshot()
  await page.getByRole('button', { name: 'Generate', exact: true }).evaluate(button => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    ;(button as HTMLButtonElement).focus()
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  await expect(page.getByTestId('generate-pending')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
  expect((await pending.snapshot()).generateCallCount).toBe(1)
  await page.evaluate(() => (globalThis as any).planGenerationTest.releaseGenerate())
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  expect((await pending.snapshot()).generateCallCount).toBe(1)
  expect(pending.writes).toEqual([])

  await mountPlanGenerationWizard(page, { delegate: 'reject' })
  await completeBasic(page)
  await resolveRooms(page)
  await expect.poll(async () =>
    (await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot())).canGenerate
  ).toBe(true)
  const rejected = await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot())
  const beforeProject = rejected.projectJson
  const beforeDraft = JSON.stringify(rejected.draft)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Synthetic pre-commit rejection: resolve room evidence')
  const after = await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot())
  expect(after.generateCallCount).toBe(1)
  expect(after.projectJson).toBe(beforeProject)
  expect(JSON.stringify(after.draft)).toBe(beforeDraft)
  expect(after.draft.result).toBeNull()
  expect(pending.writes).toEqual([])
  expect(before.draft.result).toBeNull()
})

test('worker cancellation closes only local work and retains byte-identical stored project', async ({ page }) => {
  let releaseWorker!: () => void
  const hold = new Promise<void>(resolve => { releaseWorker = resolve })
  await page.route('**/*vectorPlan.worker*', async route => {
    await hold
    await route.continue()
  })
  const mounted = await mountPlanGenerationWizard(page)
  const originalProject = projectJson(mounted.stored().project)
  const before = await mounted.snapshot()
  await page.getByTestId('plan-source-input').setInputFiles({
    name: 'synthetic-cancel.pdf', mimeType: 'application/pdf', buffer: Buffer.from(syntheticTwoRoomPdf()),
  })
  await expect(page.getByTestId('analysis-pending')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  releaseWorker()
  await expect(page.getByTestId('plan-generation-wizard')).toHaveCount(0)
  const after = await mounted.snapshot()
  expect(after.closeCount).toBe(1)
  expect(after.projectJson).toBe(before.projectJson)
  expect(after.draft.extraction).toBeNull()
  expect(mounted.stored().project).toEqual(originalProject)
  expect(mounted.writes).toEqual([])
})

test('explicit page identity is retained and malformed source failure is actionable without writes', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  await page.getByTestId('plan-source-input').setInputFiles({
    name: 'synthetic-two-pages.pdf', mimeType: 'application/pdf', buffer: Buffer.from(syntheticTwoRoomMultipagePdf()),
  })
  await page.getByLabel('PDF page').fill('2')
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
  let snapshot = await mounted.snapshot()
  expect(snapshot.draft.extraction.source.page).toBe(2)
  expect(snapshot.parseCount).toBe(2)
  expect(snapshot.draft.detection.rooms[0].page).toBe(2)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()

  await mountPlanGenerationWizard(page)
  await page.getByTestId('plan-source-input').setInputFiles({
    name: 'not-a-real-pdf.pdf', mimeType: 'application/pdf', buffer: Buffer.from('synthetic invalid PDF'),
  })
  await expect(page.getByRole('alert')).toContainText('PDF')
  snapshot = await page.evaluate(() => (globalThis as any).planGenerationTest.snapshot())
  expect(snapshot.draft.extraction).toBeNull()
  expect(snapshot.canGenerate).toBe(false)
  expect(mounted.writes).toEqual([])
})

test('strict Generate builds one real candidate, accepts once, and installs only the committed skipped-room record', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page, { delegate: 'strict' })
  const prepared = await delegateResult()
  await completeBasic(page, { bytes: Buffer.from(prepared.strictSourceBase64, 'base64') })
  await page.getByRole('button', { name: 'Save source and company setup', exact: true }).click()
  await expect(page.getByTestId('saved-revision')).toHaveText('2')
  expect(mounted.stored().project.floors[0].width).toBe(1800)
  expect(mounted.stored().project.floors[0].height).toBe(1200)
  await resolveRooms(page, true, 'office')
  await expect.poll(async () => (await mounted.snapshot()).canGenerate).toBe(true)
  const ready = await mounted.snapshot()
  const skippedId = ready.draft.review.rooms.find((room: any) => room.state === 'skipped').detectionId

  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  await expect(page.getByTestId('saved-revision')).toHaveText('3')
  expect(mounted.writes).toHaveLength(2)
  const generationWrite = JSON.parse(mounted.writes[1].body)
  expect(generationWrite.generation.kind).toBe('generation')
  expect(generationWrite.generation.baseRevision).toBe(2)
  expect(generationWrite.revision).toBe(2)
  expect(generationWrite.project).toEqual(generationWrite.generation.candidate)
  expect(mounted.stored().revision).toBe(3)
  expect(mounted.stored().project.engineering.generations).toHaveLength(1)

  const record = mounted.stored().project.engineering.generations[0]
  expect(record.complete).toBe(false)
  expect(record.findings).toHaveLength(1)
  expect(record.findings[0].code).toBe('room-review-unresolved')
  expect(record.request.review.rooms.filter((room: any) => room.state === 'skipped').map((room: any) => room.detectionId)).toEqual([skippedId])
  expect(record.requirements.filter((requirement: any) => requirement.detectionId === skippedId)).toEqual([])
  expect(record.placements.filter((placement: any) => placement.proposal.detectionId === skippedId)).toEqual([])
  const skippedDeviceIds = new Set(record.placements
    .filter((placement: any) => placement.proposal.detectionId === skippedId)
    .flatMap((placement: any) => placement.deviceIds))
  expect([...skippedDeviceIds]).toEqual([])
  expect(record.identities.addresses.filter((identity: any) => skippedDeviceIds.has(identity.deviceId))).toEqual([])
  const generated = await mounted.snapshot()
  expect(generated.generateCallCount).toBe(1)
  expect(generated.acceptedSnapshots).toHaveLength(1)
  expect(generated.acceptedSnapshots[0]).toEqual(mounted.stored())
  expect(generated.draft.result.scene).toEqual(record.scene)
  expect(generated.draft.result.output.sha256).toBe(record.output.sha256)
  expect(generated.draft.result.output.base64).toBeUndefined()
  expect(Buffer.from(generated.resultOutputBase64, 'base64').toString('base64')).toBe(record.output.base64)
  expect(generated.skippedEvidence).toEqual([{
    detectionId: skippedId, requirements: 0, placements: 0, devices: 0, addresses: 0, loads: 0,
  }])
})

test('false or missing committed acceptance installs no result and performs no fallback save', async ({ page }) => {
  const mounted = await readyDraft(page, { delegate: 'false' })
  const before = await mounted.snapshot()
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect.poll(async () => (await mounted.snapshot()).generateCallCount).toBe(1)
  const after = await mounted.snapshot()
  expect(after.acceptedSnapshots).toEqual([])
  expect(after.draft.result).toBeNull()
  expect(after.stage).toBe('rooms')
  expect(after.projectJson).toBe(before.projectJson)
  expect(mounted.writes).toEqual([])
})

test('explicit Save creates an initial neutral company template without hardcoded branding', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page, { initialTemplate: false })
  const original = projectJson(mounted.stored().project)
  await uploadTwoRoom(page)
  await page.getByLabel('Company name').fill('SYNTHETIC NEW COMPANY — NOT A REAL BUSINESS')
  await page.getByRole('button', { name: 'Save source and company setup', exact: true }).click()
  await expect(page.getByTestId('saved-revision')).toHaveText('2')
  expect(mounted.writes).toHaveLength(1)
  const saved = mounted.stored().project
  expect(saved.engineering.companyTemplate.companyName).toBe('SYNTHETIC NEW COMPANY — NOT A REAL BUSINESS')
  expect(saved.engineering.companyTemplate.logo).toBeNull()
  expect(saved.engineering.companyTemplate.contactLines).toEqual([])
  expect(saved.engineering.companyTemplate.layoutVersion).toBe('fa-floor-sheet@1')
  expect(saved.engineering.codeProfile).toEqual(original.engineering.codeProfile)
  expect(JSON.stringify(saved.engineering.companyTemplate)).not.toMatch(/OnGuard|First Response/i)
  await expect(page.getByLabel('Active company template')).toHaveValue(saved.engineering.companyTemplate.id)
})

test('explicit Save source and company setup binds the source/page floor and preserves unrelated project facts', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  const original = projectJson(mounted.stored().project)
  await uploadTwoRoom(page)
  await page.getByLabel('Company name').fill('SYNTHETIC UPDATED COMPANY — NOT A REAL BUSINESS')
  await page.getByRole('button', { name: 'Save source and company setup', exact: true }).click()
  await expect(page.getByTestId('saved-revision')).toHaveText('2')
  expect(mounted.writes).toHaveLength(1)
  const saved = mounted.stored()
  expect(saved.project.name).toBe(original.name)
  expect(saved.project.address).toBe(original.address)
  expect(saved.project.jurisdiction).toBe(original.jurisdiction)
  expect(saved.project.engineering.codeProfile).toEqual(original.engineering.codeProfile)
  expect(saved.project.floors).toHaveLength(1)
  expect(saved.project.floors[0].id).toBe(original.floors[0].id)
  expect(saved.project.floors[0].base).toBe('blank')
  expect(saved.project.floors[0].source).toBe(saved.project.sources[0].id)
  expect(saved.project.floors[0].page).toBe((await mounted.snapshot()).draft.basic.source.page)
  expect(saved.project.floors[0].devices).toEqual(original.floors[0].devices)
  expect(saved.project.floors[0].routes).toEqual(original.floors[0].routes)
  expect(saved.project.sources).toHaveLength(1)
  expect(saved.project.sources[0].type).toBe('pdf')
  const sourceBytes = Buffer.from(saved.project.sources[0].base64, 'base64')
  expect(sourceBytes.equals(Buffer.from(syntheticTwoRoomPdf()))).toBe(true)
  expect(createHash('sha256').update(sourceBytes).digest('hex')).toBe(saved.project.sources[0].id ? (await mounted.snapshot()).draft.basic.source.sha256 : '')
  expect(saved.project.engineering.companyTemplate.companyName).toBe('SYNTHETIC UPDATED COMPANY — NOT A REAL BUSINESS')
  expect(saved.project.engineering.companyTemplate.layoutVersion).toBe('fa-floor-sheet@1')
  expect(saved.project.engineering.companyTemplate.logo).toEqual(original.engineering.companyTemplate.logo)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  expect(mounted.writes).toHaveLength(1)
})

test('Task 11 result preview and exact-byte download perform no generated project save', async ({ page }) => {
  const mounted = await readyDraft(page, {}, false)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  await expect(page.getByRole('img', { name: /SYN-FA-12.*SYNTHETIC TASK 12/ })).toBeVisible()
  await expect(page.getByText('No sheet generation issues.')).toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
  const download = await downloadEvent
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  if (stream) for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  const bytes = Buffer.concat(chunks)
  const snapshot = await mounted.snapshot()
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(snapshot.draft.result.output.sha256)
  expect(Buffer.from(snapshot.resultOutputBase64, 'base64').equals(bytes)).toBe(true)
  await expect(page.getByTestId('saved-revision')).toHaveText('1')
  expect(mounted.writes).toEqual([])
})

test('delayed scale confirmation cannot survive PDF source replacement', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  await completeBasic(page, { confirm: false })
  await holdOperation(page, 'confirmPlanScale')
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expectOperationPending(page, 'confirmPlanScale')

  const replacementBytes = syntheticTwoRoomMultipagePdf()
  const replacementSha = createHash('sha256').update(replacementBytes).digest('hex')
  await replaceSource(page, replacementBytes, 'replacement-two-pages.pdf')
  await expect.poll(async () => (await mounted.snapshot()).draft.basic.source?.sha256).toBe(replacementSha)
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
  const replacement = await mounted.snapshot()
  await releaseOperation(page, 'confirmPlanScale')

  const after = await mounted.snapshot()
  expect(after.draft.basic.source).toEqual(replacement.draft.basic.source)
  expect(after.draft.extraction.digest).toBe(replacement.draft.extraction.digest)
  expect(after.draft.basic.scale).toBeUndefined()
  expect(after.canGenerate).toBe(false)
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')
  const confirmed = await mounted.snapshot()
  expect(confirmed.draft.basic.scale.proposalDigest).toBe(confirmed.draft.scaleProposal.digest)
  expect(confirmed.draft.basic.scale.selectedDimensionId).toBe(confirmed.draft.scaleProposal.selectedDimensionId)
  expect(confirmed.draft.basic.source.sha256).toBe(replacementSha)
})

test('file-selection intent invalidates old readiness before a delayed replacement read', async ({ page }) => {
  const mounted = await readyDraft(page)
  const before = await mounted.snapshot()
  const preservedSetup = {
    construction: before.draft.basic.construction,
    use: before.draft.basic.use,
    panelManufacturer: before.draft.basic.panelManufacturer,
    notificationManufacturer: before.draft.basic.notificationManufacturer,
    equipmentSelection: before.draft.basic.equipmentSelection,
    template: before.draft.basic.template,
    sheet: before.draft.basic.sheet,
  }
  expect(before.canGenerate).toBe(true)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()

  await holdOperation(page, 'confirmPlanScale')
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expectOperationPending(page, 'confirmPlanScale')
  await holdOperation(page, 'fileRead')
  const replacementBytes = syntheticTwoRoomMultipagePdf()
  const replacementSha = createHash('sha256').update(replacementBytes).digest('hex')
  await replaceSource(page, replacementBytes, 'replacement-during-old-scale.pdf')
  await expectOperationPending(page, 'fileRead')

  try {
    await releaseOperation(page, 'confirmPlanScale')
    const staleWindow = await mounted.snapshot()
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
    await expect(page.getByTestId('draft-stage')).toHaveText('basic')
    await expect(page.getByTestId('plan-scale-proposal')).toHaveCount(0)
    await expect(page.getByText(/Source SHA-256/)).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Generated result' })).toHaveCount(0)
    expect(staleWindow.canGenerate).toBe(false)
    expect(staleWindow.draft.basic.source).toBeUndefined()
    expect(staleWindow.draft.basic.scale).toBeUndefined()
    expect(staleWindow.draft.extraction).toBeNull()
    expect(staleWindow.draft.scaleProposal).toBeNull()
    expect(staleWindow.draft.detection).toBeNull()
    expect(staleWindow.draft.review).toBeNull()
    expect(staleWindow.draft.comparisonTarget).toBeNull()
    expect(staleWindow.draft.result).toBeNull()
    expect({
      construction: staleWindow.draft.basic.construction,
      use: staleWindow.draft.basic.use,
      panelManufacturer: staleWindow.draft.basic.panelManufacturer,
      notificationManufacturer: staleWindow.draft.basic.notificationManufacturer,
      equipmentSelection: staleWindow.draft.basic.equipmentSelection,
      template: staleWindow.draft.basic.template,
      sheet: staleWindow.draft.basic.sheet,
    }).toEqual(preservedSetup)
    expect(staleWindow.generateCallCount).toBe(0)
  } finally {
    await releaseOperation(page, 'fileRead')
  }

  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
  await expect.poll(async () => (await mounted.snapshot()).draft.basic.source?.sha256).toBe(replacementSha)
  const replacement = await mounted.snapshot()
  expect(replacement.draft.extraction.source.sha256).toBe(replacementSha)
  expect(replacement.draft.basic.scale).toBeUndefined()
  expect(replacement.canGenerate).toBe(false)
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')
  await resolveRooms(page)
  await expect.poll(async () => (await mounted.snapshot()).canGenerate).toBe(true)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  const generated = await mounted.snapshot()
  expect(generated.generateCallCount).toBe(1)
  expect(generated.generateRequests[0].basic.source.sha256).toBe(replacementSha)
  expect(generated.draft.basic.source.sha256).toBe(replacementSha)
  expect(generated.draft.result).not.toBeNull()
})

test('delayed scale confirmation cannot survive replacement of the current PDF page', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  await uploadTwoRoom(page, syntheticTwoRoomMultipagePdf(), 'synthetic-two-pages.pdf')
  await fillBasic(page)
  await holdOperation(page, 'confirmPlanScale')
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expectOperationPending(page, 'confirmPlanScale')

  await page.getByLabel('PDF page').fill('2')
  await expect.poll(async () => (await mounted.snapshot()).draft.extraction?.source.page).toBe(2)
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
  const replacement = await mounted.snapshot()
  await releaseOperation(page, 'confirmPlanScale')

  const after = await mounted.snapshot()
  expect(after.draft.basic.source.page).toBe(2)
  expect(after.draft.extraction.digest).toBe(replacement.draft.extraction.digest)
  expect(after.draft.basic.scale).toBeUndefined()
  expect(after.canGenerate).toBe(false)
  await page.getByRole('button', { name: 'Confirm scale', exact: true }).click()
  await expect(page.getByTestId('plan-scale-proposal')).toContainText('Scale confirmed')
  const confirmed = await mounted.snapshot()
  expect(confirmed.draft.basic.scale.proposalDigest).toBe(confirmed.draft.scaleProposal.digest)
  expect(confirmed.draft.basic.source.page).toBe(2)
})

for (const operation of ['detectRooms', 'proposePlanScale', 'createRoomReview'] as const) {
  test(`late ${operation} completion cannot replace newer source evidence or parse cache identity`, async ({ page }) => {
    const mounted = await mountPlanGenerationWizard(page)
    await holdOperation(page, operation)
    await replaceSource(page, syntheticTwoRoomPdf(), 'original-two-room.pdf')
    await expectOperationPending(page, operation)

    const replacementBytes = syntheticTwoRoomMultipagePdf()
    const replacementSha = createHash('sha256').update(replacementBytes).digest('hex')
    await replaceSource(page, replacementBytes, 'replacement-two-room.pdf')
    await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
    await expect.poll(async () => (await mounted.snapshot()).draft.basic.source?.sha256).toBe(replacementSha)
    const replacement = await mounted.snapshot()
    expect(replacement.parseCount).toBe(2)
    await releaseOperation(page, operation)

    const after = await mounted.snapshot()
    expect(after.draft.basic.source).toEqual(replacement.draft.basic.source)
    expect(after.draft.extraction.digest).toBe(replacement.draft.extraction.digest)
    expect(after.draft.detection.digest).toBe(replacement.draft.detection.digest)
    expect(after.draft.review.digest).toBe(replacement.draft.review.digest)
    expect(after.draft.scaleProposal.digest).toBe(replacement.draft.scaleProposal.digest)

    await uploadTwoRoom(page, replacementBytes, 'replacement-two-room.pdf')
    const cached = await mounted.snapshot()
    expect(cached.parseCount).toBe(2)
    expect(cached.draft.basic.source.sha256).toBe(replacementSha)
    expect(cached.draft.extraction.digest).toBe(replacement.draft.extraction.digest)
  })
}

test('held Next synchronously rejects competing Skip and Back without changing the pre-release review', async ({ page }) => {
  const mounted = await readyDraft(page, {}, false)
  const before = await mounted.snapshot()
  const callsBefore = before.operationCalls.reviewRoom ?? 0
  await holdOperation(page, 'reviewRoom')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expectOperationPending(page, 'reviewRoom')

  await page.getByRole('button', { name: 'Skip', exact: true }).evaluate((button: HTMLButtonElement) => button.click())
  await page.getByRole('button', { name: 'Back', exact: true }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
  const held = await mounted.snapshot()
  expect(held.draft.review.digest).toBe(before.draft.review.digest)
  expect(held.draft.review.cursor).toBe(before.draft.review.cursor)
  await releaseOperation(page, 'reviewRoom')

  const after = await mounted.snapshot()
  expect(after.operationCalls.reviewRoom ?? 0).toBe(callsBefore + 1)
  expect(after.draft.review.cursor).toBe(1)
  expect(after.draft.review.rooms[0]).toEqual(before.draft.review.rooms[0])
  expect(after.draft.review.rooms[1].state).toBe('confirmed')
})

test('Generate waits for held review and only an explicit later request can accept the current result', async ({ page }) => {
  const mounted = await readyDraft(page, { delegate: 'pending' })
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')
  const before = await mounted.snapshot()
  await holdOperation(page, 'reviewRoom')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expectOperationPending(page, 'reviewRoom')

  try {
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: 'Generate', exact: true }).evaluate((button: HTMLButtonElement) => button.click())
    expect((await mounted.snapshot()).generateCallCount).toBe(0)
    expect((await mounted.snapshot()).draft.review.digest).toBe(before.draft.review.digest)
  } catch (error) {
    await releaseOperation(page, 'reviewRoom')
    await page.evaluate(() => (globalThis as any).planGenerationTest.releaseGenerate())
    throw error
  }
  await releaseOperation(page, 'reviewRoom')
  expect((await mounted.snapshot()).generateCallCount).toBe(0)
  expect((await mounted.snapshot()).draft.result).toBeNull()

  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('generate-pending')).toBeVisible()
  const pending = await mounted.snapshot()
  expect(pending.generateCallCount).toBe(1)
  expect(pending.generateRequests[0].review.digest).toBe(pending.draft.review.digest)
  await page.getByRole('button', { name: 'Back', exact: true }).evaluate((button: HTMLButtonElement) => button.click())
  await page.getByRole('button', { name: 'Next', exact: true }).evaluate((button: HTMLButtonElement) => button.click())
  await page.evaluate(() => (globalThis as any).planGenerationTest.releaseGenerate())
  await expect(page.getByTestId('draft-stage')).toHaveText('result')
  await expect.poll(async () => (await mounted.snapshot()).draft.result !== null).toBe(true)
  const generated = await mounted.snapshot()
  expect(generated.generateCallCount).toBe(1)
  expect(generated.draft.review.digest).toBe(pending.generateRequests[0].review.digest)
  expect(generated.draft.result).not.toBeNull()
})

test('RoomCrop is built once per detection identity across repeated Back and Next transitions', async ({ page }) => {
  const mounted = await mountPlanGenerationWizard(page)
  await completeBasic(page)
  await page.getByRole('button', { name: 'Review rooms' }).click()
  const initial = await mounted.snapshot()
  const [firstId, secondId] = initial.draft.detection.rooms.map((room: any) => room.detectionId)
  expect(initial.cropBuilds).toEqual({ [firstId]: 1 })

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('2 of 2')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('2 of 2')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')

  const after = await mounted.snapshot()
  expect(after.cropBuilds).toEqual({ [firstId]: 1, [secondId]: 1 })
})
