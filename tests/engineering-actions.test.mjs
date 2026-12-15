import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject } from '../shared/design.ts'
import { runInputDigest, sealSnapshot } from '../shared/engineering.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  buildSelectionSnapshot,
  applyCatalogGroup,
  createCalculationRun,
  calculationStaleness,
  currentRunBasis,
} from '../src/engineeringActions.ts'
import { deviceVoltageProject } from './fixtures/device-voltage.mjs'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'
import {
  syntheticAppliancePackage,
  syntheticHornStrobe,
  syntheticPackage,
} from './fixtures/catalog.mjs'

const actor = 'admin'
const mapping = { path: 'nacMa', factId: 'synthetic-current', value: '500', unit: 'mA' }

function manualProject() {
  const project = makeProject('Manual first')
  const device = syntheticHornStrobe()
  device.load = { nacMa: 125, source: 'Manual note Rev 1' }
  project.floors[0].devices.push(device)
  return { project, device }
}

function selectionInput(project, device) {
  return {
    project,
    package: syntheticAppliancePackage,
    modelId: 'synthetic-hs',
    compatibilityIds: [],
    target: { kind: 'device', id: device.id },
    actor,
  }
}

async function definition() {
  const withoutDigest = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: [],
  }
  return { ...withoutDigest, digest: await contentDigest(withoutDigest) }
}

async function runFixture() {
  const rule = await definition()
  const basis = {
    context: {
      catalogPackages: [], rulePackages: [{ packageId: rule.packageId, revision: 1, digest: 'b'.repeat(64) }],
      selections: [], models: [], facts: [], sources: [], assertions: [], settings: {},
      assignments: [], routes: [], calibration: [], codeProfile: null,
      operationVersions: ['continuous-capacity@1'],
    },
    inputs: {
      used: { value: '1.5', unit: 'A', verification: 'source-checked' },
      limit: { value: '2', unit: 'A', verification: 'source-checked' },
    },
    units: { used: 'A', limit: 'A' },
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  }
  return {
    project: makeProject('Run'), actor, ruleDefinitions: [rule], sourceFacts: [], ...basis,
  }
}

test('catalog application records prior manual values and exact evidence', async () => {
  const { project, device } = manualProject()
  const selection = await buildSelectionSnapshot(selectionInput(project, device))
  const next = await applyCatalogGroup({ project, selection, mappings: [mapping], actor })
  assert.equal(next.floors[0].devices[0].load.nacMa, 500)
  assert.equal(next.engineering.selections[0].content.appliedFields[0].previousValue, '125')
  assert.equal(next.engineering.selections[0].content.appliedFields[0].previousSource, 'Manual note Rev 1')
  assert.equal(project.floors[0].devices[0].load.nacMa, 125)
  assert.equal(project.engineering, undefined)
})

test('missing or cross-model values cannot silently combine', async () => {
  const { project, device } = manualProject()
  const input = selectionInput(project, device)
  await assert.rejects(
    buildSelectionSnapshot({ ...input, package: syntheticPackage, modelId: 'unknown' }),
    /source gate|not found/,
  )
  const selection = await buildSelectionSnapshot(input)
  await assert.rejects(
    applyCatalogGroup({
      project,
      selection,
      mappings: [{ ...mapping, factId: 'other-model-fact', value: '1' }],
      actor,
    }),
    /same model revision|fact not selected/,
  )
  assert.equal(project.floors[0].devices[0].load.nacMa, 125)
})

test('a missing fact preserves an existing manual value and an unrelated blank', async () => {
  const { project, device } = manualProject()
  const selection = await buildSelectionSnapshot(selectionInput(project, device))
  const next = await applyCatalogGroup({ project, selection, mappings: [], actor })
  assert.equal(next.floors[0].devices[0].load.nacMa, 125)
  assert.equal(next.floors[0].devices[0].load.slcMa, undefined)
  assert.equal(next.engineering.selections[0].content.appliedFields.length, 0)
})

test('an explicit zero is applied and recorded rather than treated as missing', async () => {
  const { project, device } = manualProject()
  const zeroPackage = structuredClone(syntheticAppliancePackage)
  zeroPackage.models[0].facts[0].value = '0'
  const { digest, ...withoutDigest } = zeroPackage
  zeroPackage.digest = await contentDigest(withoutDigest)
  const selection = await buildSelectionSnapshot({ ...selectionInput(project, device), package: zeroPackage })
  const next = await applyCatalogGroup({
    project,
    selection,
    mappings: [{ ...mapping, value: '999' }],
    actor,
  })
  assert.equal(next.floors[0].devices[0].load.nacMa, 0)
  assert.equal(next.engineering.selections[0].content.appliedFields[0].previousValue, '125')
})

test('conflicting evidence and corrupt selection digests block application', async () => {
  const { project, device } = manualProject()
  const selection = await buildSelectionSnapshot(selectionInput(project, device))
  const conflict = await sealSnapshot({
    ...selection.content,
    model: {
      ...selection.content.model,
      verification: 'conflicting',
      facts: [{ ...selection.content.model.facts[0], verification: 'conflicting' }],
    },
  })
  await assert.rejects(applyCatalogGroup({ project, selection: conflict, mappings: [mapping], actor }), /conflict|source gate/)
  const corrupt = { ...selection, digest: '0'.repeat(64) }
  await assert.rejects(applyCatalogGroup({ project, selection: corrupt, mappings: [mapping], actor }), /digest/)
  assert.equal(project.floors[0].devices[0].load.nacMa, 125)
})

