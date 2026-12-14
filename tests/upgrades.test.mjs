import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePackageRevisions, buildProjectUpgrade } from '../shared/upgrades.ts'
import { contentDigest } from '../shared/canonical.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import { makeProject } from '../shared/design.ts'
import { createCalculationRun } from '../src/engineeringActions.ts'
import { syntheticAppliancePackage } from './fixtures/catalog.mjs'

const oldModel = syntheticAppliancePackage.models[0]
const oldWithoutDigest = { ...syntheticAppliancePackage, models: [oldModel] }
const oldSyntheticPackage = { ...oldWithoutDigest, digest: await contentDigest(oldWithoutDigest) }
const correctedWithoutDigest = {
  ...oldWithoutDigest,
  revision: 2,
  models: [{
    ...oldModel,
    revision: 2,
    facts: oldModel.facts.map((fact) => ({
      ...fact,
      revision: 2,
      value: '600',
      verification: 'source-checked',
      verifier: 'Reviewer B',
      verifiedAt: '2026-12-13T01:00:00.000Z',
      supersedes: { id: fact.id, revision: fact.revision },
    })),
  }],
}
const correctedSyntheticPackage = {
  ...correctedWithoutDigest,
  digest: await contentDigest(correctedWithoutDigest),
}
const baseProject = makeProject('Pinned synthetic')
const selection = await sealSnapshot({
  selectionId: 'synthetic-selection',
  package: { packageId: oldSyntheticPackage.id, revision: 1, digest: oldSyntheticPackage.digest },
  model: oldModel,
  sources: oldSyntheticPackage.sources,
  compatibility: [],
  target: { kind: 'worksheet', id: baseProject.id },
  appliedFields: [],
  appliedAt: '2026-12-13T00:00:00.000Z',
  appliedBy: 'Fixture',
})
const pinnedSyntheticProject = {
  revision: 1,
  project: {
    ...baseProject,
    engineering: {
      catalogPackages: [{ packageId: oldSyntheticPackage.id, revision: 1, digest: oldSyntheticPackage.digest }],
      rulePackages: [],
      selections: [selection],
      calculationRuns: [],
    },
  },
}
const originalProjectBytes = JSON.stringify(pinnedSyntheticProject.project)
const reviews = [{
  id: 'synthetic-attestation', kind: 'catalog', packageId: oldSyntheticPackage.id, revision: 1,
  digest: oldSyntheticPackage.digest, subjectDigest: oldSyntheticPackage.digest, gate: 'G4',
  reviewer: 'Synthetic reviewer', at: '2026-12-13T00:00:00.000Z', scope: 'package',
  decision: 'reviewed', note: 'Synthetic only',
}]

test('comparison identifies affected selections and invalidated reviews without depending on display order', async () => {
  const reordered = {
    ...correctedSyntheticPackage,
    sources: [...correctedSyntheticPackage.sources].reverse(),
    models: [...correctedSyntheticPackage.models].reverse(),
    compatibility: [...correctedSyntheticPackage.compatibility].reverse(),
  }
  reordered.digest = await contentDigest(reordered)
  const comparison = comparePackageRevisions(oldSyntheticPackage, reordered, pinnedSyntheticProject, reviews)
  assert.ok(comparison.changes.some((change) => change.kind === 'fact-changed' && change.factId === 'synthetic-current'))
  assert.ok(comparison.affectedSelections.includes('synthetic-selection'))
  assert.ok(comparison.invalidatedAttestations.includes('synthetic-attestation'))
  assert.equal(comparison.projectRevision, pinnedSyntheticProject.revision)
  assert.deepEqual(comparison.oldPin, pinnedSyntheticProject.project.engineering.catalogPackages[0])
  assert.deepEqual(comparison.newPin, { packageId: correctedSyntheticPackage.id, revision: 2, digest: reordered.digest })
})

test('cancel is non-mutating and upgrade creates a resealed candidate instead of saving', async () => {
  const comparison = comparePackageRevisions(oldSyntheticPackage, correctedSyntheticPackage, pinnedSyntheticProject, reviews)
  const candidate = await buildProjectUpgrade(pinnedSyntheticProject, comparison, correctedSyntheticPackage)
  await assert.rejects(
    buildProjectUpgrade({ ...pinnedSyntheticProject, revision: 2 }, comparison, correctedSyntheticPackage),
    /revision/,
  )
  await assert.rejects(buildProjectUpgrade(pinnedSyntheticProject, comparison, oldSyntheticPackage), /digest|revision/)
  assert.equal(candidate.engineering.catalogPackages[0].revision, 2)
  assert.equal(candidate.engineering.selections[0].content.model.facts[0].value, '600')
  assert.notEqual(candidate.engineering.selections[0].digest, selection.digest)
  assert.equal(pinnedSyntheticProject.project.engineering.catalogPackages[0].revision, 1)
  assert.equal(JSON.stringify(pinnedSyntheticProject.project), originalProjectBytes)
})


