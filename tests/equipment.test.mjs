import test from 'node:test'
import assert from 'node:assert/strict'
import {
  candidateDigest,
  equipmentCandidateSchema,
  equipmentIntentSchema,
} from '../shared/equipment.ts'
import {
  selectionContentSchema,
  selectionSettings,
  settingsContext,
  sealSnapshot,
  runContextSchema,
} from '../shared/engineering.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'
import {
  syntheticCatalogPackage,
  syntheticPanel,
  syntheticHs15,
  syntheticHs30,
  splitSyntheticWizardPackages,
} from './fixtures/m7-catalog.mjs'
import { makeProject } from '../shared/design.ts'
import { contentDigest } from '../shared/canonical.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { generatePlacement } from '../shared/placement.ts'
import {
  buildPlacementAcceptance,
  buildPlacementIntermediate,
  finalizePlacementAcceptance,
  placementStaleness,
} from '../shared/placementDecisions.ts'
import {
  configurationBoundPlacementFixture,
  prepareV2AcceptanceFixture,
} from './fixtures/placement-decision.mjs'

test('equipment candidate and intent schemas enforce strict shapes', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const group = {
    id: 'group-hs-a',
    package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
    settings: {
      waveform: 'filtered-dc', candela: '15', tone: 'continuous',
      mode: 'audible-visual', sync: 'off', voltage: '24',
    },
    modules: [], endOfLineConditions: [],
    deviceIds: project.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id),
  }
  const candidate = {
    baseRevision: 1,
    panel: { package: group.package, modelId: 'test-panel-1', modelRevision: 1 },
    groups: [group],
  }
  assert.ok(equipmentCandidateSchema.safeParse(candidate).success)
  const intent = { baseRevision: 1, candidateDigest: await candidateDigest(candidate), candidate }
  assert.ok(equipmentIntentSchema.safeParse(intent).success)
  assert.ok(!equipmentCandidateSchema.safeParse({ ...candidate, extra: true }).success)
  assert.ok(!equipmentCandidateSchema.safeParse({ ...candidate, groups: [{ ...group, deviceIds: [] }] }).success)
  assert.ok(!equipmentIntentSchema.safeParse({ ...intent, candidateDigest: 'z'.repeat(64) }).success)
})

test('run contexts accept optional setting groups and historical runs still parse', () => {
  const base = {
    catalogPackages: [], rulePackages: [], selections: [], models: [], facts: [],
    sources: [], assertions: [], settings: {}, assignments: [], routes: [],
    calibration: [], codeProfile: null, operationVersions: ['continuous-capacity@1'],
  }
  assert.ok(runContextSchema.safeParse(base).success, 'legacy flat context remains valid')
  const grouped = {
    ...base,
    settingGroups: [{
      id: 'group-1', modelId: 'test-hs-a', modelRevision: 1,
      settings: { candela: '15' },
    }],
  }
  assert.ok(runContextSchema.safeParse(grouped).success, 'historical grouped context remains valid')
  assert.ok(!runContextSchema.safeParse({
    ...base, settingGroups: [{ id: 'group-1', modelId: 'm', modelRevision: 1, settings: {}, unknown: 1 }],
  }).success)

  const configured = {
    ...grouped.settingGroups[0],
    package: { packageId: 'synthetic.m7.catalog', revision: 1, digest: 'a'.repeat(64) },
    configuration: { id: 'syn-hs-15-complete', revision: 1, digest: 'b'.repeat(64) },
    supplementalConditions: { mounting: 'synthetic-wall' },
    selections: [{ selectionId: 'selection-1', digest: 'c'.repeat(64) }],
  }
  const current = { ...grouped, selectionBasis: 'referenced-selections', settingGroups: [configured] }
  assert.ok(runContextSchema.safeParse(current).success, 'new exact referenced-selection context is valid')
  assert.ok(!runContextSchema.safeParse({ ...current, selectionBasis: 'all-selections' }).success)
  for (const field of ['package', 'configuration', 'supplementalConditions', 'selections']) {
    const partial = { ...configured }
    delete partial[field]
    assert.equal(runContextSchema.safeParse({ ...base, settingGroups: [partial] }).success, false,
      `${field} cannot be omitted from an exact configuration group`)
  }
})

test('settingsContext groups selections deterministically without latest-selection bleed', async () => {
  const catalog = await equipmentCatalog()
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const assertion = catalog.compatibility.find((a) => a.id === 'test-nac-hs-a')
  const make = async (selectionId, baseModel, compat, conditions) => (await sealSnapshot({
    selectionId, package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    model: { ...baseModel, facts: baseModel.facts.map((f) => ({ ...f, conditions })) },
    sources: catalog.sources, compatibility: compat,
    target: { kind: 'device', id: selectionId }, appliedFields: [],
    appliedAt: '2026-12-16T00:00:00.000Z', appliedBy: 'Fixture',
  })).content
  const hsA15 = await make('s1', hsA, [assertion], { candela: '15' })
  const hsA30 = await make('s2', hsA, [
    { ...assertion, settings: { ...assertion.settings, candela: '30' } },
  ], { candela: '30' })
  const single = await settingsContext([hsA15])
  assert.deepEqual(single.settingGroups, undefined)
  assert.equal(single.settings.candela, '15')
  const multi = await settingsContext([hsA15, hsA30])
  assert.deepEqual(multi.settings, {})
  assert.equal(multi.settingGroups.length, 2)
  assert.deepEqual(await settingsContext([hsA30, hsA15]), multi, 'order-independent grouping')
  assert.deepEqual(await settingsContext([]), { settings: {} })
  assert.equal(selectionSettings(hsA15).candela, '15')
})

import {
  panelOptions, shortlistModels, settingChoices, resolveModelFacts, evaluateGroup,
} from '../shared/equipment.ts'

test('panel options and shortlists come only from installed packages', async () => {
  const catalog = await equipmentCatalog()
  const panels = panelOptions([catalog])
  assert.deepEqual(panels.map((entry) => entry.model.id).sort(), ['test-panel-1', 'test-panel-2'])
  const nac = shortlistModels(catalog, panels[0].model, 'NAC')
  assert.deepEqual(nac.map((r) => r.model.id).sort(), ['test-hs-a', 'test-hs-b', 'test-hs-p'])
  const slc = shortlistModels(catalog, panels[0].model, 'SLC')
  assert.deepEqual(slc.map((r) => r.model.id), ['test-slc-1'])
  assert.deepEqual(shortlistModels(catalog, panels[0].model, 'IDC'), [])
})

