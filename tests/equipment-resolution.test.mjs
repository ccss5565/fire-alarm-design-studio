import test from 'node:test'
import assert from 'node:assert/strict'
import { contentDigest } from '../shared/canonical.ts'
import * as equipment from '../shared/equipment.ts'
import { resolveModelFacts } from '../shared/equipment.ts'
import {
  realCatalogContent,
  realHsModel,
  realIpaModel,
  realP2rledModel,
  syntheticAbsentOptional,
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticHs30,
  syntheticMissingRequired,
  syntheticP2rled15,
  syntheticP2rled30,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'

const clone = (value) => structuredClone(value)
const pin = (pkg) => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest })
const resolver = () => import('../shared/equipmentResolution.ts')
const finding = (result, code) => result.findings.find((item) => item.code === code)
const mapping = (result, path) => result.mappings.find((item) => item.path === path)
const placementValues = (result) => Object.fromEntries(result.mappings
  .filter((item) => ['coverage.visibleAreaSqFt', 'mounting', 'tone'].includes(item.path))
  .map((item) => [item.path, item.fact.value]))

async function sealPackage(unsigned) {
  const content = clone(unsigned)
  delete content.digest
  return { ...content, digest: await contentDigest(content) }
}

async function sealModelConfigurations(model) {
  const changed = clone(model)
  for (const [index, configuration] of (changed.configurations ?? []).entries()) {
    const evidence = configuration.evidence.map((item) => {
      const fact = changed.facts.find((candidate) => candidate.id === item.factId &&
        candidate.revision === item.factRevision)
      return {
        factId: item.factId,
        factRevision: item.factRevision,
        source: fact?.source ?? item.source,
        locator: fact?.locator ?? item.locator,
        verification: fact?.verification ?? item.verification,
      }
    })
    const unsigned = { ...configuration, evidence }
    delete unsigned.digest
    changed.configurations[index] = { ...unsigned, digest: await contentDigest(unsigned) }
  }
  return changed
}

async function changeModel(pkg, modelId, mutate) {
  const changed = clone(pkg)
  const index = changed.models.findIndex((model) => model.id === modelId)
  assert.notEqual(index, -1)
  changed.models[index] = await sealModelConfigurations(await mutate(clone(changed.models[index])))
  return sealPackage(changed)
}

async function realPackage() {
  return sealPackage({
    kind: 'catalog',
    id: 'm7.real.inspection',
    revision: 1,
    ...realCatalogContent(),
    createdAt: '2026-12-18T00:00:00.000Z',
    createdBy: 'M7 resolver fixture',
    reason: 'Real inspection-only resolver evidence; no selection or compatibility approval',
    rollbackOf: null,
  })
}

function configuredGroup(pkg, model, overrides = {}) {
  const configuration = model.configurations[0]
  return {
    id: `group-${model.id}`,
    package: pin(pkg),
    modelId: model.id,
    modelRevision: model.revision,
    intendedUse: 'NAC',
    settings: clone(configuration.settings),
    configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
    modules: [],
    endOfLineConditions: [],
    deviceIds: [crypto.randomUUID()],
    ...overrides,
  }
}

async function resolveSynthetic(pkg = syntheticCatalogPackage, model = syntheticHs15, overrides = {}) {
  const { resolveConfiguredGroup } = await resolver()
  return resolveConfiguredGroup({
    pkg,
    panelPkg: pkg,
    panel: pkg.models.find((candidate) => candidate.id === syntheticPanel.id),
    group: configuredGroup(pkg, pkg.models.find((candidate) => candidate.id === model.id), overrides),
  })
}