test('a corrected source fact appends a recalculated conflict and preserves manual overrides', async () => {
  const ruleWithoutDigest = {
    id: 'studio.current', packageId: 'studio.electrical', revision: 1,
    title: 'Synthetic sourced continuous reserve', kind: 'studio-policy',
    operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'mA', sourceRequired: true },
      limit: { type: 'decimal', unit: 'mA', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic Studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: ['synthetic-current'],
  }
  const rule = { ...ruleWithoutDigest, digest: await contentDigest(ruleWithoutDigest) }
  const context = {
    catalogPackages: pinnedSyntheticProject.project.engineering.catalogPackages,
    rulePackages: [{ packageId: rule.packageId, revision: 1, digest: 'b'.repeat(64) }],
    selections: [{ selectionId: selection.content.selectionId, digest: selection.digest }],
    models: [{ id: oldModel.id, revision: oldModel.revision }],
    facts: [{ id: oldModel.facts[0].id, revision: oldModel.facts[0].revision }],
    sources: [oldModel.facts[0].source.digest],
    assertions: [], settings: { candela: '15' }, assignments: [], routes: [], calibration: [],
    codeProfile: null, operationVersions: ['continuous-capacity@1'],
  }
  const manualOverrides = [{
    path: 'limit',
    value: { value: '1900', unit: 'mA', verification: 'unverified' },
    reason: 'Preserve this separate manual input during the upgrade',
  }]
  const oldRun = await createCalculationRun({
    project: pinnedSyntheticProject.project,
    actor: 'admin',
    context,
    inputs: {
      used: { value: '500', unit: 'mA', verification: 'source-checked', factId: 'synthetic-current' },
      limit: { value: '2000', unit: 'mA', verification: 'unverified' },
    },
    units: { used: 'mA', limit: 'mA' },
    ruleDefinitions: [rule],
    sourceFacts: [oldModel.facts[0]],
    manualOverrides,
    assumptions: ['Synthetic upgrade fixture'],
  })
  assert.equal(oldRun.content.findings[0].outcome, 'Pass')
  const snapshot = {
    ...pinnedSyntheticProject,
    project: {
      ...pinnedSyntheticProject.project,
      engineering: {
        ...pinnedSyntheticProject.project.engineering,
        calculationRuns: [oldRun],
      },
    },
  }
  const originalRunBytes = JSON.stringify(oldRun)
  const comparison = comparePackageRevisions(oldSyntheticPackage, correctedSyntheticPackage, snapshot, reviews)
  assert.ok(comparison.affectedRuns.includes(oldRun.content.runId))
  assert.equal(comparison.findings.changed.length, 1)
  assert.equal(comparison.findings.changed[0].before.outcome, 'Pass')
  assert.equal(comparison.findings.changed[0].after.outcome, 'Requires Professional Review')
  const candidate = await buildProjectUpgrade(snapshot, comparison, correctedSyntheticPackage)
  assert.equal(candidate.engineering.calculationRuns.length, 2)
  assert.equal(JSON.stringify(candidate.engineering.calculationRuns[0]), originalRunBytes)
  const appended = candidate.engineering.calculationRuns[1].content
  assert.equal(appended.findings[0].outcome, 'Requires Professional Review')
  assert.equal(appended.findings[0].code, 'source-fact-conflict')
  assert.equal(appended.findings.some((finding) => finding.outcome === 'Pass'), false)
  assert.equal(appended.sourceFacts[0].value, '600')
  assert.deepEqual(appended.inputs, oldRun.content.inputs)
  assert.deepEqual(appended.manualOverrides, manualOverrides)
  assert.deepEqual(comparison.findings.changed[0].after, appended.findings[0])
})

async function reseal(value) {
  const { digest, ...content } = value
  return { ...content, digest: await contentDigest(content) }
}

function continuousDefinition(packageId, revision = 1) {
  return reseal({
    id: 'studio.continuous', packageId, revision,
    title: 'Synthetic continuous reserve', kind: 'studio-policy',
    operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic Studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: [],
  })
}

function ruleContext(pin) {
  return {
    catalogPackages: [], rulePackages: [pin], selections: [], models: [], facts: [], sources: [],
    assertions: [], settings: {}, assignments: [], routes: [], calibration: [], codeProfile: null,
    operationVersions: ['continuous-capacity@1'],
  }
}