test('setting choices are documented catalog values only', async () => {
  const catalog = await equipmentCatalog()
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const choices = settingChoices(catalog, panel, hsA, 'NAC')
  assert.deepEqual(Object.keys(choices).sort(), ['candela', 'mode', 'sync', 'tone', 'voltage', 'waveform'])
  assert.deepEqual(choices.candela, ['15'])
})

test('fact resolution honors setting conditions, aliases, zeros and partial facts', async () => {
  const catalog = await equipmentCatalog()
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const mapped = resolveModelFacts(hsA, {
    waveform: 'filtered-dc', candela: '15', tone: 'continuous',
    mode: 'audible-visual', sync: 'off', voltage: '24',
  }, 'device')
  const byPath = Object.fromEntries(mapped.map((m) => [m.path, m.fact.value]))
  assert.deepEqual(byPath, { standby: '10', alarm: '70', nacMa: '70', slcMa: '0', aux: '0', other: '0' })
  const wrongSetting = resolveModelFacts(hsA, {
    waveform: 'filtered-dc', candela: '30', tone: 'continuous',
    mode: 'audible-visual', sync: 'off', voltage: '24',
  }, 'device')
  assert.deepEqual(Object.fromEntries(wrongSetting.map((m) => [m.path, m.fact.value])), {
    standby: '10', slcMa: '0', aux: '0', other: '0',
  }, 'conditioned facts never apply to another setting')
  const hsP = catalog.models.find((m) => m.id === 'test-hs-p')
  assert.deepEqual(resolveModelFacts(hsP, {}, 'device').map((m) => m.path), ['standby'])
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  assert.deepEqual(
    Object.fromEntries(resolveModelFacts(panel, {}, 'worksheet').map((m) => [m.path, m.fact.value])),
    { standby: '120', alarm: '180', supplyLimit: '2000', auxLimit: '500' },
  )
})

test('final group evaluation distinguishes compatible, prohibited and unknown', async () => {
  const catalog = await equipmentCatalog()
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  const project = equipmentProject()
  const hsIds = project.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id)
  const group = {
    id: 'g1', package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
    settings: {
      waveform: 'filtered-dc', candela: '15', tone: 'continuous',
      mode: 'audible-visual', sync: 'off', voltage: '24',
    },
    modules: [], endOfLineConditions: [], deviceIds: hsIds,
  }
  const ok = evaluateGroup(catalog, panel, group)
  assert.equal(ok.state, 'compatible')
  assert.deepEqual(ok.assertionIds, ['test-nac-hs-a'])
  const prohibited = evaluateGroup(catalog, panel, { ...group, modelId: 'test-hs-b' })
  assert.equal(prohibited.state, 'prohibited')
  const overCount = evaluateGroup(catalog, panel, {
    ...group, deviceIds: [...hsIds, ...hsIds, ...hsIds],
  })
  assert.equal(overCount.state, 'prohibited', 'count above the documented limit fails final validation')
})

import { applyEquipmentCandidate, previewEquipment } from '../shared/equipment.ts'

const pin = (catalog) => ({ packageId: catalog.id, revision: 1, digest: catalog.digest })
const six = {
  waveform: 'filtered-dc', candela: '15', tone: 'continuous',
  mode: 'audible-visual', sync: 'off', voltage: '24',
}

async function candidate(catalog, project, { dropHs = false, modelId = 'test-hs-a' } = {}) {
  const devices = project.floors[0].devices
  const hs = devices.filter((d) => d.kind === 'HS').map((d) => d.id)
  const slc = devices.filter((d) => d.kind === 'S').map((d) => d.id)
  return {
    baseRevision: 1,
    panel: { package: pin(catalog), modelId: 'test-panel-1', modelRevision: 1 },
    groups: [
      {
        id: 'group-hs', package: pin(catalog), modelId, modelRevision: 1, intendedUse: 'NAC',
        settings: { ...six }, modules: [], endOfLineConditions: [],
        deviceIds: dropHs ? hs.slice(1) : hs,
      },
      {
        id: 'group-slc', package: pin(catalog), modelId: 'test-slc-1', modelRevision: 1,
        intendedUse: 'SLC', settings: { ...six }, modules: [], endOfLineConditions: [],
        deviceIds: slc,
      },
    ],
  }
}

test('candidate application matches the independently derived fixture arithmetic', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const result = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const out = previewEquipment(result.project)
  // Independent reference values from the approved specification §12.2.
  assert.equal(out.standby, 154)
  assert.equal(out.alarm, 394)
  assert.equal(out.raw, 3.893)
  assert.equal(out.adjusted, 4.6716)
  assert.equal(out.required, 5.13876)
  assert.equal(out.batteryRemaining, 1.86124)
  assert.equal(out.aux.used, 50)
  assert.equal(out.aux.remaining, 400)
  assert.equal(out.supply.used, 264)
  assert.equal(out.supply.remaining, 1536)
  // One sealed selection per affected device plus one panel worksheet selection.
  assert.equal(result.selections.length, 6)
  const targets = result.selections.map((s) => `${s.content.target.kind}:${s.content.target.id}`)
  assert.equal(new Set(targets).size, 6)
  const hs = result.project.floors[0].devices[0]
  assert.deepEqual(
    (({ standby, alarm, nacMa, slcMa, aux, other }) => ({ standby, alarm, nacMa, slcMa, aux, other }))(hs.load),
    { standby: 10, alarm: 70, nacMa: 70, slcMa: 0, aux: 0, other: 0 },
  )
  assert.match(hs.load.source, /TEST-HS-A rev 1 · TEST-DOC A/)
  assert.equal(result.project.worksheet.standby, 120)
  assert.equal(result.project.worksheet.supplyLimit, 2000)
  assert.equal(result.project.worksheet.aux, 50, 'existing manual auxiliary base load retained')
  // Previous-value evidence.
  const deviceSelection = result.selections.find((s) => s.content.target.id === hs.id)
  assert.equal(deviceSelection.content.appliedFields.length, 6)
  assert.equal(deviceSelection.content.appliedFields[0].previousValue, null)
  // The input project is never mutated.
  assert.equal(project.worksheet.standby, undefined)
  assert.equal(project.floors[0].devices[0].load, undefined)
})