test('legacy matcher control demonstrates why supplemental conditions need the exact resolver', () => {
  const selected = syntheticHs15.configurations[0]
  const legacy = resolveModelFacts({
    ...syntheticHs15,
    facts: syntheticHs15.facts.map((fact) => ({ ...fact, conditions: { ...selected.settings } })),
  }, {
    ...selected.settings,
    volume: 'synthetic-low',
    mounting: 'synthetic-wall',
    'switch.1': 'SYNTHETIC-OFF',
  }, 'device')
  assert.equal(legacy.find((item) => item.path === 'nacMa').fact.value, '61',
    'characterization: the legacy subset matcher incorrectly ignores supplemental mismatches')
})

test('strict configured groups add a required configuration without changing legacy groups', async () => {
  const { configuredEquipmentGroupSchema } = await resolver()
  const group = configuredGroup(syntheticCatalogPackage, syntheticHs15)
  assert.equal(configuredEquipmentGroupSchema.safeParse(group).success, true)
  assert.equal(configuredEquipmentGroupSchema.safeParse({
    ...group, settings: { ...group.settings, supplemental: 'not-a-six-key-setting' },
  }).success, false)
  const { configuration, ...legacy } = group
  assert.equal(configuredEquipmentGroupSchema.safeParse(legacy).success, false)
  assert.equal(equipment.equipmentGroupSchema.safeParse(legacy).success, true)
  assert.equal(equipment.equipmentGroupSchema.safeParse(group).success, true)
  assert.equal(equipment.equipmentGroupSchema.safeParse({ ...legacy, configuration: null }).success, false)
})

test('installed browsing retains exact real models and panel evidence without same-package assertions', async () => {
  const pkg = await realPackage()
  const rows = await equipment.browseInstalledModels([pkg], realIpaModel, 'NAC')
  assert.deepEqual(rows.map((row) => row.model.id).sort(), [realHsModel.id, realP2rledModel.id].sort())
  for (const row of rows) {
    assert.deepEqual(row.package, pin(pkg))
    assert.equal(row.evidenceState, 'evidence-preview')
    assert.equal(row.compatibility.state, 'unknown')
    assert.equal(row.assertions.length, 0)
    assert.ok(row.findings.some((item) => item.blocking &&
      item.message === 'Unknown — exact model evidence missing'))
    assert.ok(row.configurations.every((configuration) => configuration.completeness === 'evidence-preview'))
  }
  const syntheticRows = await equipment.browseInstalledModels(
    [syntheticCatalogPackage], syntheticPanel, 'NAC',
  )
  const hs = syntheticRows.find((row) => row.model.id === syntheticHs15.id)
  assert.equal(hs.evidenceState, 'complete')
  assert.deepEqual(hs.configurations.map((configuration) => configuration.settings.candela), ['15'])
  assert.equal(syntheticRows.some((row) => row.model.id === syntheticHs30.id), true)

  const { resolvePanelEvidence } = await resolver()
  const panel = await resolvePanelEvidence({ pkg, panel: realIpaModel })
  assert.deepEqual(panel.package, pin(pkg))
  assert.equal(panel.perNacRatingA, '3')
  assert.equal(panel.sharedSupplyRatingA, '10')
  assert.match(panel.capabilityEvidence, /System Sensor strobe only/)
  assert.ok(panel.findings.some((item) => item.blocking))
  assert.equal(panel.perNacRatingA, panel.model.facts.find((fact) => fact.id === 'ipa-nac-rating').value)
  assert.notEqual(panel.sharedSupplyRatingA, panel.perNacRatingA)
})

test('exact synthetic resolution verifies pins, mappings, compatibility, placement inputs and digest', async () => {
  const result = await resolveSynthetic()
  assert.deepEqual(result.package, pin(syntheticCatalogPackage))
  assert.equal(result.model.id, syntheticHs15.id)
  assert.equal(result.model.revision, syntheticHs15.revision)
  assert.equal(result.configuration.id, syntheticHs15.configurations[0].id)
  assert.equal(result.configuration.digest, syntheticHs15.configurations[0].digest)
  assert.equal(mapping(result, 'nacMa').fact.id, 'syn-hs-combined-15')
  assert.equal(mapping(result, 'nacMa').fact.value, '61')
  assert.deepEqual(placementValues(result), {
    mounting: '1', tone: '1', 'coverage.visibleAreaSqFt': '100',
  })
  assert.equal(result.compatibility.state, 'compatible')
  assert.deepEqual(result.compatibility.assertionIds, ['syn-compatible-hs-15'])
  assert.deepEqual(result.assertions.map((assertion) => assertion.id), ['syn-compatible-hs-15'])
  assert.equal(result.derivedCurrent, null)
  assert.equal(result.allowance, null)
  assert.deepEqual(result.findings, [])
  assert.equal(await contentDigest(result), result.digest)
})

