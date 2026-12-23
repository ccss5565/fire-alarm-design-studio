import test from 'node:test'
import assert from 'node:assert/strict'
import { WizardAcceptanceController } from '../src/acceptanceRecovery.ts'
import { syntheticGenerationCandidateInput } from './fixtures/generation-acceptance.mjs'
import * as generation from '../shared/generation.ts'

const fixture = syntheticGenerationCandidateInput().then(async ({ input, evidence }) => ({
  ...(await generation.buildGenerationCandidate({ ...input, evidence })),
  base: input.base,
  evidence,
}))

test('lost response reconciles once on the base or the already reopened fractional project', async () => {
  const { base, candidate, intent } = await fixture
  const updated = '2026-12-22T12:00:00.000Z'
  const snapshot = { project: candidate, revision: 2, updated }
  let saves = 0,
    undo = 0
  const context = {
    before: base,
    revision: 1,
    clean: true,
    leaseCurrent: true,
    available: true,
    onError() {},
    onSuccess(s) {
      assert.deepEqual(s, snapshot)
      undo++
    },
  }
  const transport = {
    query: async () => (saves ? { state: 'committed', revision: 2, updated } : { state: 'absent' }),
    save: async () => {
      saves++
      throw new TypeError('dropped')
    },
    load: async () => snapshot,
  }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(candidate, intent, context, transport), /dropped/)
  assert.equal(controller.locked, true)
  const bytes = controller.serialize()
  for (const current of [false, true]) {
    const restored = WizardAcceptanceController.rehydrate(bytes)
    const ctx = current ? { ...context, before: candidate, revision: 2 } : context
    assert.equal(await restored.accept(candidate, intent, ctx, transport), true)
    assert.equal(await restored.accept(candidate, intent, ctx, transport), true)
    assert.equal(undo, 1)
    assert.equal(saves, 1)
  }
  const bad = WizardAcceptanceController.rehydrate(bytes)
  await assert.rejects(
    bad.accept(candidate, intent, context, {
      ...transport,
      load: async () => ({ ...snapshot, project: base }),
    }),
    /match/,
  )
  assert.equal(bad.locked, true)
  assert.equal(undo, 1)
})

test('committed inspection detects damaged seals, changed source and stale electrical inputs', async () => {
  const { candidate, record, evidence } = await fixture
  const inspect = (project, catalogPackages = []) =>
    generation.inspectCommittedGeneration({
      project,
      generationId: record.generationId,
      catalogPackages,
    })
  const before = JSON.stringify(candidate)
  const replay = await inspect(candidate)
  assert.deepEqual(replay.integrity, [])
  assert.equal(replay.replay, 'sealed-generation-evidence')
  assert.deepEqual(replay.currentElectrical, record.electrical)
  for (const change of [
    (r) => (r.digest = '0'.repeat(64)),
    (r) => (r.output.base64 = 'AAAA'),
    (r) => (r.output.sha256 = '0'.repeat(64)),
    (r) => (r.scene.observations.sheet.title = 'wrong'),
    (r) => (r.equipment.panel = null),
    (r, p) => (p.sources[0].base64 = 'AAAA'),
    (r, p) => p.worksheet.hours++,
  ]) {
    const project = structuredClone(candidate)
    change(project.engineering.generations[0], project)
    const result = await inspect(project)
    assert.equal(result.replay, 'integrity-blocked', String(change))
    assert.ok(result.integrity.length)
    assert.equal(result.currentElectrical, null)
  }
  const noManual = await inspect(candidate, evidence.catalogPackages)
  assert.deepEqual(noManual.integrity, [])
  assert.equal(noManual.replay, 'sealed-generation-evidence')
  const packages = structuredClone(evidence.catalogPackages)
  packages[0].models[0].model = 'changed'
  assert.equal((await inspect(candidate, packages)).replay, 'integrity-blocked')
  const comparison = await generation.compareGenerationPdf(record)
  assert.equal(comparison.bytesMatch, true)
  assert.equal(comparison.sceneMatches, true)
  assert.equal(comparison.libraryChanged, false)
  const otherVersion = await generation.compareGenerationPdf(record, async (scene) => ({
    bytes: new Uint8Array([1, 2, 3]),
    sceneDigest: scene.digest,
    pdfLibVersion: 'simulated-2.0',
    generatorVersion: record.output.generatorVersion,
  }))
  assert.equal(otherVersion.bytesMatch, false)
  assert.equal(otherVersion.sceneMatches, true)
  assert.equal(otherVersion.libraryChanged, true)
  const { structuralDigest } = await import('../shared/planGeneration.ts')
  const altered = structuredClone(candidate)
  const modified = altered.engineering.generations[0]
  modified.electrical.calculation.circuits[0].drop = 0
  const { digest, ...unsigned } = modified
  modified.digest = await structuralDigest(unsigned)
  assert.ok((await inspect(altered)).integrity.some((f) => f.code === 'generation-result-mismatch'))
  const damaged = structuredClone(record)
  damaged.output.base64 = 'AAAA'
  let called = false
  await assert.rejects(
    generation.compareGenerationPdf(damaged, () => {
      called = true
    }),
    /damaged/,
  )
  assert.equal(called, false)
  assert.equal(JSON.stringify(candidate), before)
})