test('re-applying equipment supersedes the previous selection per target', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const first = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  assert.equal(first.project.engineering.selections.length, 6)
  const second = await applyEquipmentCandidate({
    project: first.project,
    candidate: await candidate(catalog, first.project),
    packages: [catalog],
    actor: 'admin',
  })
  const selections = second.project.engineering.selections
  assert.equal(selections.length, 6, 'superseded selections are replaced, not duplicated')
  const firstIds = new Set(first.selections.map((s) => s.content.selectionId))
  assert.equal(selections.filter((s) => firstIds.has(s.content.selectionId)).length, 0,
    'no first-run selection survives a re-Apply of the same targets')
  // Deselected targets from the first run are never resurrected or removed.
  const targets = selections.map((s) => `${s.content.target.kind}:${s.content.target.id}`)
  assert.equal(new Set(targets).size, 6)
})

test('deselecting one horn-strobe matches the independent deselection arithmetic', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  // Engine semantics: an absent load makes project totals unknown (missing never
  // becomes zero). The approved §12.2 deselection arithmetic therefore presupposes
  // the deselected device carries explicit zero values; the fixture sets them here.
  project.floors[0].devices[0].load = {
    standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0,
  }
  const result = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project, { dropHs: true }), packages: [catalog], actor: 'admin',
  })
  const out = previewEquipment(result.project)
  assert.equal(out.standby, 144)
  assert.equal(out.alarm, 324)
  assert.equal(out.raw, 3.618)
  assert.equal(out.required, 4.77576)
  assert.equal(out.batteryRemaining, 2.22424)
  assert.equal(out.supply.used, 194)
  assert.equal(out.supply.remaining, 1606)
  assert.equal(result.selections.length, 5)
  assert.deepEqual(
    result.project.floors[0].devices[0].load,
    { standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0 },
    'deselected device untouched',
  )
})

test('failed required group validation rejects the whole candidate and writes nothing', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const prohibited = await candidate(catalog, project, { modelId: 'test-hs-b' })
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: prohibited, packages: [catalog], actor: 'admin' }),
    /compatible|prohibited/i,
  )
  const c = await candidate(catalog, project)
  const duplicated = { ...c, groups: [c.groups[0], { ...c.groups[1], deviceIds: [c.groups[0].deviceIds[0]] }] }
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: duplicated, packages: [catalog], actor: 'admin' }),
    /one group|already/i,
  )
  const missing = { ...c, groups: [{ ...c.groups[0], deviceIds: [crypto.randomUUID()] }] }
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: missing, packages: [catalog], actor: 'admin' }),
    /not found|unknown/i,
  )
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: c, packages: [], actor: 'admin' }),
    /package|unavailable/i,
  )
  assert.equal(project.engineering, undefined)
})

import { equipmentRunContext } from '../shared/equipment.ts'
import {
  createCalculationRun, currentRunBasis, calculationStaleness, projectRuleInputs,
} from '../src/engineeringActions.ts'

async function ruleFixture() {
  const withoutDigest = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity',
    operationVersion: 1,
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
  const { contentDigest } = await import('../shared/canonical.ts')
  const definition = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  const pkgWithoutDigest = {
    kind: 'rules', id: 'studio.electrical', revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-16T00:00:00.000Z', createdBy: 'Fixture', reason: 'Synthetic rules', rollbackOf: null,
  }
  return { definition, pkg: { ...pkgWithoutDigest, digest: await contentDigest(pkgWithoutDigest) } }
}

