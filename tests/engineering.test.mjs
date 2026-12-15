import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, projectSchema } from '../shared/design.ts'
import {
  engineeringSchema,
  runInputDigest,
  sealSnapshot,
  verifyEngineeringIntegrity,
  verifySnapshot,
} from '../shared/engineering.ts'
import { validateEngineeringTransition } from '../server/engineering.ts'
import { openCatalog } from '../server/catalog.ts'
import { contentDigest } from '../shared/canonical.ts'
import { evaluateRulePackage } from '../shared/rules.ts'
import {
  syntheticModel,
  syntheticFact,
  syntheticPackage,
  syntheticPin,
  syntheticSource,
  unavailableCatalog,
} from './fixtures/catalog.mjs'

const empty = () => ({ catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] })

async function selection(overrides = {}) {
  return sealSnapshot({
    selectionId: 'selection-1', package: syntheticPin(), model: syntheticModel(),
    sources: [syntheticSource()], compatibility: [],
    target: { kind: 'worksheet', id: 'worksheet-1' },
    appliedFields: [], appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: 'Fixture',
    ...overrides,
  })
}

async function calculationFixture() {
  const withoutDigest = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Studio policy, not law or a manufacturer limit.', sourceLocators: [],
    professionalReview: 'none', verification: 'source-checked', jurisdiction: null,
    adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [],
  }
  const definition = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  const ruleWithoutDigest = {
    kind: 'rules', id: definition.packageId, revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture', reason: 'Synthetic rules', rollbackOf: null,
  }
  const rulesPackage = { ...ruleWithoutDigest, digest: await contentDigest(ruleWithoutDigest) }
  const context = {
    catalogPackages: [], rulePackages: [{ packageId: definition.packageId, revision: 1, digest: rulesPackage.digest }],
    selections: [], models: [], facts: [], sources: [], assertions: [], settings: {},
    assignments: [], routes: [], calibration: [], codeProfile: null, operationVersions: ['continuous-capacity@1'],
  }
  const basis = {
    inputs: {
      used: { value: '1.5', unit: 'A', verification: 'source-checked' },
      limit: { value: '2', unit: 'A', verification: 'source-checked' },
    },
    units: { used: 'A', limit: 'A' }, context, manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  }
  const evaluated = evaluateRulePackage({
    definitions: [definition], inputs: basis.inputs, sourceFacts: [], context,
  })
  const run = await sealSnapshot({
    runId: 'synthetic-run', createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
    ...basis, inputDigest: await runInputDigest(basis), formulaIds: ['continuous-capacity@1'],
    ruleDefinitions: [definition], sourceFacts: [], outputs: evaluated.outputs,
    findings: evaluated.findings, reviewReferences: [],
  })
  return { run, rulesPackage }
}

async function calculationRun() {
  return (await calculationFixture()).run
}

test('legacy schema one stays unchanged and snapshots are content addressed', async () => {
  const old = makeProject('Legacy')
  assert.equal(projectSchema.safeParse(old).success, true)
  assert.equal('engineering' in old, false)
  const envelope = await selection({ target: { kind: 'worksheet', id: old.id } })
  assert.equal((await verifySnapshot(envelope)).valid, true)
  const corrupted = {
    ...envelope,
    content: { ...envelope.content, model: { ...envelope.content.model, model: 'Changed' } },
  }
  assert.equal((await verifySnapshot(corrupted)).valid, false)
  const engineering = { ...empty(), catalogPackages: [syntheticPin()], selections: [corrupted] }
  assert.ok((await verifyEngineeringIntegrity(engineering)).some((finding) => finding.code === 'snapshot-digest-mismatch'))
  assert.equal(projectSchema.safeParse({ ...old, engineering: await (async () => ({ ...empty(), catalogPackages: [syntheticPin()], selections: [envelope] }))() }).success, true)
  assert.equal(projectSchema.safeParse({ ...old, schema: 2 }).success, false)
  assert.equal(projectSchema.safeParse({ ...old, engineering: { ...empty(), unknown: true } }).success, false)
  assert.equal(projectSchema.safeParse({ ...old, engineering: { ...empty(), catalogPackages: [{ ...syntheticPin(), digest: 'not-a-digest' }] } }).success, false)
})

test('strict engineering rejects duplicate IDs, missing pinpoints and implicit numeric run inputs', async () => {
  const selected = await selection()
  const run = await calculationRun()
  assert.equal(engineeringSchema.safeParse({ ...empty(), selections: [selected, selected] }).success, false)
  assert.equal(engineeringSchema.safeParse({ ...empty(), calculationRuns: [run, run] }).success, false)
  const incompleteFact = syntheticFact({
    value: null, unit: null, conditions: null, source: null, locator: null,
    verification: 'incomplete', verifier: null, verifiedAt: null, reviewNote: null,
  })
  const missingPinpoint = await selection({
    model: syntheticModel({ verification: 'incomplete', facts: [incompleteFact] }),
  })
  assert.equal(engineeringSchema.safeParse({ ...empty(), selections: [missingPinpoint] }).success, false)
  const implicit = structuredClone(run)
  implicit.content.inputs.used.value = 0.5
  assert.equal(engineeringSchema.safeParse({ ...empty(), calculationRuns: [implicit] }).success, false)
  const wrongUnit = structuredClone(run)
  wrongUnit.content.units.used = 'V'
  assert.equal(engineeringSchema.safeParse({ ...empty(), calculationRuns: [wrongUnit] }).success, false)
})