test('changed bytes cannot reuse an ID, discard permits only a new draft, and a successful PUT loads the actual snapshot', async () => {
  const { candidate, intent, base, evidence } = await fixture
  const updated = '2026-12-22T12:00:00.000Z'
  const controller = new WizardAcceptanceController()
  let saves = 0,
    loads = 0,
    installed = 0
  const context = {
    before: base,
    revision: 1,
    clean: true,
    leaseCurrent: true,
    available: true,
    onError() {},
    onSuccess() {
      installed++
    },
  }
  const transport = {
    query: async () => ({ state: 'absent' }),
    save: async () => {
      saves++
      return { acceptance: { state: 'retryable', code: 'acceptance-interrupted' } }
    },
    load: async () => {
      throw Error('unexpected')
    },
  }
  assert.equal(await controller.accept(candidate, intent, context, transport), false)
  assert.equal(saves, 1)
  const changed = { ...candidate, name: 'changed' }
  await assert.rejects(controller.accept(changed, intent, context, transport), /match|changed/)
  const next = await generation.buildGenerationCandidate({
    base,
    baseRevision: 1,
    acceptanceId: crypto.randomUUID(),
    generatedBy: candidate.engineering.generations[0].generatedBy,
    generatedAt: intent.candidateTimestamp,
    request: candidate.engineering.generations[0].request,
    comparison: null,
    evidence,
  })
  await assert.rejects(controller.accept(next.candidate, next.intent, context, transport), /Discard/)
  assert.equal(controller.discard(intent.acceptanceId), true)
  assert.equal(controller.hasRecovery, false)
  assert.equal(WizardAcceptanceController.rehydrate(controller.serialize()).hasRecovery, false)
  const committed = { project: next.candidate, revision: 2, updated }
  assert.equal(
    await controller.accept(next.candidate, next.intent, context, {
      query: transport.query,
      save: async () => {
        saves++
        return { revision: 2, updated }
      },
      load: async () => {
        loads++
        return committed
      },
    }),
    true,
  )
  assert.deepEqual({ saves, loads, installed }, { saves: 2, loads: 1, installed: 1 })
})

test('404 loading a successful generation PUT stays locked until the committed snapshot can be adopted', async () => {
  const { ApiError } = await import('../src/acceptanceRecovery.ts')
  const { base, candidate, intent } = await fixture
  const updated = '2026-12-22T12:00:00.000Z'
  const controller = new WizardAcceptanceController()
  let saves = 0,
    installs = 0
  const context = {
    before: base,
    revision: 1,
    clean: true,
    leaseCurrent: true,
    available: true,
    onError() {},
    onSuccess() {
      installs++
    },
  }
  const transport = {
    query: async () => (saves ? { state: 'committed', revision: 2, updated } : { state: 'absent' }),
    save: async () => {
      saves++
      return { revision: 2, updated }
    },
    load: async () => {
      throw new ApiError(404, null, 'missing snapshot')
    },
  }
  await assert.rejects(controller.accept(candidate, intent, context, transport), /missing snapshot/)
  assert.equal(controller.locked, true)
  assert.equal(controller.discard(intent.acceptanceId), false)
  assert.equal(
    await controller.accept(candidate, intent, context, {
      ...transport,
      load: async () => ({ project: candidate, revision: 2, updated }),
    }),
    true,
  )
  assert.deepEqual({ saves, installs }, { saves: 1, installs: 1 })
})

test('fresh catalog validation requires every original manual and rejects substituted bytes', async () => {
  const { onePageVectorPdf } = await import('./fixtures/vectorDocuments.mjs')
  const manual = onePageVectorPdf({
    widthPt: 200,
    heightPt: 200,
    operators: '10 10 m 100 100 l S',
    text: [],
  })
  const { input, evidence } = await syntheticGenerationCandidateInput({ manual })
  const { candidate, record } = await generation.buildGenerationCandidate({ ...input, evidence })
  const inspect = (readManual) =>
    generation.inspectCommittedGeneration({
      project: candidate,
      generationId: record.generationId,
      catalogPackages: evidence.catalogPackages,
      readManual,
    })
  assert.equal((await inspect(async () => manual)).replay, 'fresh-validation')
  assert.equal((await inspect(async () => null)).replay, 'sealed-generation-evidence')
  assert.equal((await inspect(async () => new Uint8Array(3))).replay, 'integrity-blocked')
})