test('equipment run context records every group without latest-selection bleed', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const { definition, pkg } = await ruleFixture()
  const applied = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const engineering = applied.project.engineering
  const sourceFacts = engineering.selections.flatMap((s) =>
    s.content.model.facts.filter((f) => ['source-checked', 'engineering-reviewed'].includes(f.verification)))
  const context = await equipmentRunContext({
    project: applied.project,
    selections: engineering.selections,
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    definitions: [definition],
    sourceFacts,
  })
  assert.ok(context.settingGroups, 'multi-group run carries setting groups')
  // Deviation from the plan: three groups, not two — the panel worksheet selection is
  // its own group with empty settings (no assertion settings, unconditional facts).
  assert.equal(context.settingGroups.length, 3)
  assert.deepEqual(
    context.settingGroups.map((g) => g.settings.candela ?? 'none').sort(),
    ['15', '15', 'none'],
    'panel plus device groups retain their own settings',
  )
  assert.equal(context.selections.length, engineering.selections.length)
  // Deviation from the plan: zero assignments — the fixture assigns no devices to
  // circuits, and assignments track route assignment (load.nac/load.slc), unchanged
  // from the existing currentRunBasis computation so runs do not go spuriously stale.
  assert.equal(context.assignments.length, 0)
  const run = await createCalculationRun({
    project: applied.project, actor: 'admin', context,
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  // Mirror the client flow: the run and its rule-package pins are saved into the
  // project engineering together (as CatalogSelection does), so staleness compares
  // against the saved project.
  const savedProject = {
    ...applied.project,
    engineering: {
      ...engineering,
      rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
      calculationRuns: [run],
    },
  }
  const basis = await currentRunBasis(savedProject, run)
  assert.equal(await calculationStaleness(run, basis), 'current')
})

test('staleness reconstructs per-group settings and legacy runs are untouched', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const { definition, pkg } = await ruleFixture()
  const applied = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const engineering = applied.project.engineering
  const sourceFacts = engineering.selections.flatMap((s) =>
    s.content.model.facts.filter((f) => ['source-checked', 'engineering-reviewed'].includes(f.verification)))
  const context = await equipmentRunContext({
    project: applied.project, selections: engineering.selections,
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    definitions: [definition], sourceFacts,
  })
  const run = await createCalculationRun({
    project: applied.project, actor: 'admin', context,
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  const savedProject = {
    ...applied.project,
    engineering: {
      ...engineering,
      rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
      calculationRuns: [run],
    },
  }
  const edited = {
    ...savedProject,
    floors: savedProject.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((d, i) => i === 0 ? { ...d, load: { ...d.load, nacMa: 71 } } : d),
    })),
  }
  assert.equal(await calculationStaleness(run, await currentRunBasis(edited, run)), 'stale')
  // A legacy flat run (no settingGroups) keeps flat behavior. The undefined-valued
  // key must be omitted entirely: canonical content rejects undefined values.
  const { settingGroups: _omitted, ...flatContext } = context
  const legacy = await createCalculationRun({
    project: applied.project, actor: 'admin', context: { ...flatContext, settings: { candela: '15' } },
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  const legacyBasis = await currentRunBasis(savedProject, legacy)
  assert.equal(legacyBasis.context.settingGroups, undefined)
})

function dualCandelaModel() {
  const model = structuredClone(syntheticHs15)
  const thirtyFacts = structuredClone(syntheticHs30.facts).map((fact) => ({
    ...fact, subjectId: model.id,
  }))
  model.facts.push(...thirtyFacts)
  model.factIds = model.facts.map((fact) => fact.id)
  model.configurations = [
    structuredClone(syntheticHs15.configurations[0]),
    structuredClone(syntheticHs30.configurations[0]),
  ]
  return model
}

async function configuredSelection(selectionId, options = {}) {
  const model = options.model ?? syntheticHs15
  const configuration = options.configuration ?? model.configurations[0]
  const pkg = options.pkg ?? syntheticCatalogPackage
  return sealSnapshot({
    selectionId,
    package: pin(pkg),
    model,
    sources: pkg.sources,
    compatibility: [],
    target: { kind: 'device', id: selectionId },
    appliedFields: [],
    appliedAt: '2026-12-19T00:00:00.000Z',
    appliedBy: 'M7 Task 3 fixture',
    configuration,
  })
}

test('sealed selections accept only complete six-setting configuration records', async () => {
  const selection = await configuredSelection('selection-complete')
  const configuration = selection.content.configuration
  assert.equal(selectionContentSchema.safeParse(selection.content).success, true)
  assert.equal(selectionContentSchema.safeParse({
    ...selection.content,
    configuration: { ...configuration, completeness: 'evidence-preview' },
  }).success, false, 'evidence previews never enter sealed selections')
  for (const key of Object.keys(configuration.settings)) {
    assert.equal(selectionContentSchema.safeParse({
      ...selection.content,
      configuration: {
        ...configuration,
        settings: { ...configuration.settings, [key]: null },
      },
    }).success, false, `${key} must remain non-null`)
  }
})

test('a sealed 15 cd configuration stays 15 cd with coexisting 30 cd facts', async () => {
  const model = dualCandelaModel()
  const selection = await configuredSelection('selection-15', {
    model, configuration: model.configurations[0],
  })
  assert.deepEqual(selectionSettings(selection.content), model.configurations[0].settings)
  assert.equal(selectionSettings(selection.content).candela, '15')
})

test('exact groups retain package, configuration, conditions and sorted membership', async () => {
  const model = dualCandelaModel()
  const first = await configuredSelection('selection-15-a', {
    model, configuration: model.configurations[0],
  })
  const second = await configuredSelection('selection-15-b', {
    model, configuration: model.configurations[0],
  })
  const thirty = await configuredSelection('selection-30', {
    model, configuration: model.configurations[1],
  })
  const context = await settingsContext([second.content, thirty.content, first.content])
  assert.equal(context.settingGroups?.length, 2, '15 and 30 cd groups remain distinct')
  const fifteen = context.settingGroups.find((group) =>
    group.configuration?.id === model.configurations[0].id)
  assert.deepEqual(fifteen.settings, model.configurations[0].settings)
  assert.deepEqual(fifteen.package, pin(syntheticCatalogPackage))
  assert.deepEqual(fifteen.configuration, {
    id: model.configurations[0].id,
    revision: model.configurations[0].revision,
    digest: model.configurations[0].digest,
  })
  assert.deepEqual(fifteen.supplementalConditions, {
    volume: 'synthetic-high', mounting: 'synthetic-wall', 'switch.1': 'SYNTHETIC-ON',
  })
  assert.deepEqual(fifteen.selections, [
    { selectionId: 'selection-15-a', digest: first.digest },
    { selectionId: 'selection-15-b', digest: second.digest },
  ])
  assert.deepEqual(await settingsContext([first.content, second.content, thirty.content]), context,
    'selection order cannot change exact groups')
})

test('identical configured models from different packages never merge', async () => {
  const otherPackage = structuredClone(syntheticCatalogPackage)
  otherPackage.id = 'synthetic.m7.catalog.other'
  const { digest: _oldDigest, ...unsigned } = otherPackage
  const { contentDigest } = await import('../shared/canonical.ts')
  otherPackage.digest = await contentDigest(unsigned)
  const first = await configuredSelection('selection-package-a')
  const second = await configuredSelection('selection-package-b', { pkg: otherPackage })
  const context = await settingsContext([first.content, second.content])
  assert.equal(context.settingGroups?.length, 2)
  assert.deepEqual(context.settingGroups.map((group) => group.package.packageId).sort(), [
    'synthetic.m7.catalog', 'synthetic.m7.catalog.other',
  ])
})

test('run grouping ignores selection and source-fact array order and marks referenced currentness', async () => {
  const model = dualCandelaModel()
  const first = await configuredSelection('selection-order-15-a', {
    model, configuration: model.configurations[0],
  })
  const second = await configuredSelection('selection-order-15-b', {
    model, configuration: model.configurations[0],
  })
  const thirty = await configuredSelection('selection-order-30', {
    model, configuration: model.configurations[1],
  })
  const { definition, pkg } = await ruleFixture()
  const project = equipmentProject()
  project.engineering = {
    catalogPackages: [pin(syntheticCatalogPackage)],
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    selections: [first, second, thirty], calculationRuns: [],
  }
  const input = {
    project, rulePackages: project.engineering.rulePackages,
    definitions: [definition], sourceFacts: model.facts,
  }
  const forward = await equipmentRunContext({ ...input, selections: [first, second, thirty] })
  const reversed = await equipmentRunContext({
    ...input, selections: [thirty, second, first], sourceFacts: [...model.facts].reverse(),
  })
  assert.deepEqual(reversed.settingGroups, forward.settingGroups)
  assert.equal(forward.settingGroups?.length, 2)
  assert.equal(forward.selectionBasis, 'referenced-selections')
})

test('referenced-selection currentness ignores unrelated additions but detects deletion and replacement', async () => {
  const selection = await configuredSelection('selection-affected')
  const otherPackage = structuredClone(syntheticCatalogPackage)
  otherPackage.id = 'synthetic.m7.catalog.unrelated'
  const { digest: _oldDigest, ...unsigned } = otherPackage
  const { contentDigest } = await import('../shared/canonical.ts')
  otherPackage.digest = await contentDigest(unsigned)
  const unrelated = await configuredSelection('selection-unrelated', { pkg: otherPackage })
  const { definition, pkg } = await ruleFixture()
  const project = equipmentProject()
  project.engineering = {
    catalogPackages: [pin(syntheticCatalogPackage)],
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    selections: [selection], calculationRuns: [],
  }
  const context = await equipmentRunContext({
    project, selections: [selection], rulePackages: project.engineering.rulePackages,
    definitions: [definition], sourceFacts: selection.content.model.facts,
  })
  const { inputs, units } = projectRuleInputs(project, [definition])
  const run = await createCalculationRun({
    project, actor: 'admin', context, inputs, units, ruleDefinitions: [definition],
    sourceFacts: selection.content.model.facts, manualOverrides: [], assumptions: ['Synthetic currentness only'],
  })
  const saved = {
    ...project,
    engineering: { ...project.engineering, calculationRuns: [run] },
  }
  assert.equal(await calculationStaleness(run, await currentRunBasis(saved, run)), 'current')

  const withUnrelated = {
    ...saved,
    engineering: {
      ...saved.engineering,
      catalogPackages: [pin(syntheticCatalogPackage), pin(otherPackage)],
      selections: [selection, unrelated],
    },
  }
  const unrelatedBasis = await currentRunBasis(withUnrelated, run)
  assert.deepEqual(unrelatedBasis.context.selections, run.content.context.selections,
    'an unrelated selection never enters the run references')
  assert.deepEqual(unrelatedBasis.context.catalogPackages, run.content.context.catalogPackages,
    'an unrelated package never enters the run dependencies')
  assert.equal(await calculationStaleness(run, unrelatedBasis), 'current')

  const deleted = { ...saved, engineering: { ...saved.engineering, selections: [] } }
  assert.equal(await calculationStaleness(run, await currentRunBasis(deleted, run)), 'stale')
  const replacement = await sealSnapshot({ ...selection.content, appliedBy: 'Replacement fixture' })
  const replaced = { ...saved, engineering: { ...saved.engineering, selections: [replacement] } }
  assert.equal(await calculationStaleness(run, await currentRunBasis(replaced, run)), 'stale')
  const packageDeleted = { ...saved, engineering: { ...saved.engineering, catalogPackages: [] } }
  assert.equal(await calculationStaleness(run, await currentRunBasis(packageDeleted, run)), 'stale')
  const packageReplaced = {
    ...saved,
    engineering: {
      ...saved.engineering,
      catalogPackages: [{ ...pin(syntheticCatalogPackage), digest: '0'.repeat(64) }],
    },
  }
  assert.equal(await calculationStaleness(run, await currentRunBasis(packageReplaced, run)), 'stale')
  assert.equal(context.selectionBasis, 'referenced-selections')
})


// --- Task 6: deterministic existing-device wizard acceptance --------------

const wizardIds = {
  project: '10101010-1010-4010-8010-101010101010',
  floor: '20202020-2020-4020-8020-202020202020',
  route: '30303030-3030-4030-8030-303030303030',
  devices: [
    '40404040-4040-4040-8040-000000000001',
    '40404040-4040-4040-8040-000000000002',
    '40404040-4040-4040-8040-000000000003',
  ],
  selections: [
    '50505050-5050-4050-8050-000000000001',
    '50505050-5050-4050-8050-000000000002',
    '50505050-5050-4050-8050-000000000003',
  ],
  acceptance: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
}
const wizardTimestamp = '2026-12-19T12:00:00.000Z'

function existingWizardProject() {
  const project = makeProject('SYNTHETIC M7 existing-device Equipment')
  project.id = wizardIds.project
  const floor = project.floors[0]
  floor.id = wizardIds.floor
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 100, confirmed: true }
  floor.routes = [{
    id: wizardIds.route, label: 'SYNTHETIC N1', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
    circuit: {
      source: 'SYNTHETIC existing route inputs · Rev 1', wire: 'SYNTHETIC pair',
      ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  }]
  floor.devices = wizardIds.devices.map((id, index) => ({
    id, label: `Existing HS ${index + 1}`, kind: 'HS',
    at: { x: 0.1 + index, y: 0.2 + index }, angle: 45, locked: index === 0,
    affected: index === 0 ? 'Retain this unrelated target property' : undefined,
    load: {
      standby: 1 + index, alarm: 2 + index, aux: 0, other: 0,
      nacMa: 30, slcMa: 0, addresses: 0, nac: wizardIds.route,
      source: 'Existing unrelated load source · Rev 1',
    },
  }))
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100,
    source: 'SYNTHETIC existing worksheet · Rev 1',
  }
  project.engineering = { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }
  return project
}

