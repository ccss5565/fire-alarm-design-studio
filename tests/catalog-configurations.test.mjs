import test from 'node:test'
import assert from 'node:assert/strict'
import { contentDigest } from '../shared/canonical.ts'
import {
  catalogConfigurationSchema,
  compatibilitySettingsSchema,
  configurationConditions,
  configurationPinSchema,
  equipmentModelDraftSchema,
  equipmentModelSchema,
  evaluateCompatibility,
  modelGate,
  verifyModelConfigurations,
} from '../shared/catalog.ts'
import { acceptanceIdSchema } from '../shared/acceptance.ts'
import {
  hs15StudioAllowance,
  studioAllowanceSchema,
  studioAllowances,
} from '../shared/studioAllowances.ts'
import { openCatalog } from '../server/catalog.ts'
import { syntheticPackage } from './fixtures/catalog.mjs'
import {
  realCatalogContent,
  realCompatibilitySource,
  realHsInstallationSource,
  realHsModel,
  realHsSource,
  realIpaModel,
  realIpaSource,
  realP2rledModel,
  realP2rledSource,
  reviewedSyntheticPlacement,
  syntheticAbsentOptional,
  syntheticCatalogContent,
  syntheticCatalogPackage,
  syntheticCompatibilityExamples,
  syntheticHs15,
  syntheticHs30,
  syntheticMissingRequired,
  syntheticP2rled15,
  syntheticP2rled30,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'

const clone = (value) => structuredClone(value)
const configuration = (model, index = 0) => model.configurations[index]
const fact = (model, id) => model.facts.find((candidate) => candidate.id === id)

async function resealConfiguration(model, index, patch) {
  const changed = clone(model)
  const current = changed.configurations[index]
  const unsigned = { ...current, ...patch }
  delete unsigned.digest
  changed.configurations[index] = { ...unsigned, digest: await contentDigest(unsigned) }
  return changed
}

function memoryStore(t) {
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  return store
}

test('legacy models and package digests remain byte-stable without configurations', async () => {
  const legacy = syntheticPackage.models[0]
  assert.equal(Object.hasOwn(legacy, 'configurations'), false)
  assert.deepEqual(equipmentModelSchema.parse(legacy), legacy)
  assert.deepEqual(equipmentModelDraftSchema.parse(legacy), legacy)
  assert.equal(syntheticPackage.digest, 'ef50d3a680c8ac89b2f64b93fe0b255dbd0e41e27c5a4ce459902f7b1c48d2f8')
  assert.equal(await contentDigest(syntheticPackage), syntheticPackage.digest)
  await assert.doesNotReject(verifyModelConfigurations(legacy))
})

test('complete synthetic HS and P2RLED 15/30 records round-trip with stable digests', async () => {
  for (const model of [syntheticHs15, syntheticHs30, syntheticP2rled15, syntheticP2rled30]) {
    const parsed = equipmentModelSchema.parse(model)
    assert.deepEqual(parsed, model)
    assert.equal(configuration(parsed).completeness, 'complete')
    assert.equal(await contentDigest(configuration(parsed)), configuration(parsed).digest)
    await assert.doesNotReject(verifyModelConfigurations(parsed))
  }
  assert.equal(configuration(syntheticHs15).settings.candela, '15')
  assert.equal(configuration(syntheticHs30).settings.candela, '30')
  assert.equal(configuration(syntheticP2rled15).settings.candela, '15')
  assert.equal(configuration(syntheticP2rled30).settings.candela, '30')
})

test('a complete configuration seals exact settings and independently fixed evidence', async () => {
  const selected = configuration(syntheticHs15)
  assert.equal(selected.completeness, 'complete')
  assert.deepEqual(selected.facts, [{ id: 'syn-hs-combined-15', revision: 1 }])
  const { digest, ...unsigned } = selected
  assert.equal(await contentDigest(unsigned), digest)
  assert.equal(digest, 'fdf975cc9a9374c4dcfe631605cb499bea38408a4b7a1ebfc047f98a22b35f73')
  assert.equal(catalogConfigurationSchema.safeParse({
    ...selected,
    supplementalConditions: { ...selected.supplementalConditions, invented: 'x' },
  }).success, false)
  assert.equal(configurationPinSchema.safeParse({
    id: selected.id, revision: selected.revision, digest: selected.digest,
  }).success, true)
  assert.equal(configurationPinSchema.safeParse({ id: selected.id, revision: 0, digest: selected.digest }).success, false)
  assert.equal(compatibilitySettingsSchema.safeParse({ ...selected.settings, extra: 'x' }).success, false)
})

test('duplicate configuration identities and absent or mismatched fact revisions reject', async () => {
  const duplicate = clone(syntheticHs15)
  duplicate.configurations.push(clone(duplicate.configurations[0]))
  assert.equal(equipmentModelSchema.safeParse(duplicate).success, false)

  const absent = clone(syntheticHs15)
  absent.configurations[0].facts[0].id = 'not-present'
  absent.configurations[0].evidence[0].factId = 'not-present'
  assert.equal(equipmentModelSchema.safeParse(absent).success, false)

  const wrongRevision = clone(syntheticHs15)
  wrongRevision.configurations[0].facts[0].revision = 2
  wrongRevision.configurations[0].evidence[0].factRevision = 2
  assert.equal(equipmentModelSchema.safeParse(wrongRevision).success, false)

  const mismatchedEvidence = clone(syntheticHs15)
  mismatchedEvidence.configurations[0].evidence[0].factRevision = 2
  assert.equal(equipmentModelSchema.safeParse(mismatchedEvidence).success, false)
})

test('a bad configuration digest rejects before evidence validation', async () => {
  const badDigest = clone(syntheticHs15)
  badDigest.configurations[0].digest = '0'.repeat(64)
  await assert.rejects(verifyModelConfigurations(badDigest), /Configuration digest does not match/i)
})

test('resealed evidence source, locator and verification drift reject on exact evidence mismatch', async (t) => {
  const cases = [
    ['source', (model) => {
      const evidence = model.configurations[0].evidence[0]
      evidence.source = { ...evidence.source, digest: '0'.repeat(64) }
    }],
    ['locator', (model) => {
      const evidence = model.configurations[0].evidence[0]
      evidence.locator = { ...evidence.locator, pageLabel: '99' }
    }],
    ['verification', (model) => { model.configurations[0].evidence[0].verification = 'engineering-reviewed' }],
  ]
  for (const [name, mutate] of cases) {
    await t.test(name, async () => {
      const changed = clone(syntheticHs15)
      mutate(changed)
      const resealed = await resealConfiguration(changed, 0, {})
      await assert.rejects(
        verifyModelConfigurations(resealed),
        /Configuration evidence\/fact\/source\/locator\/verification mismatch/i,
      )
    })
  }
})

test('configuration evidence with a mismatched fact identity fails schema validation', () => {
  const changed = clone(syntheticHs15)
  changed.configurations[0].evidence[0].factId = 'syn-hs-mounting'
  assert.equal(equipmentModelSchema.safeParse(changed).success, false)
})

test('configuration conditions flatten only the selected complete tuple', () => {
  const selected = configuration(syntheticHs15)
  assert.deepEqual(configurationConditions(selected), {
    ...selected.settings,
    volume: selected.supplementalConditions.volume,
    mounting: selected.supplementalConditions.mounting,
    'switch.1': 'SYNTHETIC-ON',
  })
  assert.equal(configurationConditions(configuration(realHsModel)), null)
})

test('volume, selector, HS tone, and physical switches cannot merge across configurations', async () => {
  const cases = [
    [syntheticHs15, { volume: 'synthetic-low' }],
    [syntheticP2rled15, { selectorPosition: '2' }],
    [syntheticHs15, { switchPositions: { 1: 'SYNTHETIC-OFF' } }],
  ]
  for (const [model, supplementalConditions] of cases) {
    const changed = await resealConfiguration(model, 0, {
      supplementalConditions: { ...configuration(model).supplementalConditions, ...supplementalConditions },
    })
    assert.equal(equipmentModelSchema.safeParse(changed).success, false)
  }
  const wrongTone = clone(syntheticHs15)
  wrongTone.configurations[0].settings.tone = 'synthetic-mechanical-temporal-3'
  assert.equal(equipmentModelSchema.safeParse(wrongTone).success, false)
  const wrongVolume = clone(syntheticHs15)
  wrongVolume.configurations[0].settings.candela = '30'
  assert.equal(equipmentModelSchema.safeParse(wrongVolume).success, false)
})

test('real missing synchronization is inspection-only and cannot become complete without exact evidence', async () => {
  const preview = configuration(realHsModel)
  assert.equal(preview.completeness, 'evidence-preview')
  assert.equal(preview.settings.sync, null)
  assert.equal(configurationConditions(preview), null)
  assert.equal(catalogConfigurationSchema.safeParse({ ...preview, completeness: 'complete' }).success, false)
  const promoted = await resealConfiguration(realHsModel, 0, {
    completeness: 'complete',
    settings: { ...preview.settings, sync: 'invented-sync' },
  })
  await assert.rejects(verifyModelConfigurations(promoted), /source|checked|evidence|conditions/i)
  assert.equal(modelGate(realHsModel, realHsModel.factIds), 0)
})

test('HS datasheet preserves exact source, currents, and physical selector evidence', async () => {
  assert.equal(realHsSource.documentNumber, '8830054 Rev D')
  assert.equal(realHsSource.revision, '5/24')
  assert.equal(realHsSource.originalSha256, '50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7')
  assert.notEqual(realHsSource.originalSha256, await contentDigest(realHsSource))
  assert.equal(fact(realHsModel, 'hs-strobe-15').value, '42')
  assert.equal(fact(realHsModel, 'hs-strobe-30').value, '58')
  assert.equal(fact(realHsModel, 'hs-horn-high-2400-t3').value, '28')
  for (const id of ['hs-strobe-15', 'hs-strobe-30', 'hs-horn-high-2400-t3']) {
    assert.equal(fact(realHsModel, id).unit, 'mA')
    assert.equal(fact(realHsModel, id).locator.pageLabel, '3')
  }
  const switches = fact(realHsModel, 'hs-switches-2400-high')
  assert.equal(switches.locator.pageLabel, '2')
  assert.deepEqual(switches.conditions, {
    'switch.3': 'ON', 'switch.4': 'OFF', 'switch.5': 'ON', 'switch.6': 'ON',
  })
  assert.equal(switches.value, null)
})

test('P2RLED preserves identity, position 1, and combined RMS current over 16–33 V DC', () => {
  assert.equal(realP2rledSource.documentNumber, 'I56-0022-000')
  assert.equal(realP2rledSource.revision, '8/25/2023')
  assert.equal(realP2rledSource.originalSha256, 'd6869b5a559e403e7c852853a7d68f817581dc7d9a328e5ec413f0580d3b7590')
  assert.equal(fact(realP2rledModel, 'p2rled-identity').locator.pageLabel, '1')
  assert.equal(fact(realP2rledModel, 'p2rled-position-1').locator.pageLabel, '4')
  assert.equal(fact(realP2rledModel, 'p2rled-position-1').value, '1')
  for (const [id, value] of [['p2rled-combined-15', '35'], ['p2rled-combined-30', '38']]) {
    const current = fact(realP2rledModel, id)
    assert.equal(current.value, value)
    assert.equal(current.unit, 'mA RMS')
    assert.equal(current.locator.pageLabel, '6')
    assert.equal(current.locator.table, 'Table 3')
    assert.equal(current.conditions.voltageRange, '16–33 V DC')
    assert.equal(current.conditions.selectorPosition, '1')
  }
})

test('IPA keeps per-NAC/shared-supply facts separate and strobe-only capability textual', () => {
  assert.equal(realIpaSource.documentNumber, '8830102-K')
  assert.equal(realIpaSource.revision, '08/26')
  assert.equal(realIpaSource.originalSha256, 'd4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2')
  assert.equal(fact(realIpaModel, 'ipa-nac-count').value, '6')
  assert.equal(fact(realIpaModel, 'ipa-nac-rating').value, '3')
  assert.equal(fact(realIpaModel, 'ipa-nac-rating').unit, 'A')
  assert.equal(fact(realIpaModel, 'ipa-shared-supply').value, '10')
  assert.equal(fact(realIpaModel, 'ipa-shared-supply').unit, 'A')
  assert.equal(fact(realIpaModel, 'ipa-shared-supply').conditions.sharedBy, 'NACs/I/O/P-Link')
  assert.match(realIpaModel.capabilityEvidence, /System Sensor strobe only/)
  assert.ok(realIpaModel.facts.every((item) => item.value === null || /^\d/.test(item.value)))
})

test('compatibility observations retain nonexact identities without assertions or transferred counts', () => {
  assert.equal(realCompatibilitySource.documentNumber, '5403592 Rev Q')
  assert.equal(realCompatibilitySource.revision, '4/26')
  assert.equal(realCompatibilitySource.originalSha256, '5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae')
  assert.equal(fact(realIpaModel, 'ipa-compatibility-column').locator.pageLabel, '3')
  assert.equal(fact(realIpaModel, 'ipa-compatibility-column').conditions.column, 'D')
  assert.equal(fact(realHsModel, 'hs-24w-compatibility-identity').locator.pageLabel, '5')
  assert.equal(fact(realHsModel, 'hs-24w-compatibility-identity').conditions.observedModel, 'HS-24W')
  assert.equal(fact(realP2rledModel, 'p2rl-p2wl-compatibility-identity').locator.pageLabel, '8')
  assert.equal(fact(realP2rledModel, 'p2rl-p2wl-compatibility-identity').conditions.observedModel, 'P2RL/P2WL')
  assert.deepEqual(realCatalogContent().compatibility, [])
  const serialized = JSON.stringify(realCatalogContent())
  assert.equal(serialized.includes('"27"'), false)
  assert.equal(serialized.includes('"68"'), false)
})

test('HS installation evidence stores square-side, lens, four-light, and sleeping limitations separately', () => {
  assert.equal(realHsInstallationSource.documentNumber, '550-0593')
  assert.equal(realHsInstallationSource.revision, '02/01/13')
  assert.equal(realHsInstallationSource.originalSha256, '50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357')
  for (const [id, value, candela] of [['hs-square-side-15', '20', '15'], ['hs-square-side-30', '28', '30']]) {
    const coverage = fact(realHsModel, id)
    assert.equal(coverage.value, value)
    assert.equal(coverage.unit, 'ft')
    assert.equal(coverage.locator.pageLabel, '1')
    assert.equal(coverage.locator.table, 'Table A')
    assert.equal(coverage.conditions.candela, candela)
    assert.equal(coverage.conditions.lights, 'one')
    assert.equal(coverage.conditions.roomShape, 'square')
    assert.match(coverage.exceptions.join(' '), /four-light.*NA/i)
    assert.match(coverage.exceptions.join(' '), /sleeping/i)
  }
  assert.equal(fact(realHsModel, 'hs-wall-lens-min').value, '80')
  assert.equal(fact(realHsModel, 'hs-wall-lens-max').value, '96')
  assert.equal(fact(realHsModel, 'hs-wall-lens-min').unit, 'in')
  assert.equal(realP2rledModel.facts.some((item) => item.id.startsWith('hs-')), false)
})

test('synthetic fixtures are conspicuous, complete, and separate from real evidence', () => {
  const content = syntheticCatalogContent()
  assert.deepEqual(content, {
    sources: syntheticCatalogPackage.sources,
    models: syntheticCatalogPackage.models,
    compatibility: syntheticCatalogPackage.compatibility,
  })
  assert.equal(syntheticCatalogPackage.digest.length, 64)
  for (const model of [syntheticPanel, syntheticHs15, syntheticHs30, syntheticP2rled15, syntheticP2rled30, syntheticAbsentOptional, syntheticMissingRequired]) {
    assert.match(`${model.id} ${model.manufacturer} ${model.model}`, /SYNTHETIC|synthetic/i)
  }
  assert.ok(syntheticPanel.facts.some((item) => item.fieldPath === 'perNacRatingA'))
  for (const model of [syntheticHs15, syntheticHs30, syntheticP2rled15, syntheticP2rled30]) {
    assert.equal(model.facts.some((item) => item.fieldPath === 'nacCurrent'), true)
    assert.ok(model.facts.some((item) => item.fieldPath === 'mounting'))
    assert.ok(model.facts.some((item) => item.fieldPath === 'tone'))
    assert.ok(model.facts.some((item) => item.fieldPath === 'coverage.visibleAreaSqFt'))
    assert.equal(fact(model, configuration(model).facts[0].id).fieldPath, 'nacCurrent')
  }
  assert.equal(syntheticAbsentOptional.facts.some((item) => item.fieldPath === 'coverage.visibleAreaSqFt'), false)
  assert.equal(fact(syntheticMissingRequired, 'syn-missing-required-current').value, null)
  assert.equal(configuration(syntheticMissingRequired).completeness, 'evidence-preview')
  assert.equal(reviewedSyntheticPlacement.package.id, 'synthetic.m7.placement')
  assert.ok(reviewedSyntheticPlacement.comparisons.every((item) => /Synthetic/.test(item.reviewer)))
  assert.ok(reviewedSyntheticPlacement.reviews.every((item) => /Synthetic/.test(item.reviewer)))
})

test('synthetic compatible, prohibited, and unknown examples remain explicit', () => {
  const compatible = evaluateCompatibility(syntheticCatalogContent().compatibility, syntheticCompatibilityExamples.compatible)
  assert.equal(compatible.state, 'compatible')
  const prohibited = evaluateCompatibility(syntheticCatalogContent().compatibility, syntheticCompatibilityExamples.prohibited)
  assert.equal(prohibited.state, 'prohibited')
  const unknown = evaluateCompatibility(syntheticCatalogContent().compatibility, syntheticCompatibilityExamples.unknown)
  assert.equal(unknown.state, 'unknown')
  assert.deepEqual(unknown.assertionIds, [])
})

test('acceptance IDs and the sole Studio allowance have strict scoped provenance', () => {
  assert.equal(acceptanceIdSchema.safeParse(crypto.randomUUID()).success, true)
  assert.equal(acceptanceIdSchema.safeParse('not-a-uuid').success, false)
  assert.deepEqual(studioAllowances, [hs15StudioAllowance])
  assert.deepEqual(studioAllowanceSchema.parse(hs15StudioAllowance), hs15StudioAllowance)
  assert.equal(hs15StudioAllowance.value, '70')
  assert.equal(hs15StudioAllowance.unit, 'mA')
  assert.equal(hs15StudioAllowance.scope.model, 'HS-24WR')
  assert.equal(hs15StudioAllowance.scope.candela, '15')
  assert.equal(hs15StudioAllowance.scope.volume, 'high')
  assert.match(hs15StudioAllowance.reason, /allowance/i)
  assert.match(hs15StudioAllowance.provenance, /evidence\/m3-source-validation\.md/)
  assert.equal(studioAllowanceSchema.safeParse({ ...hs15StudioAllowance, extra: true }).success, false)
})

test('publication retains inspectable real models disabled and rejects invalid configurations', async (t) => {
  const store = memoryStore(t)
  const draft = store.createDraft({
    kind: 'catalog', packageId: 'm7.real.inspection', baseRevision: 0,
    actor: 'M7 fixture publisher', reason: 'Publish transcribed real inspection evidence',
  })
  store.updateDraft(draft.id, 1, realCatalogContent(), 'M7 fixture publisher')
  const published = await store.publishDraft(draft.id, 2, 'M7 fixture publisher', 'Retain real inspection-only models')
  assert.deepEqual(published.models.map((model) => model.id), [realIpaModel.id, realHsModel.id, realP2rledModel.id])
  assert.deepEqual(published.compatibility, [])
  assert.ok(published.models.every((model) => modelGate(model, model.factIds) === 0))
  assert.equal(store.listDrafts().length, 0)

  const invalidStore = memoryStore(t)
  const invalidContent = realCatalogContent()
  invalidContent.models[1].configurations[0].digest = '0'.repeat(64)
  const invalidDraft = invalidStore.createDraft({
    kind: 'catalog', packageId: 'm7.real.inspection', baseRevision: 0,
    actor: 'M7 fixture publisher', reason: 'Exercise invalid configuration rejection',
  })
  invalidStore.updateDraft(invalidDraft.id, 1, invalidContent, 'M7 fixture publisher')
  await assert.rejects(
    invalidStore.publishDraft(invalidDraft.id, 2, 'M7 fixture publisher', 'Reject invalid configuration'),
    /digest/i,
  )
  assert.equal(invalidStore.listPackages('catalog').length, 0)
  assert.equal(invalidStore.getDraft(invalidDraft.id).content.models[1].configurations.length, realHsModel.configurations.length)
})

test('import verification rejects a resealed package with invalid configuration evidence', async (t) => {
  const store = memoryStore(t)
  const draft = store.createDraft({
    kind: 'catalog', packageId: 'm7.real.inspection', baseRevision: 0,
    actor: 'M7 fixture publisher', reason: 'Create inspection package for import rejection control',
  })
  store.updateDraft(draft.id, 1, realCatalogContent(), 'M7 fixture publisher')
  const published = await store.publishDraft(draft.id, 2, 'M7 fixture publisher', 'Publish import control')
  const changed = clone(published)
  changed.models[1].configurations[0].evidence[0].locator.pageLabel = '99'
  const changedConfiguration = changed.models[1].configurations[0]
  delete changedConfiguration.digest
  changedConfiguration.digest = await contentDigest(changedConfiguration)
  delete changed.digest
  changed.digest = await contentDigest(changed)

  const importing = memoryStore(t)
  await assert.rejects(importing.importPackage(changed), /evidence|locator|digest/i)
  assert.equal(importing.listPackages('catalog').length, 0)
  const remainder = importing.listDrafts()
  assert.equal(remainder.length, 1)
  assert.equal(remainder[0].content.models[1].configurations[0].evidence[0].locator.pageLabel, '99')
})