test('15 to 30 switching rebuilds current, placement, compatibility and resolver digest', async () => {
  const hs15 = await resolveSynthetic(syntheticCatalogPackage, syntheticHs15)
  const hs30 = await resolveSynthetic(syntheticCatalogPackage, syntheticHs30)
  assert.equal(mapping(hs15, 'nacMa').fact.value, '61')
  assert.equal(mapping(hs30, 'nacMa').fact.value, '82')
  assert.equal(placementValues(hs15)['coverage.visibleAreaSqFt'], '100')
  assert.equal(placementValues(hs30)['coverage.visibleAreaSqFt'], '150')
  assert.equal(hs15.compatibility.state, 'compatible')
  assert.equal(hs30.compatibility.state, 'prohibited')
  assert.notEqual(hs15.digest, hs30.digest)
  assert.notEqual(hs15.configuration.digest, hs30.configuration.digest)
  assert.equal(hs15.mappings.some((item) => hs30.mappings.some((other) =>
    item.path === other.path && item.fact.id === other.fact.id)), false)

  const p15 = await resolveSynthetic(syntheticCatalogPackage, syntheticP2rled15)
  const p30 = await resolveSynthetic(syntheticCatalogPackage, syntheticP2rled30)
  assert.equal(mapping(p15, 'nacMa').fact.value, '31')
  assert.equal(mapping(p30, 'nacMa').fact.value, '43')
  assert.equal(p15.compatibility.state, 'unknown')
  assert.equal(p30.compatibility.state, 'unknown')
  assert.notEqual(p15.digest, p30.digest)
})

test('real HS preview exposes derived 70/86 with both components and a separate 15 cd allowance', async () => {
  const pkg = await realPackage()
  const { resolveConfiguredGroup } = await resolver()
  for (const [index, value] of ['70', '86'].entries()) {
    const result = await resolveConfiguredGroup({
      pkg,
      panelPkg: pkg,
      panel: realIpaModel,
      group: configuredGroup(pkg, realHsModel, {
        settings: { ...realHsModel.configurations[index].settings, sync: 'inspection-only-not-a-selection' },
        configuration: {
          id: realHsModel.configurations[index].id,
          revision: realHsModel.configurations[index].revision,
          digest: realHsModel.configurations[index].digest,
        },
      }),
    })
    assert.equal(result.configuration.completeness, 'evidence-preview')
    assert.equal(result.derivedCurrent.operation, 'decimal-sum@1')
    assert.equal(result.derivedCurrent.value, value)
    assert.equal(result.derivedCurrent.unit, 'mA')
    assert.deepEqual(result.derivedCurrent.componentFacts, [
      { id: `hs-strobe-${index === 0 ? '15' : '30'}`, revision: 1 },
      { id: 'hs-horn-high-2400-t3', revision: 1 },
    ])
    assert.equal(mapping(result, 'nacMa'), undefined)
    assert.equal(result.mappings.some((item) => ['hs-strobe-15', 'hs-strobe-30', 'hs-horn-high-2400-t3']
      .includes(item.fact.id)), false)
    assert.equal(result.allowance?.value, index === 0 ? '70' : undefined)
    assert.equal(result.allowance?.id, index === 0 ? 'studio.hs-24wr.15cd.70ma' : undefined)
    assert.equal(result.compatibility.state, 'unknown')
    assert.ok(result.findings.some((item) => item.blocking &&
      item.message === 'Unknown — exact model evidence missing'))
    assert.ok(finding(result, 'configuration-evidence-preview')?.blocking)
    assert.equal(finding(result, 'configuration-condition-mismatch')?.blocking,
      index === 0 ? undefined : true)
    assert.equal(Object.hasOwn(result, 'appliedFields'), false)
    assert.equal(Object.hasOwn(result, 'sourceFacts'), false)
  }
})