async function configuredWizardCandidate(project) {
  const configuration = syntheticHs15.configurations[0]
  return {
    baseRevision: 8,
    panel: { package: pin(syntheticCatalogPackage), modelId: syntheticPanel.id, modelRevision: 1 },
    route: {
      floorId: wizardIds.floor, routeId: wizardIds.route, kind: 'NAC',
      membershipDigest: await routeMembershipDigest(project, wizardIds.floor, wizardIds.route),
    },
    groups: [{
      id: 'configured-hs-15', package: pin(syntheticCatalogPackage),
      modelId: syntheticHs15.id, modelRevision: 1, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: wizardIds.devices.slice(0, 2),
    }],
  }
}

function configuredWizardIdentities(project) {
  return [
    { target: { kind: 'worksheet', id: project.id }, selectionId: wizardIds.selections[0] },
    ...wizardIds.devices.slice(0, 2).map((id, index) => ({
      target: { kind: 'device', id }, selectionId: wizardIds.selections[index + 1],
    })),
  ]
}

function applyConfiguredWizard(project, candidate, identities = configuredWizardIdentities(project)) {
  return applyEquipmentCandidate({
    project, candidate, packages: [syntheticCatalogPackage], actor: 'admin',
    identities: { selectionIdentities: identities, candidateTimestamp: wizardTimestamp },
  })
}