test('mixed provenance requires separate explicit application actions', async () => {
  const { project, device } = manualProject()
  const mixedPackage = structuredClone(syntheticAppliancePackage)
  mixedPackage.models[0].facts.push({
    ...structuredClone(mixedPackage.models[0].facts[0]),
    id: 'synthetic-slc', fieldPath: 'slcCurrent',
  })
  mixedPackage.models[0].factIds.push('synthetic-slc')
  const { digest, ...withoutDigest } = mixedPackage
  mixedPackage.digest = await contentDigest(withoutDigest)
  const first = await buildSelectionSnapshot({ ...selectionInput(project, device), package: mixedPackage })
  const once = await applyCatalogGroup({ project, selection: first, mappings: [mapping], actor })
  const second = await buildSelectionSnapshot({ ...selectionInput(once, device), package: mixedPackage })
  const twice = await applyCatalogGroup({
    project: once,
    selection: second,
    mappings: [{ ...mapping, path: 'slcMa', factId: 'synthetic-slc' }],
    actor,
  })
  assert.equal(twice.floors[0].devices[0].load.nacMa, 500)
  assert.equal(twice.floors[0].devices[0].load.slcMa, 500)
  assert.equal(twice.engineering.selections.length, 2)
  assert.notEqual(first.digest, once.engineering.selections[0].digest)
})

test('immutable runs preserve decimal inputs and a separate manual override', async () => {
  const input = await runFixture()
  input.sourceFacts = [structuredClone(syntheticAppliancePackage.models[0].facts[0])]
  input.manualOverrides = [{ path: 'used', value: { value: '1.75', unit: 'A', verification: 'unverified' }, reason: 'Explicit synthetic manual replacement' }]
  const run = await createCalculationRun(input)
  assert.equal(run.content.inputs.used.value, '1.5')
  assert.equal(run.content.manualOverrides[0].value.value, '1.75')
  assert.equal(run.content.outputs.remaining, '0.3')
  assert.equal(run.content.inputDigest, await runInputDigest(run.content))
  assert.equal(await calculationStaleness(run, input), 'current')
  assert.equal(input.inputs.used.value, '1.5')
})

test('saved-run staleness covers edits and every dependency projection', async () => {
  const input = await runFixture()
  const run = await createCalculationRun(input)
  assert.equal(await calculationStaleness(run, {
    ...input,
    inputs: { ...input.inputs, used: { ...input.inputs.used, value: '1.75' } },
  }), 'stale')
  for (const current of [
    { ...input, units: { ...input.units, used: 'V' } },
    { ...input, context: { ...input.context, settings: { candela: '30' } } },
    { ...input, manualOverrides: [{ path: 'used', value: input.inputs.used, reason: 'Manual review' }] },
    { ...input, assumptions: ['Changed assumption'] },
    { ...input, context: { ...input.context, rulePackages: [{ ...input.context.rulePackages[0], revision: 2 }] } },
    { ...input, context: { ...input.context, sources: ['d'.repeat(64)] } },
    { ...input, context: { ...input.context, assignments: [{ id: 'device', digest: 'a'.repeat(64) }] } },
    { ...input, context: { ...input.context, routes: [{ id: 'route', digest: 'e'.repeat(64) }] } },
    { ...input, context: { ...input.context, calibration: [{ id: 'floor', digest: 'c'.repeat(64) }] } },
  ]) {
    assert.equal(await calculationStaleness(run, current), 'stale')
  }
  assert.equal(await calculationStaleness({ ...run, digest: '0'.repeat(64) }, input), 'integrity-finding')
  const inputCorrupt = await sealSnapshot({ ...run.content, inputDigest: '0'.repeat(64) })
  assert.equal(await calculationStaleness(inputCorrupt, input), 'integrity-finding')
})


test('existing current-run route and device digests cover path order length and load edits', async () => {
  const project = deviceVoltageProject()
  const { run, engineering } = await sealedSourcedCalculationRun(project)
  project.engineering = engineering
  const before = await currentRunBasis(project, run)
  const route = project.floors[0].routes[0]
  const routeBefore = before.context.routes.find((item) => item.id === route.id).digest
  route.circuit.devicePath.entries[1].lengthFt = 75
  const lengthAfter = await currentRunBasis(project, run)
  assert.notEqual(lengthAfter.context.routes.find((item) => item.id === route.id).digest, routeBefore)
  assert.notEqual(await runInputDigest(lengthAfter), await runInputDigest(before))

  route.circuit.devicePath.entries.reverse()
  const orderAfter = await currentRunBasis(project, run)
  assert.notEqual(orderAfter.context.routes.find((item) => item.id === route.id).digest,
    lengthAfter.context.routes.find((item) => item.id === route.id).digest)

  const device = project.floors[0].devices[0]
  const loadBefore = orderAfter.context.assignments.find((item) => item.id === device.id).digest
  device.load.nacMa += 1
  const loadAfter = await currentRunBasis(project, run)
  assert.notEqual(loadAfter.context.assignments.find((item) => item.id === device.id).digest, loadBefore)
  assert.equal(await calculationStaleness(run, loadAfter), 'stale')
})