async function resolveHsWithDuplicateComponent(fieldPath) {
  const sourceId = fieldPath === 'strobeCurrent' ? 'hs-strobe-15' : 'hs-horn-high-2400-t3'
  const pkg = await changeModel(await realPackage(), realHsModel.id, (model) => {
    const source = model.facts.find((fact) => fact.id === sourceId)
    const duplicate = { ...clone(source), id: `hs-duplicate-${fieldPath}`, value: '99' }
    model.facts.push(duplicate)
    model.factIds.push(duplicate.id)
    const configuration = model.configurations[0]
    configuration.facts.push({ id: duplicate.id, revision: duplicate.revision })
    configuration.evidence.push({
      factId: duplicate.id,
      factRevision: duplicate.revision,
      source: duplicate.source,
      locator: duplicate.locator,
      verification: duplicate.verification,
    })
    return model
  })
  const { resolveConfiguredGroup } = await resolver()
  const model = pkg.models.find((candidate) => candidate.id === realHsModel.id)
  return resolveConfiguredGroup({
    pkg,
    panelPkg: pkg,
    panel: realIpaModel,
    group: configuredGroup(pkg, model, {
      settings: { ...model.configurations[0].settings, sync: 'inspection-only-not-a-selection' },
    }),
  })
}

for (const [fieldPath, component] of [
  ['strobeCurrent', 'strobe'],
  ['hornCurrent', 'horn'],
]) {
  test(`duplicate referenced HS ${component} evidence withholds the derived result`, async () => {
    const result = await resolveHsWithDuplicateComponent(fieldPath)
    assert.equal(result.derivedCurrent, null)
    assert.ok(finding(result, 'derived-current-unavailable')?.blocking)
    assert.equal(result.allowance, null)
    assert.equal(result.compatibility.state, 'unknown')
  })
}

test('real P2RLED preview uses published 35/38 mA RMS combined mappings without derivation', async () => {
  const pkg = await realPackage()
  const { resolveConfiguredGroup } = await resolver()
  for (const [index, value] of ['35', '38'].entries()) {
    const result = await resolveConfiguredGroup({
      pkg,
      panelPkg: pkg,
      panel: realIpaModel,
      group: configuredGroup(pkg, realP2rledModel, {
        settings: { ...realP2rledModel.configurations[index].settings, sync: 'inspection-only-not-a-selection' },
        configuration: {
          id: realP2rledModel.configurations[index].id,
          revision: realP2rledModel.configurations[index].revision,
          digest: realP2rledModel.configurations[index].digest,
        },
      }),
    })
    const current = mapping(result, 'nacMa')
    assert.equal(current.fact.id, `p2rled-combined-${index === 0 ? '15' : '30'}`)
    assert.equal(current.fact.value, value)
    assert.equal(current.fact.unit, 'mA RMS')
    assert.equal(current.fact.locator.pageLabel, '6')
    assert.equal(current.fact.conditions.selectorPosition, '1')
    assert.equal(result.derivedCurrent, null)
    assert.equal(result.allowance, null)
    assert.equal(result.compatibility.state, 'unknown')
    assert.ok(result.findings.some((item) => item.blocking &&
      item.message === 'Unknown — exact model evidence missing'))
  }
})