test('configured wizard application is deterministic, sealed and limited to existing target loads', async () => {
  const project = existingWizardProject()
  const candidate = await configuredWizardCandidate(project)
  const selectionIdentities = configuredWizardIdentities(project)
  const intent = {
    kind: 'equipment', acceptanceId: wizardIds.acceptance, baseRevision: 8,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities,
    candidateTimestamp: wizardTimestamp,
  }
  assert.equal(equipmentIntentSchema.safeParse(intent).success, true)
  assert.equal(equipmentCandidateSchema.safeParse(candidate).success, false,
    'the legacy candidate wire shape remains strict and route-free')

  const first = await applyConfiguredWizard(project, candidate)
  const second = await applyConfiguredWizard(project, candidate)
  assert.deepEqual(second, first, 'identical restaging is byte-equivalent')
  assert.equal(first.project.floors[0].devices.length, project.floors[0].devices.length)
  assert.equal(first.project.engineering.placementDecisions, undefined)
  assert.deepEqual(first.project.engineering.calculationRuns, [])
  assert.equal(first.selections.length, 3)

  for (const [index, selection] of first.selections.entries()) {
    assert.equal(selection.content.selectionId, selectionIdentities[index].selectionId)
    assert.deepEqual(selection.content.target, selectionIdentities[index].target)
    assert.equal(selection.content.appliedAt, wizardTimestamp)
    assert.equal(Object.hasOwn(selection.content, 'derivedCurrent'), false)
    assert.equal(Object.hasOwn(selection.content, 'allowance'), false)
  }
  for (const [index, id] of wizardIds.devices.entries()) {
    const before = project.floors[0].devices[index]
    const after = first.project.floors[0].devices[index]
    const { load: beforeLoad, ...beforeMetadata } = before
    const { load: afterLoad, ...afterMetadata } = after
    assert.deepEqual(afterMetadata, beforeMetadata)
    if (index === 2) {
      assert.deepEqual(after, before, 'the unselected route member is untouched')
      continue
    }
    assert.equal(afterLoad.nacMa, 61, 'sourced 61 mA is used, not a derived value')
    for (const key of ['standby', 'alarm', 'aux', 'other', 'slcMa', 'addresses', 'nac']) {
      assert.equal(afterLoad[key], beforeLoad[key], `${key} is preserved`)
    }
    const selection = first.selections.find((item) => item.content.target.id === id)
    assert.deepEqual(selection.content.configuration, syntheticHs15.configurations[0])
    assert.deepEqual(selection.content.appliedFields.map((field) => field.path), ['nacMa'],
      'placement-only mounting/tone mappings are never persisted as device load fields')
  }
})

test('configured wizard rejects ineligible existing targets without repairing routes or mutating input', async (t) => {
  const variants = [
    ['wrong use family', ({ candidate }) => { candidate.groups[0].intendedUse = 'SLC' }, /NAC|family|use/i],
    ['duplicate target', ({ candidate }) => {
      candidate.groups[0].deviceIds = [wizardIds.devices[0], wizardIds.devices[0], wizardIds.devices[1]]
    }, /unique|duplicate|already|one group/i],
    ['deleted target', ({ candidate }) => {
      candidate.groups[0].deviceIds[0] = '40404040-4040-4040-8040-00000000ffff'
    }, /found|missing|deleted/i],
    ['missing route membership', ({ project }) => { delete project.floors[0].devices[0].load.nac }, /route|NAC/i],
    ['mixed route membership', ({ project }) => {
      const other = structuredClone(project.floors[0].routes[0])
      other.id = '30303030-3030-4030-8030-303030303031'
      other.label = 'SYNTHETIC N2'
      project.floors[0].routes.push(other)
      project.floors[0].devices[1].load.nac = other.id
    }, /route|NAC/i],
    ['wrong floor', ({ project }) => {
      const other = structuredClone(project.floors[0])
      other.id = '20202020-2020-4020-8020-202020202021'
      other.name = 'Other floor'
      other.routes = []
      other.devices = [project.floors[0].devices[0]]
      project.floors[0].devices.shift()
      project.floors.push(other)
    }, /floor|route|NAC/i],
    ['wrong device kind', ({ project }) => { project.floors[0].devices[0].kind = 'S' }, /kind|eligible|NAC/i],
  ]
  for (const [name, mutate, expected] of variants) {
    await t.test(name, async () => {
      const project = existingWizardProject()
      const candidate = await configuredWizardCandidate(project)
      mutate({ project, candidate })
      const before = structuredClone(project)
      await assert.rejects(applyConfiguredWizard(project, candidate), expected)
      assert.deepEqual(project, before)
    })
  }
})

async function acceptedLinkedWizard() {
  const fixture = await prepareV2AcceptanceFixture()
  const prepared = await buildPlacementIntermediate({
    currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
    actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
    identities: fixture.identities, route: fixture.route,
  })
  const accepted = await finalizePlacementAcceptance(prepared, fixture.equipmentSelections)
  const project = accepted.project
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'SYNTHETIC linked worksheet · Rev 1',
  }
  const route = project.floors[0].routes.find((item) => item.id === fixture.route.routeId)
  route.circuit = {
    source: 'SYNTHETIC linked route · Rev 1', wire: 'SYNTHETIC pair',
    ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
  }
  for (const device of project.floors[0].devices) {
    device.load = {
      ...device.load, standby: 1, alarm: 2, aux: 0, other: 0,
      nacMa: 61, slcMa: 0, addresses: 0, source: 'Existing linked load · Rev 1',
    }
  }
  const { contentDigest } = await import('../shared/canonical.ts')
  const panelPackage = structuredClone(syntheticCatalogPackage)
  panelPackage.id = 'synthetic.m7.panel-evidence'
  const { digest: _oldPanelDigest, ...unsignedPanelPackage } = panelPackage
  panelPackage.digest = await contentDigest(unsignedPanelPackage)
  const configuration = fixture.model.configurations[0]
  const candidate = {
    baseRevision: 8,
    panel: {
      package: { packageId: panelPackage.id, revision: 1, digest: panelPackage.digest },
      modelId: syntheticPanel.id, modelRevision: 1,
    },
    route: {
      ...fixture.route,
      membershipDigest: await routeMembershipDigest(project, fixture.route.floorId, fixture.route.routeId),
    },
    groups: [{
      id: 'linked-refresh', package: fixture.packagePin,
      modelId: fixture.model.id, modelRevision: fixture.model.revision, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: [...fixture.identities.deviceIds],
    }],
  }
  const selectionIdentities = [
    { target: { kind: 'worksheet', id: project.id }, selectionId: wizardIds.selections[0] },
    ...fixture.equipmentSelections.map((selection) => ({
      target: structuredClone(selection.target), selectionId: selection.selectionId,
    })),
  ]
  return {
    fixture, project, candidate, panelPackage, selectionIdentities,
    decision: accepted.decision,
  }
}

