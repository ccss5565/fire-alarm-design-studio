import test from 'node:test'
import assert from 'node:assert/strict'
import {
  candidateDigest,
  equipmentCandidateSchema,
  equipmentIntentSchema,
} from '../shared/equipment.ts'
import {
  selectionSettings,
  settingsContext,
  sealSnapshot,
  runContextSchema,
} from '../shared/engineering.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'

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
  assert.ok(runContextSchema.safeParse(grouped).success)
  assert.ok(!runContextSchema.safeParse({
    ...base, settingGroups: [{ id: 'group-1', modelId: 'm', modelRevision: 1, settings: {}, unknown: 1 }],
  }).success)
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
  const single = settingsContext([hsA15])
  assert.deepEqual(single.settingGroups, undefined)
  assert.equal(single.settings.candela, '15')
  const multi = settingsContext([hsA15, hsA30])
  assert.deepEqual(multi.settings, {})
  assert.equal(multi.settingGroups.length, 2)
  assert.deepEqual(settingsContext([hsA30, hsA15]), multi, 'order-independent grouping')
  assert.deepEqual(settingsContext([]), { settings: {} })
  assert.equal(selectionSettings(hsA15).candela, '15')
})

import {
  panelOptions, shortlistModels, settingChoices, resolveModelFacts, evaluateGroup,
} from '../shared/equipment.ts'

test('panel options and shortlists come only from installed packages', async () => {
  const catalog = await equipmentCatalog()
  const panels = panelOptions([catalog])
  assert.equal(panels.length, 1)
  assert.equal(panels[0].model.id, 'test-panel-1')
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
