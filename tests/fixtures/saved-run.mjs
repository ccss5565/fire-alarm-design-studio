import { readFileSync } from 'node:fs'
import { contentDigest } from '../../shared/canonical.ts'
import { runInputDigest, sealSnapshot } from '../../shared/engineering.ts'
import { createCalculationRun } from '../../src/engineeringActions.ts'
import { syntheticAppliancePackage } from './catalog.mjs'

export async function sealedSyntheticCalculationRun() {
  const fixture = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))
    .find((row) => row.fixtureId === 'continuous-hand-derived-example')
  const expectedFinding = fixture.expectedFindings[0]
  const withoutDigest = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Synthetic Studio continuous reserve', kind: 'studio-policy',
    operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: expectedFinding.explanation, sourceLocators: [],
    professionalReview: 'none', verification: 'source-checked', jurisdiction: null,
    adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [],
  }
  const definition = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  const inputs = {
    used: { value: fixture.inputs.used, unit: 'A', verification: 'source-checked' },
    limit: { value: fixture.inputs.limit, unit: 'A', verification: 'source-checked' },
  }
  const context = {
    catalogPackages: [],
    rulePackages: [{ packageId: definition.packageId, revision: 1, digest: 'b'.repeat(64) }],
    selections: [], models: [], facts: [], sources: [], assertions: [], settings: {},
    assignments: [], routes: [], calibration: [], codeProfile: null,
    operationVersions: ['continuous-capacity@1'],
  }
  const basis = {
    inputs, units: { used: 'A', limit: 'A' }, context,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  }
  const { unit: _unit, ...outputs } = fixture.expected
  const run = await sealSnapshot({
    runId: 'synthetic-run', createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
    ...basis, inputDigest: await runInputDigest(basis),
    formulaIds: ['continuous-capacity@1'], ruleDefinitions: [definition], sourceFacts: [],
    outputs, findings: fixture.expectedFindings, reviewReferences: [],
  })
  return { run, fixture, definition }
}

export async function sealedSourcedCalculationRun(project, actor = 'Fixture') {
  const model = syntheticAppliancePackage.models[0]
  const withoutDigest = { ...syntheticAppliancePackage, models: [model] }
  const catalogPackage = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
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
  const definition = { ...ruleWithoutDigest, digest: await contentDigest(ruleWithoutDigest) }
  const ruleWithoutPackageDigest = {
    kind: 'rules', id: definition.packageId, revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
    reason: 'Synthetic saved-run fixture', rollbackOf: null,
  }
  const rulePackage = { ...ruleWithoutPackageDigest, digest: await contentDigest(ruleWithoutPackageDigest) }
  const pin = { packageId: catalogPackage.id, revision: 1, digest: catalogPackage.digest }
  const rulePin = { packageId: rulePackage.id, revision: 1, digest: rulePackage.digest }
  const selection = await sealSnapshot({
    selectionId: 'saved-run-selection', package: pin, model,
    sources: catalogPackage.sources, compatibility: [],
    target: { kind: 'worksheet', id: project.id },
    appliedFields: [{ path: 'worksheet.nacMa', factId: 'synthetic-current', previousValue: null, previousSource: null }],
    appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: actor,
  })
  const context = {
    catalogPackages: [pin], rulePackages: [rulePin],
    selections: [{ selectionId: selection.content.selectionId, digest: selection.digest }],
    models: [{ id: model.id, revision: model.revision }],
    facts: [{ id: model.facts[0].id, revision: model.facts[0].revision }],
    sources: [model.facts[0].source.digest], assertions: [],
    settings: { candela: '15', waveform: 'filtered-dc' },
    assignments: [], routes: [], calibration: [], codeProfile: null,
    operationVersions: ['continuous-capacity@1'],
  }
  const engineering = {
    catalogPackages: [pin], rulePackages: [rulePin], selections: [selection], calculationRuns: [],
  }
  const run = await createCalculationRun({
    project: { ...project, engineering }, actor, context,
    inputs: {
      used: { value: '500', unit: 'mA', verification: 'source-checked', factId: 'synthetic-current' },
      limit: { value: '2000', unit: 'mA', verification: 'unverified' },
    },
    units: { used: 'mA', limit: 'mA' }, ruleDefinitions: [definition], sourceFacts: [model.facts[0]],
    manualOverrides: [{
      path: 'limit', value: { value: '2000', unit: 'mA', verification: 'unverified' },
      reason: 'Independent manual limit retained in sealed evidence',
    }],
    assumptions: ['Synthetic saved-run fixture'],
  })
  engineering.calculationRuns = [run]
  return { catalogPackage, rulePackage, selection, run, engineering }
}