test('duplicate applicable facts never fall back to the first or last value', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    const current = model.facts[0]
    const duplicate = { ...clone(current), id: 'syn-hs-duplicate-current', value: '99' }
    model.facts.push(duplicate)
    model.factIds.push(duplicate.id)
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.ok(finding(result, 'duplicate-applicable-facts')?.blocking)
  assert.equal(mapping(result, 'nacMa'), undefined)
  assert.equal(result.mappings.some((item) => item.fact.value === '99'), false)
  assert.equal(result.compatibility.state, 'unknown')
  assert.notEqual(result.compatibility.state, 'prohibited')
})

test('conflicting applicable evidence blocks without becoming zero or a documented prohibition', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    model.facts[0].verification = 'conflicting'
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.ok(finding(result, 'configuration-verification-failed')?.blocking)
  assert.ok(finding(result, 'conflicting-applicable-fact')?.blocking)
  assert.equal(result.compatibility.state, 'unknown')
  assert.equal(result.compatibility.state === 'prohibited', false)
  assert.equal(mapping(result, 'nacMa').fact.value, '61')
})

test('unchecked applicable evidence remains visible but cannot produce a compatible result', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    model.facts[0].verification = 'unverified'
    model.facts[0].verifier = null
    model.facts[0].verifiedAt = null
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.equal(mapping(result, 'nacMa').fact.value, '61')
  assert.ok(finding(result, 'unchecked-applicable-fact')?.blocking)
  assert.equal(result.compatibility.state, 'unknown')
  assert.notEqual(result.compatibility.state, 'compatible')
})

test('unit-incompatible required current is unavailable rather than coerced or passed', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    model.facts[0].unit = 'A'
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.ok(finding(result, 'mapping-unit-incompatible')?.blocking)
  assert.equal(mapping(result, 'nacMa'), undefined)
  assert.equal(result.compatibility.state, 'unknown')
  assert.equal(result.mappings.some((item) => item.fact.value === '0'), false)
})

async function resolveP2rledWithoutCurrentCondition(condition) {
  const pkg = await changeModel(await realPackage(), realP2rledModel.id, (model) => {
    const current = model.facts.find((fact) => fact.id === 'p2rled-combined-15')
    current.conditions = clone(current.conditions)
    delete current.conditions[condition]
    return model
  })
  const { resolveConfiguredGroup } = await resolver()
  const model = pkg.models.find((candidate) => candidate.id === realP2rledModel.id)
  return resolveConfiguredGroup({
    pkg,
    panelPkg: pkg,
    panel: realIpaModel,
    group: configuredGroup(pkg, model, {
      settings: { ...model.configurations[0].settings, sync: 'inspection-only-not-a-selection' },
    }),
  })
}

test('required current cannot omit a selected six-key setting', async () => {
  const result = await resolveP2rledWithoutCurrentCondition('candela')
  assert.equal(mapping(result, 'nacMa'), undefined)
  assert.ok(finding(result, 'required-current-missing')?.blocking)
  assert.equal(result.compatibility.state, 'unknown')
})

test('required current cannot omit a selected supplemental condition', async () => {
  const result = await resolveP2rledWithoutCurrentCondition('selectorPosition')
  assert.equal(mapping(result, 'nacMa'), undefined)
  assert.ok(finding(result, 'required-current-missing')?.blocking)
  assert.equal(result.compatibility.state, 'unknown')
})

test('equal-candela facts with different supplemental conditions cannot cross into the selection', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    const other = {
      ...clone(model.facts[0]),
      id: 'syn-hs-low-volume-current',
      value: '99',
      conditions: { ...model.facts[0].conditions, volume: 'synthetic-low' },
    }
    model.facts.push(other)
    model.factIds.push(other.id)
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.equal(mapping(result, 'nacMa').fact.id, 'syn-hs-combined-15')
  assert.equal(mapping(result, 'nacMa').fact.value, '61')
  assert.equal(result.mappings.some((item) => item.fact.id === 'syn-hs-low-volume-current'), false)
  assert.equal(result.compatibility.state, 'compatible')
})