function applyLinkedWizard(context, candidate = context.candidate) {
  return applyEquipmentCandidate({
    project: context.project, candidate, packages: [context.fixture.pkg, context.panelPackage],
    actor: 'admin', identities: {
      selectionIdentities: context.selectionIdentities, candidateTimestamp: wizardTimestamp,
    },
  })
}

test('placement-linked identical refresh preserves exact bound selections and decision', async () => {
  const context = await acceptedLinkedWizard()
  const { placementLinkedReconfigurationFindings } = await import('../shared/equipment.ts')
  assert.deepEqual(placementLinkedReconfigurationFindings(context.project, context.candidate), [])
  const result = await applyLinkedWizard(context)
  assert.equal(result.project.engineering.placementDecisions.length, 1)
  assert.deepEqual(result.project.engineering.placementDecisions, context.project.engineering.placementDecisions)
  assert.equal(new Set(result.project.engineering.selections.map((selection) => selection.content.selectionId)).size,
    result.project.engineering.selections.length)
  for (const bound of context.fixture.equipmentSelections) {
    const before = context.project.engineering.selections.find((selection) =>
      selection.content.selectionId === bound.selectionId)
    const after = result.project.engineering.selections.find((selection) =>
      selection.content.selectionId === bound.selectionId)
    assert.deepEqual(after, before, 'unchanged bound selection bytes and timestamp are reused')
  }
  assert.deepEqual(placementStaleness(result.project, context.decision.content), [])
})

test('placement-linked model, candela and mounting changes block without duplicate evidence', async (t) => {
  for (const variant of ['model', 'candela', 'mounting']) {
    await t.test(variant, async () => {
      const context = await acceptedLinkedWizard()
      const candidate = structuredClone(context.candidate)
      if (variant === 'model') {
        candidate.groups[0].modelId = syntheticHs30.id
        candidate.groups[0].configuration = {
          id: syntheticHs30.configurations[0].id,
          revision: syntheticHs30.configurations[0].revision,
          digest: syntheticHs30.configurations[0].digest,
        }
        candidate.groups[0].settings = { ...syntheticHs30.configurations[0].settings }
      } else if (variant === 'candela') {
        candidate.groups[0].configuration = {
          id: syntheticHs30.configurations[0].id,
          revision: syntheticHs30.configurations[0].revision,
          digest: syntheticHs30.configurations[0].digest,
        }
        candidate.groups[0].settings = { ...syntheticHs30.configurations[0].settings }
      } else {
        const { contentDigest } = await import('../shared/canonical.ts')
        const changed = structuredClone(syntheticHs15.configurations[0])
        changed.supplementalConditions.mounting = 'synthetic-ceiling'
        const { digest: _oldDigest, ...unsigned } = changed
        changed.digest = await contentDigest(unsigned)
        candidate.groups[0].configuration = {
          id: changed.id, revision: changed.revision, digest: changed.digest,
        }
      }
      const { placementLinkedReconfigurationFindings } = await import('../shared/equipment.ts')
      assert.ok(placementLinkedReconfigurationFindings(context.project, candidate).length > 0)
      const before = structuredClone(context.project)
      await assert.rejects(applyLinkedWizard(context, candidate), /placement|linked|configuration|model/i)
      assert.deepEqual(context.project, before)
      assert.equal(context.project.engineering.placementDecisions.length, 1)
    })
  }
})

test('externally introduced v2 selection mismatch is stale and blocks Equipment-only refresh', async () => {
  const context = await acceptedLinkedWizard()
  const changed = structuredClone(context.project.engineering.selections[0])
  changed.content.appliedBy = 'External replacement'
  const replacement = await sealSnapshot(changed.content)
  context.project.engineering.selections[0] = replacement
  assert.ok(placementStaleness(context.project, context.decision.content).some((finding) =>
    finding.code === 'placement-selection-stale'))
  await assert.rejects(applyLinkedWizard(context), /placement|selection|stale/i)
  assert.equal(context.project.engineering.placementDecisions.length, 1)
  assert.equal(context.project.engineering.selections.filter((selection) =>
    selection.content.selectionId === replacement.content.selectionId).length, 1)
})

test('whole-project equality accepts binary fractions and object key order but not array reorder', async () => {
  const { projectEqual } = await import('../server/engineering.ts')
  assert.equal(projectEqual(
    { at: { x: 0.1, y: 0.2 }, factor: 1.2, rows: [1, 2] },
    { rows: [1, 2], factor: 1.2, at: { y: 0.2, x: 0.1 } },
  ), true)
  assert.equal(projectEqual({ rows: [1, 2] }, { rows: [2, 1] }), false)
})


// --- Task 6 independent-review regressions ---------------------------------

test('configured wizard requires UUID selection identities without changing historical selection IDs', async () => {
  const project = existingWizardProject()
  const candidate = await configuredWizardCandidate(project)
  const selectionIdentities = configuredWizardIdentities(project)
  selectionIdentities[0].selectionId = 'historical-non-uuid-id'
  const intent = {
    kind: 'equipment', acceptanceId: wizardIds.acceptance, baseRevision: 8,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities,
    candidateTimestamp: wizardTimestamp,
  }
  const parsed = equipmentIntentSchema.safeParse(intent)
  assert.equal(parsed.success, false)
  const issues = JSON.stringify(parsed.error.issues)
  assert.ok(issues.includes('"path":["selectionIdentities",0,"selectionId"]'))
  assert.ok(issues.includes('"format":"uuid"'))
  await assert.rejects(
    applyConfiguredWizard(project, candidate, selectionIdentities),
    /uuid|invalid/i,
  )

  const legacy = await equipmentCatalog()
  const legacyProject = equipmentProject()
  const legacyCandidate = {
    baseRevision: 1,
    panel: { package: pin(legacy), modelId: 'test-panel-1', modelRevision: 1 },
    groups: [{
      id: 'legacy-group', package: pin(legacy), modelId: 'test-hs-a', modelRevision: 1,
      intendedUse: 'NAC',
      settings: {
        waveform: 'filtered-dc', candela: '15', tone: 'continuous',
        mode: 'audible-visual', sync: 'off', voltage: '24',
      },
      modules: [], endOfLineConditions: [],
      deviceIds: legacyProject.floors[0].devices.filter((device) => device.kind === 'HS').map((device) => device.id),
    }],
  }
  const legacyResult = await applyEquipmentCandidate({
    project: legacyProject, candidate: legacyCandidate, packages: [legacy], actor: 'admin',
  })
  assert.equal(legacyResult.selections.length, 4)
})