test('rule package upgrades recompute findings and removed definitions are explicit conflicts', async () => {
  const packageId = 'studio.upgrade'
  const oldDefinition = await continuousDefinition(packageId)
  const oldWithoutDigest = {
    kind: 'rules', id: packageId, revision: 1, definitions: [oldDefinition], codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture', reason: 'Synthetic rules', rollbackOf: null,
  }
  const oldPackage = await reseal(oldWithoutDigest)
  const changedDefinition = await reseal({
    ...oldDefinition, revision: 2, threshold: { output: 'remaining', comparison: 'gte', value: '2' },
  })
  const changedPackage = await reseal({ ...oldWithoutDigest, revision: 2, definitions: [changedDefinition] })
  const removedPackage = await reseal({ ...oldWithoutDigest, revision: 2, definitions: [] })
  const pin = { packageId, revision: 1, digest: oldPackage.digest }
  const project = {
    ...makeProject('Rule upgrade'),
    engineering: { catalogPackages: [], rulePackages: [pin], selections: [], calculationRuns: [] },
  }
  const run = await createCalculationRun({
    project, actor: 'admin', context: ruleContext(pin),
    inputs: {
      used: { value: '1', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [oldDefinition], sourceFacts: [],
    manualOverrides: [], assumptions: [],
  })
  const snapshot = {
    revision: 4,
    project: { ...project, engineering: { ...project.engineering, calculationRuns: [run] } },
  }
  const originalBytes = JSON.stringify(snapshot.project)
  const comparison = comparePackageRevisions(oldPackage, changedPackage, snapshot, [])
  assert.equal(comparison.kind, 'rules')
  assert.equal(comparison.ruleDefinitions.changed.length, 1)
  assert.equal(comparison.runPreviews[0].findings[0].outcome, 'Fail')
  const candidate = await buildProjectUpgrade(snapshot, comparison, changedPackage, 'admin')
  assert.equal(candidate.engineering.rulePackages[0].revision, 2)
  assert.equal(candidate.engineering.calculationRuns.length, 2)
  assert.equal(candidate.engineering.calculationRuns[1].content.findings[0].outcome, 'Fail')
  assert.equal(JSON.stringify(snapshot.project), originalBytes)

  const removed = comparePackageRevisions(oldPackage, removedPackage, snapshot, [])
  assert.ok(removed.conflicts.some((conflict) => conflict.includes(oldDefinition.id)))
  assert.equal(removed.runPreviews.length, 0)
  await assert.rejects(buildProjectUpgrade(snapshot, removed, removedPackage, 'admin'), /conflict/i)
})

test('a removed sourced fact blocks an affected run instead of silently replaying without evidence', async () => {
  const removedWithoutDigest = {
    ...correctedWithoutDigest,
    models: [{ ...correctedWithoutDigest.models[0], factIds: [], facts: [] }],
  }
  const removedPackage = await reseal(removedWithoutDigest)
  const definition = await reseal({
    ...await continuousDefinition('studio.fact-removal'),
    sourceFactIds: ['synthetic-current'],
    inputs: {
      used: { type: 'decimal', unit: 'mA', sourceRequired: true },
      limit: { type: 'decimal', unit: 'mA', sourceRequired: false },
    },
  })
  const rulePin = { packageId: definition.packageId, revision: 1, digest: 'b'.repeat(64) }
  const context = {
    ...ruleContext(rulePin),
    catalogPackages: pinnedSyntheticProject.project.engineering.catalogPackages,
    selections: [{ selectionId: selection.content.selectionId, digest: selection.digest }],
    models: [{ id: oldModel.id, revision: oldModel.revision }],
    facts: [{ id: oldModel.facts[0].id, revision: oldModel.facts[0].revision }],
    sources: [oldModel.facts[0].source.digest],
  }
  const run = await createCalculationRun({
    project: pinnedSyntheticProject.project, actor: 'admin', context,
    inputs: {
      used: { value: '500', unit: 'mA', verification: 'source-checked', factId: 'synthetic-current' },
      limit: { value: '2000', unit: 'mA', verification: 'unverified' },
    },
    units: { used: 'mA', limit: 'mA' }, ruleDefinitions: [definition],
    sourceFacts: [oldModel.facts[0]], manualOverrides: [], assumptions: [],
  })
  const snapshot = {
    ...pinnedSyntheticProject,
    project: {
      ...pinnedSyntheticProject.project,
      engineering: { ...pinnedSyntheticProject.project.engineering, calculationRuns: [run] },
    },
  }
  const comparison = comparePackageRevisions(oldSyntheticPackage, removedPackage, snapshot, [])
  assert.ok(comparison.conflicts.some((conflict) => conflict.includes('synthetic-current')))
  assert.equal(comparison.runPreviews.length, 0)
  await assert.rejects(buildProjectUpgrade(snapshot, comparison, removedPackage), /conflict/i)
})