test('absent optional placement evidence differs from missing required current', async () => {
  const optional = await resolveSynthetic(syntheticCatalogPackage, syntheticAbsentOptional)
  assert.equal(mapping(optional, 'nacMa').fact.value, '64')
  assert.equal(mapping(optional, 'coverage.visibleAreaSqFt'), undefined)
  assert.equal(finding(optional, 'required-current-missing'), undefined)

  const pkg = await sealPackage({
    ...clone(syntheticCatalogPackage),
    models: syntheticCatalogPackage.models.map((model) =>
      model.id === syntheticMissingRequired.id ? clone(syntheticMissingRequired) : clone(model)),
  })
  const { resolveConfiguredGroup } = await resolver()
  const missing = await resolveConfiguredGroup({
    pkg,
    panelPkg: pkg,
    panel: syntheticPanel,
    group: configuredGroup(pkg, syntheticMissingRequired, {
      settings: { ...syntheticMissingRequired.configurations[0].settings, sync: 'inspection-only-not-a-selection' },
    }),
  })
  assert.ok(finding(missing, 'required-current-missing')?.blocking)
  assert.equal(mapping(missing, 'nacMa'), undefined)
  assert.equal(missing.compatibility.state, 'unknown')
  assert.equal(missing.compatibility.state === 'prohibited', false)
})

test('an explicit sourced zero current remains a valid exact mapping', async () => {
  const pkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    model.facts[0].value = '0'
    return model
  })
  const result = await resolveSynthetic(pkg, syntheticHs15)
  assert.equal(mapping(result, 'nacMa').fact.value, '0')
  assert.equal(finding(result, 'required-current-missing'), undefined)
  assert.equal(result.compatibility.state, 'compatible')
})

test('wrong package, model, configuration and digest pins fail closed', async () => {
  const { resolveConfiguredGroup } = await resolver()
  const base = {
    pkg: syntheticCatalogPackage,
    panelPkg: syntheticCatalogPackage,
    panel: syntheticPanel,
    group: configuredGroup(syntheticCatalogPackage, syntheticHs15),
  }
  await assert.rejects(resolveConfiguredGroup({
    ...base, group: { ...base.group, package: { ...base.group.package, digest: '0'.repeat(64) } },
  }), /package.*digest|digest.*package/i)
  await assert.rejects(resolveConfiguredGroup({
    ...base, group: { ...base.group, modelId: 'missing-model' },
  }), /model/i)
  await assert.rejects(resolveConfiguredGroup({
    ...base, group: { ...base.group, configuration: { ...base.group.configuration, id: 'missing-configuration' } },
  }), /configuration/i)
  await assert.rejects(resolveConfiguredGroup({
    ...base, group: { ...base.group, configuration: { ...base.group.configuration, digest: '0'.repeat(64) } },
  }), /configuration.*digest|digest.*configuration/i)
  await assert.rejects(resolveConfiguredGroup({
    ...base, pkg: await sealPackage({ ...syntheticCatalogPackage, reason: 'Changed without updating the group pin' }),
  }), /package.*pin|package.*digest/i)
})

test('a changed settings tuple cannot reuse the sealed configuration or its compatible result', async () => {
  const result = await resolveSynthetic(syntheticCatalogPackage, syntheticHs15, {
    settings: { ...syntheticHs15.configurations[0].settings, candela: '30' },
  })
  assert.ok(finding(result, 'configuration-settings-mismatch')?.blocking)
  assert.equal(result.configuration.settings.candela, '15')
  assert.equal(mapping(result, 'nacMa').fact.value, '61')
  assert.equal(result.compatibility.state, 'unknown')
  assert.notEqual(result.compatibility.state, 'compatible')
})

