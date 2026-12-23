import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { makeProject, projectSchema } from '../shared/design.ts'
import { runInputDigest, sealSnapshot, selectionSettings } from '../shared/engineering.ts'
import { contentDigest } from '../shared/canonical.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'
import {
  buildSelectionSnapshot,
  applyCatalogGroup,
  createCalculationRun,
  calculationStaleness,
} from '../src/engineeringActions.ts'
import {
  syntheticAppliancePackage,
  syntheticHornStrobe,
  syntheticPackage,
} from './fixtures/catalog.mjs'
import { sealedSyntheticCalculationRun } from './fixtures/saved-run.mjs'
import { syntheticCatalogPackage, syntheticHs15 } from './fixtures/m7-catalog.mjs'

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

test('historical flat and grouped run bytes, digests and replay remain unchanged', async () => {
  const { run: flat } = await sealedSyntheticCalculationRun()
  assert.equal(flat.digest, 'e5513ef0503f092ce92779670d83d800b1957467cdc3c34d2be6d16b615532bc')
  assert.equal(await runInputDigest(flat.content), 'fbed92347cb017a3fd372f7532654691460dfe81900fc102b483071fffcc6491')

  const groupedContent = {
    ...structuredClone(flat.content),
    context: {
      ...structuredClone(flat.content.context),
      settingGroups: [{
        id: 'group-legacy', modelId: 'legacy-model', modelRevision: 1, settings: { candela: '15' },
      }],
    },
  }
  const grouped = await sealSnapshot({
    ...groupedContent,
    inputDigest: await runInputDigest(groupedContent),
  })
  assert.equal(grouped.digest, 'e20abc2099c1b9b0c52f04ecd8f0f19ce375b5203c4576fe9da16aeab1604991')
  assert.equal(await runInputDigest(grouped.content), '941885e1086e67cc2c9658efb6fc4312321cb70963ba8900f3d8161f0dc3379b')

  for (const historical of [flat, grouped]) {
    let bytes = JSON.stringify(historical)
    for (let pass = 0; pass < 2; pass += 1) {
      const reopened = JSON.parse(bytes)
      assert.deepEqual(reopened, historical)
      const replayed = await reproduceCalculationRun(reopened)
      assert.deepEqual(replayed.outputs, historical.content.outputs)
      assert.deepEqual(replayed.findings, historical.content.findings)
      assert.equal(replayed.inputDigest, historical.content.inputDigest)
      bytes = JSON.stringify(reopened)
      assert.equal(bytes, JSON.stringify(historical))
    }
  }
})

test('complete selection configuration survives JSON and API save/restart reopening', async (t) => {
  const { digest: _originalDigest, ...packageWithoutDigest } = syntheticCatalogPackage
  const configuredPackageUnsigned = {
    ...packageWithoutDigest,
    models: [syntheticHs15],
    compatibility: [],
  }
  const configuredPackage = {
    ...configuredPackageUnsigned,
    digest: await contentDigest(configuredPackageUnsigned),
  }
  const selection = await sealSnapshot({
    selectionId: 'selection-reopen-complete',
    package: {
      packageId: configuredPackage.id,
      revision: configuredPackage.revision,
      digest: configuredPackage.digest,
    },
    model: syntheticHs15,
    sources: syntheticCatalogPackage.sources,
    compatibility: [],
    target: { kind: 'device', id: 'synthetic-reopen-device' },
    appliedFields: [],
    appliedAt: '2026-12-19T00:00:00.000Z',
    appliedBy: 'M7 Task 3 persistence fixture',
    configuration: syntheticHs15.configurations[0],
  })
  const project = makeProject('M7 configuration persistence')
  const initialProject = structuredClone(project)
  project.engineering = {
    catalogPackages: [selection.content.package], rulePackages: [],
    selections: [selection], calculationRuns: [],
  }
  const persisted = projectSchema.parse(project)
  const bytes = JSON.stringify(persisted)
  const reopened = projectSchema.parse(JSON.parse(JSON.stringify(JSON.parse(bytes))))
  const twice = projectSchema.parse(JSON.parse(JSON.stringify(reopened)))
  assert.deepEqual(twice.engineering.selections[0].content.configuration, syntheticHs15.configurations[0])
  assert.equal(twice.engineering.selections[0].digest, selection.digest)
  assert.equal(JSON.stringify(twice), bytes)
  assert.equal(selectionSettings(twice.engineering.selections[0].content).candela, '15')

  const directory = mkdtempSync(join(tmpdir(), 'studio-m7-configuration-'))
  const databasePath = join(directory, 'projects.sqlite')
  let app = await start(0, databasePath)
  t.after(async () => {
    await app.close()
    rmSync(directory, { recursive: true, force: true })
  })
  let request = await signedIn(app)
  const imported = await request(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST',
    headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(configuredPackage),
  })
  assert.equal(imported.status, 200)
  const endpoint = () => app.url + '/api/v1/projects/' + project.id
  const editor = randomUUID()
  const mutation = (revision, value) => ({
    method: 'PUT',
    headers: {
      origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor,
    },
    body: JSON.stringify({ revision, project: value }),
  })
  assert.equal((await request(endpoint(), mutation(0, initialProject))).status, 200)
  const lease = await request(endpoint() + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lease.status, 200)
  assert.equal((await request(endpoint(), mutation(1, persisted))).status, 200)

  await app.close()
  app = await start(0, databasePath)
  request = await signedIn(app)
  const response = await request(endpoint())
  assert.equal(response.status, 200)
  const loaded = await response.json()
  assert.equal(loaded.revision, 2)
  const restored = loaded.project.engineering.selections[0]
  assert.deepEqual(restored, selection)
  assert.deepEqual(restored.content.configuration, syntheticHs15.configurations[0])
  assert.deepEqual(restored.content.configuration && {
    id: restored.content.configuration.id,
    revision: restored.content.configuration.revision,
    digest: restored.content.configuration.digest,
  }, {
    id: syntheticHs15.configurations[0].id,
    revision: syntheticHs15.configurations[0].revision,
    digest: syntheticHs15.configurations[0].digest,
  })
  assert.equal(restored.digest, selection.digest)
  assert.equal(selectionSettings(restored.content).candela, '15')
})