test('malformed and digest-corrupted evidence returns diagnostics without passing', async () => {
  const malformed = { ...empty(), selections: [{ content: { selectionId: 'broken' }, digest: 'a'.repeat(64) }] }
  const malformedFindings = await verifyEngineeringIntegrity(malformed)
  assert.ok(malformedFindings.some((finding) => finding.code === 'engineering-schema-invalid'))
  assert.ok(malformedFindings.every((finding) => finding.outcome === 'Requires Professional Review'))
  const run = await calculationRun()
  const edited = await sealSnapshot({
    ...run.content,
    inputs: { ...run.content.inputs, used: { ...run.content.inputs.used, value: '999' } },
  })
  const findings = await verifyEngineeringIntegrity({ ...empty(), calculationRuns: [edited] })
  assert.ok(findings.some((finding) => finding.code === 'input-digest-mismatch'))
  assert.ok(!findings.some((finding) => finding.outcome === 'Pass'))
  const originalDigest = await runInputDigest(run.content)
  assert.equal(originalDigest, await runInputDigest({ ...run.content, outputs: { remaining: 'different' } }))
  assert.notEqual(originalDigest, await runInputDigest({
    ...run.content, context: { ...run.content.context, settings: { waveform: 'filtered-dc' } },
  }))
})

test('only changed engineering needs exact installed packages and immutable selections', async (t) => {
  const before = empty()
  const after = { ...before, catalogPackages: [syntheticPin()] }
  await assert.rejects(validateEngineeringTransition(before, after, unavailableCatalog), /source-unavailable/)
  await assert.doesNotReject(validateEngineeringTransition(after, after, unavailableCatalog))
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  await store.importPackage(syntheticPackage)
  await assert.doesNotReject(validateEngineeringTransition(before, after, store))
  await assert.rejects(validateEngineeringTransition(before, {
    ...after, catalogPackages: [{ ...syntheticPin(), digest: 'a'.repeat(64) }],
  }, store), /digest-conflict/)
  const selected = await selection()
  const withSelection = { ...after, selections: [selected] }
  await assert.doesNotReject(validateEngineeringTransition(after, withSelection, store))
  await assert.doesNotReject(validateEngineeringTransition(withSelection, withSelection, unavailableCatalog))
  const changed = await sealSnapshot({ ...selected.content, model: { ...selected.content.model, revision: 2 } })
  await assert.rejects(validateEngineeringTransition(after, { ...after, selections: [changed] }, store), /digest-conflict/)
  const pendingRun = await calculationRun()
  await assert.rejects(validateEngineeringTransition(withSelection, {
    ...withSelection,
    rulePackages: pendingRun.content.context.rulePackages,
    calculationRuns: [pendingRun],
  }, store, { project: makeProject('Pending run'), actor: 'Fixture' }), /source-unavailable/)
})

test('new runs require server attribution, exact packages, and canonical recomputation', async (t) => {
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  const { run, rulesPackage } = await calculationFixture()
  await store.importPackage(rulesPackage)
  const after = {
    ...empty(),
    rulePackages: [{ packageId: rulesPackage.id, revision: rulesPackage.revision, digest: rulesPackage.digest }],
    calculationRuns: [run],
  }
  const authority = { project: makeProject('Run authority'), actor: 'Fixture' }
  await assert.doesNotReject(validateEngineeringTransition(empty(), after, store, authority))
  await assert.rejects(validateEngineeringTransition(empty(), after, store), /project authority|actor/)
  const wrongActor = await sealSnapshot({ ...run.content, createdBy: 'Someone else' })
  await assert.rejects(validateEngineeringTransition(empty(), {
    ...after, calculationRuns: [wrongActor],
  }, store, authority), /actor/)
  const wrongOutputs = await sealSnapshot({ ...run.content, outputs: { remaining: '999' } })
  await assert.rejects(validateEngineeringTransition(empty(), {
    ...after, calculationRuns: [wrongOutputs],
  }, store, authority), /outputs|findings|canonical/)
  await assert.rejects(validateEngineeringTransition(after, {
    ...after, calculationRuns: [wrongOutputs],
  }, store, authority), /cannot be edited|immutable|changed/)
  await assert.doesNotReject(validateEngineeringTransition(after, after, unavailableCatalog, authority))
})

test('package pin changes resolve exact immutable revisions, not current defaults', async (t) => {
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  await store.importPackage(syntheticPackage)
  const valid = { ...empty(), catalogPackages: [syntheticPin()] }
  await assert.doesNotReject(validateEngineeringTransition(empty(), valid, store))
  const otherRevision = { ...syntheticPackage, revision: 2, digest: '0'.repeat(64) }
  await assert.rejects(validateEngineeringTransition(valid, {
    ...valid, catalogPackages: [{ packageId: otherRevision.id, revision: 2, digest: otherRevision.digest }],
  }, store), /source-unavailable/)
})