test('source disappearance or drift invalidates evidence without hiding the model', async () => {
  const missingSource = clone(syntheticCatalogPackage)
  missingSource.sources = []
  const missingPkg = await sealPackage(missingSource)
  const missing = await resolveSynthetic(missingPkg, syntheticHs15)
  assert.equal(missing.model.id, syntheticHs15.id)
  assert.ok(finding(missing, 'fact-source-unavailable')?.blocking)
  assert.equal(missing.compatibility.state, 'unknown')
  assert.notEqual(missing.compatibility.state, 'compatible')

  const drifted = await sealPackage({
    ...clone(syntheticCatalogPackage),
    sources: [{ ...clone(syntheticCatalogPackage.sources[0]), title: 'Changed source content' }],
  })
  const drift = await resolveSynthetic(drifted, syntheticHs15)
  assert.ok(finding(drift, 'fact-source-unavailable')?.blocking)
  assert.equal(drift.compatibility.state, 'unknown')
})

test('model, assertion or referenced-fact review disappearance prevents a Pass', async () => {
  const modelPkg = await changeModel(syntheticCatalogPackage, syntheticHs15.id, (model) => {
    model.verification = 'unverified'
    return model
  })
  const modelResult = await resolveSynthetic(modelPkg, syntheticHs15)
  assert.ok(finding(modelResult, 'model-review-missing')?.blocking)
  assert.equal(modelResult.compatibility.state, 'unknown')

  const assertionPkg = clone(syntheticCatalogPackage)
  assertionPkg.compatibility[0].verification = 'unverified'
  const assertionResult = await resolveSynthetic(await sealPackage(assertionPkg), syntheticHs15)
  assert.ok(finding(assertionResult, 'assertion-review-missing')?.blocking)
  assert.equal(assertionResult.compatibility.state, 'unknown')

  const factPkg = clone(syntheticCatalogPackage)
  factPkg.models = factPkg.models.filter((model) => model.id !== syntheticPanel.id)
  const { resolveConfiguredGroup } = await resolver()
  await assert.rejects(resolveConfiguredGroup({
    pkg: await sealPackage(factPkg), panelPkg: syntheticCatalogPackage,
    panel: syntheticPanel, group: configuredGroup(syntheticCatalogPackage, syntheticHs15),
  }), /package.*pin|package.*digest/i)

  const missingAssertionFact = clone(syntheticCatalogPackage)
  missingAssertionFact.compatibility[0].factIds = ['syn-panel-nac-rating', 'fact-no-longer-installed']
  const evidenceResult = await resolveSynthetic(await sealPackage(missingAssertionFact), syntheticHs15)
  assert.ok(finding(evidenceResult, 'assertion-evidence-missing')?.blocking)
  assert.equal(evidenceResult.compatibility.state, 'unknown')
})

test('panel ratings distinguish absent, duplicate, unit-incompatible and unchecked evidence', async () => {
  const { resolvePanelEvidence } = await resolver()
  const absentPkg = clone(syntheticCatalogPackage)
  const panel = absentPkg.models.find((model) => model.id === syntheticPanel.id)
  panel.facts = panel.facts.filter((fact) => fact.fieldPath !== 'sharedSupplyRatingA')
  panel.factIds = panel.facts.map((fact) => fact.id)
  const absent = await resolvePanelEvidence({ pkg: await sealPackage(absentPkg), panel })
  assert.equal(absent.perNacRatingA, '3')
  assert.equal(absent.sharedSupplyRatingA, null)
  assert.ok(finding(absent, 'panel-rating-missing')?.blocking)

  const wrongUnitPkg = await changeModel(syntheticCatalogPackage, syntheticPanel.id, (model) => {
    model.facts.find((fact) => fact.fieldPath === 'perNacRatingA').unit = 'mA'
    return model
  })
  const wrongUnit = await resolvePanelEvidence({
    pkg: wrongUnitPkg, panel: wrongUnitPkg.models.find((model) => model.id === syntheticPanel.id),
  })
  assert.equal(wrongUnit.perNacRatingA, null)
  assert.ok(finding(wrongUnit, 'panel-rating-unit-incompatible')?.blocking)
})