test('configured wizard application refuses omitted explicit identities and timestamp', async () => {
  const project = existingWizardProject()
  const candidate = await configuredWizardCandidate(project)
  await assert.rejects(
    applyEquipmentCandidate({
      project, candidate, packages: [syntheticCatalogPackage], actor: 'admin',
    }),
    /explicit.*identit|candidate timestamp/i,
  )
})

test('unlinked split-package wizard retains exact panel assertion and source-package identity', async () => {
  const project = existingWizardProject()
  const { appliancePackage, panelPackage } = await splitSyntheticWizardPackages()
  const candidate = await configuredWizardCandidate(project)
  candidate.panel.package = pin(panelPackage)
  candidate.groups[0].package = pin(appliancePackage)
  const result = await applyEquipmentCandidate({
    project, candidate, packages: [appliancePackage, panelPackage], actor: 'admin',
    identities: {
      selectionIdentities: configuredWizardIdentities(project), candidateTimestamp: wizardTimestamp,
    },
  })
  const selection = result.selections.find((item) => item.content.target.kind === 'device')
  assert.deepEqual(selection.content.compatibility, [panelPackage.compatibility[0]])
  assert.deepEqual(selection.content.compatibilitySources, [{
    package: pin(panelPackage),
    assertionId: panelPackage.compatibility[0].id,
    assertionRevision: panelPackage.compatibility[0].revision,
  }])
  assert.ok(result.project.engineering.catalogPackages.some((item) =>
    item.packageId === panelPackage.id && item.digest === panelPackage.digest))
})

async function acceptedV1LinkedWizard() {
  const fixture = await configurationBoundPlacementFixture()
  const placementModel = structuredClone(fixture.model)
  placementModel.id = 'syn-hs-v1-placement'
  for (const fact of placementModel.facts) {
    fact.subjectId = placementModel.id
    if (fact.conditions?.mounting === 'synthetic-wall') fact.conditions.mounting = 'wall'
    if (fact.fieldPath === 'coverage.visibleAreaSqFt') fact.unit = 'sq ft'
  }
  const pkg = structuredClone(fixture.pkg)
  pkg.models = [placementModel, fixture.model, syntheticPanel]
  pkg.compatibility = [syntheticCatalogPackage.compatibility.find((assertion) =>
    assertion.id === 'syn-compatible-hs-15')]
  const { digest: _oldDigest, ...unsigned } = pkg
  pkg.digest = await contentDigest(unsigned)
  const packagePin = pin(pkg)
  const catalogModel = { ...fixture.catalogModel, package: packagePin, modelId: placementModel.id, model: placementModel }
  const base = structuredClone(fixture.project)
  base.engineering.catalogPackages = [packagePin]
  const baseFloor = base.floors[0]
  const room = baseFloor.routes.find((route) => route.id === fixture.room.id)
  const proposal = await generatePlacement({
    baseRevision: 7, floor: baseFloor, room, evidence: fixture.evidence, codeProfile: fixture.codeProfile,
    ceiling: 'flat-smooth-unobstructed', family: 'HS', catalogModel, algorithmVersion: 1,
    proposalId: 'synthetic-v1-linked-equipment-review',
    generatedAt: '2026-12-19T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  assert.equal(proposal.kind, 'proposal', JSON.stringify(proposal.findings))
  const accepted = await buildPlacementAcceptance(
    base, 7, proposal, 'Synthetic administrator', '2026-12-19T05:00:00.000Z',
    { catalogPackage: pkg },
  )
  const project = accepted.project
  const floor = project.floors[0]
  const routeId = '30303030-3030-4030-8030-3030303030f1'
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'SYNTHETIC v1 linked worksheet · Rev 1',
  }
  floor.routes.push({
    id: routeId, label: 'SYNTHETIC v1 linked N1', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
    circuit: {
      source: 'SYNTHETIC v1 linked route · Rev 1', wire: 'SYNTHETIC pair',
      ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  })
  for (const device of floor.devices) {
    device.load = {
      standby: 1, alarm: 2, aux: 0, other: 0, nacMa: 61, slcMa: 0, addresses: 0,
      nac: routeId, source: 'SYNTHETIC v1 linked device · Rev 1',
    }
  }
  const configuration = fixture.model.configurations[0]
  const candidate = {
    baseRevision: 8,
    panel: { package: packagePin, modelId: syntheticPanel.id, modelRevision: 1 },
    route: {
      floorId: floor.id, routeId, kind: 'NAC',
      membershipDigest: await routeMembershipDigest(project, floor.id, routeId),
    },
    groups: [{
      id: 'v1-linked-refresh', package: packagePin,
      modelId: fixture.model.id, modelRevision: fixture.model.revision, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: floor.devices.map((device) => device.id),
    }],
  }
  const selectionIdentities = [
    { target: { kind: 'worksheet', id: project.id }, selectionId: crypto.randomUUID() },
    ...floor.devices.map((device) => ({
      target: { kind: 'device', id: device.id }, selectionId: crypto.randomUUID(),
    })),
  ]
  return { project, candidate, pkg, selectionIdentities, decision: accepted.decision }
}

test('eligible HS devices linked by a v1 placement decision fail closed for Equipment-only reconfiguration', async () => {
  const context = await acceptedV1LinkedWizard()
  assert.equal(context.decision.content.algorithmVersion, 1)
  assert.ok(context.project.floors[0].devices.every((device) => device.kind === 'HS'))
  assert.deepEqual(placementStaleness(context.project, context.decision.content), [])
  const { placementLinkedReconfigurationFindings } = await import('../shared/equipment.ts')
  assert.ok(placementLinkedReconfigurationFindings(context.project, context.candidate).some((finding) =>
    finding.code === 'placement-equipment-reconfiguration'))
  const before = structuredClone(context.project)
  await assert.rejects(applyEquipmentCandidate({
    project: context.project, candidate: context.candidate, packages: [context.pkg], actor: 'admin',
    identities: {
      selectionIdentities: context.selectionIdentities, candidateTimestamp: wizardTimestamp,
    },
  }), /v1|legacy|placement-linked|reconfiguration/i)
  assert.deepEqual(context.project, before)
})
