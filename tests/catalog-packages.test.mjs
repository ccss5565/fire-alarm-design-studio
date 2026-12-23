import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contentDigest } from '../shared/canonical.ts'
import { rulePackageSchema } from '../shared/rules.ts'
import { openCatalog } from '../server/catalog.ts'
import {
  publishSyntheticPackage,
  syntheticCatalogContent,
  syntheticFact,
  syntheticModel,
  syntheticPackage,
  syntheticSource,
} from './fixtures/catalog.mjs'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
} from './fixtures/placement-rules.mjs'
import { syntheticRequirementDefinition } from './fixtures/plan-generation.mjs'

const memoryStore = (t) => {
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  return store
}

const createUpdatedDraft = (store, content, packageId = 'synthetic.catalog') => {
  const draft = store.createDraft({ kind: 'catalog', packageId, baseRevision: 0, actor: 'admin', reason: 'Initial synthetic source' })
  store.updateDraft(draft.id, 1, content, 'admin')
  return draft
}

const withSourceDigest = async (content) => {
  const digest = await contentDigest(content.sources[0])
  for (const model of content.models) {
    for (const fact of model.facts) {
      if (fact.source) fact.source = { ...fact.source, digest }
    }
  }
  return content
}

test('publication freezes content and same identity with different digest conflicts', async (t) => {
  const store = memoryStore(t)
  const draft = createUpdatedDraft(store, syntheticCatalogContent())
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared the source and row')
  const published = await store.publishDraft(draft.id, 3, 'admin', 'Publish synthetic draft')
  assert.equal(published.revision, 1)
  assert.equal(published.digest, await contentDigest(published))
  assert.equal(store.getPackage('catalog', published.id, 1).digest, published.digest)
  assert.equal(store.listPackages('catalog').length, 1)
  assert.throws(() => store.updateDraft(draft.id, 2, syntheticCatalogContent(), 'admin'), /not-found/)
  await assert.rejects(store.importPackage({ ...published, models: [] }), /digest-conflict/)
  assert.equal((await store.importPackage(published)).digest, published.digest)
  assert.throws(() => store.db.prepare("UPDATE packages SET content='changed' WHERE id=?").run(published.id), /immutable/i)
})

test('correction, exact review, audit and rollback retain history without transferring review', async (t) => {
  const store = memoryStore(t)
  const published = await publishSyntheticPackage(store)
  const correction = store.createDraft({ kind: 'catalog', packageId: published.id, baseRevision: 1, actor: 'admin', reason: 'Correct current' })
  const changed = syntheticCatalogContent()
  changed.models[0].facts[0].value = '0.600'
  store.updateDraft(correction.id, 1, changed, 'admin')
  assert.equal(store.getDraft(correction.id).content.models[0].facts[0].verification, 'unverified')
  store.verifyDraftFact(correction.id, 2, changed.models[0].facts[0].id, 'Reviewer B', 'Compared synthetic table row 2')
  const second = await store.publishDraft(correction.id, 3, 'admin', 'Publish correction')
  store.attestPackage({
    kind: 'catalog', packageId: published.id, revision: 2, digest: second.digest,
    subjectDigest: second.digest, decision: 'reviewed', reviewer: 'Qualified reviewer reference',
    scope: 'Synthetic arithmetic only', note: 'No product approval',
  })
  assert.throws(() => store.attestPackage({
    kind: 'catalog', packageId: published.id, revision: 2, digest: published.digest,
    subjectDigest: second.digest, decision: 'reviewed', reviewer: 'Qualified reviewer reference',
    scope: 'Wrong digest', note: 'No approval',
  }), /digest-conflict/)
  const rollback = await store.rollbackPackage({ kind: 'catalog', packageId: published.id, targetRevision: 1, actor: 'admin', reason: 'Return global default to revision 1 content' })
  assert.equal(rollback.revision, 3)
  assert.equal(rollback.rollbackOf, 1)
  assert.notEqual(rollback.digest, published.digest)
  assert.equal(store.getPackage('catalog', published.id, 1).digest, published.digest)
  assert.equal(store.listAttestations('catalog', published.id, 2).length, 1)
  assert.equal(store.listAttestations('catalog', published.id, 3).length, 0)
  const audit = store.db.prepare("SELECT actor,reason,outcome FROM audit WHERE action='rollback' ORDER BY seq DESC LIMIT 1").get()
  assert.deepEqual({ ...audit }, { actor: 'admin', reason: 'Return global default to revision 1 content', outcome: 'success' })
})

test('two drafts use optimistic revisions and the second requires a fresh comparison', async (t) => {
  const store = memoryStore(t)
  const first = createUpdatedDraft(store, syntheticCatalogContent())
  const second = createUpdatedDraft(store, syntheticCatalogContent())
  store.verifyDraftFact(first.id, 2, 'synthetic-current', 'Reviewer A', 'First comparison')
  store.verifyDraftFact(second.id, 2, 'synthetic-current', 'Reviewer A', 'Second comparison')
  assert.throws(() => store.updateDraft(second.id, 1, syntheticCatalogContent(), 'admin'), /revision-conflict/)
  await store.publishDraft(first.id, 3, 'admin', 'Publish first')
  await assert.rejects(store.publishDraft(second.id, 3, 'admin', 'Publish stale second'), /revision-conflict/)
  assert.equal(store.getDraft(second.id).revision, 3)
  assert.equal(store.listPackages('catalog').length, 1)
})

test('conflicting facts remain blocked through draft normalization', (t) => {
  const store = memoryStore(t)
  const content = syntheticCatalogContent()
  content.models[0].verification = 'conflicting'
  content.models[0].facts[0].verification = 'conflicting'
  const draft = createUpdatedDraft(store, content)
  const updated = store.getDraft(draft.id)
  assert.equal(updated.content.models[0].facts[0].verification, 'conflicting')
  assert.equal(updated.content.models[0].verification, 'conflicting')
})

test('incomplete capabilities remain in a fresh draft while eligible content publishes', async (t) => {
  const store = memoryStore(t)
  const content = syntheticCatalogContent()
  content.models.push(syntheticModel({
    id: 'incomplete-panel', model: 'Incomplete Panel', verification: 'engineering-reviewed',
    factIds: ['incomplete-fact'],
    facts: [syntheticFact({
      id: 'incomplete-fact', subjectId: 'incomplete-panel', value: null, unit: null,
      conditions: null, source: null, locator: null, verification: 'engineering-reviewed',
    })],
  }))
  const draft = createUpdatedDraft(store, content)
  const updated = store.getDraft(draft.id)
  assert.equal(updated.content.models[0].facts[0].verification, 'unverified')
  assert.equal(updated.content.models[1].facts[0].verification, 'incomplete')
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared eligible fact')
  const published = await store.publishDraft(draft.id, 3, 'admin', 'Publish eligible capability only')
  assert.deepEqual(published.models.map((model) => model.id), ['synthetic-panel'])
  const remaining = store.listDrafts()
  assert.equal(remaining.length, 1)
  assert.equal(remaining[0].baseRevision, 1)
  assert.equal(remaining[0].content.models[0].id, 'incomplete-panel')
  assert.equal(remaining[0].content.models[0].facts[0].verification, 'incomplete')
})

test('metadata-only publication needs no original attachment', async (t) => {
  const store = memoryStore(t)
  const draft = createUpdatedDraft(store, { sources: [syntheticSource()], models: [], compatibility: [] })
  const published = await store.publishDraft(draft.id, 2, 'admin', 'Publish lawful source metadata')
  assert.equal(published.sources.length, 1)
  assert.equal(published.models.length, 0)
  assert.equal(store.listAttestations('catalog', published.id, 1, 'G3').length, 0)
})

test('publication rejects missing source bytes and accepts an exact ready attachment', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-package-attachment-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  t.after(() => {
    store.close()
    rmSync(root, { recursive: true, force: true })
  })
  const missing = syntheticSource({ attachmentId: crypto.randomUUID() })
  const missingContent = await withSourceDigest({ sources: [missing], models: [syntheticModel()], compatibility: [] })
  const draft = createUpdatedDraft(store, missingContent)
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared source metadata')
  await assert.rejects(store.publishDraft(draft.id, 3, 'admin', 'Reject unavailable original'), /source-unavailable/)
  assert.equal(store.listPackages('catalog').length, 0)

  const attachment = await store.stageAttachment({ sourceId: 'synthetic-doc', bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF') })
  const source = syntheticSource({
    originalSha256: attachment.sha256,
    byteCount: attachment.byteCount,
    attachmentId: attachment.id,
  })
  const content = await withSourceDigest({ sources: [source], models: [syntheticModel()], compatibility: [] })
  store.updateDraft(draft.id, 3, content, 'admin')
  store.verifyDraftFact(draft.id, 4, 'synthetic-current', 'Reviewer A', 'Compared exact original bytes')
  const published = await store.publishDraft(draft.id, 5, 'admin', 'Publish exact original')
  assert.equal(published.sources[0].attachmentId, attachment.id)
})

test('G3 assertions retain two distinct source comparisons bound to the package digest', async (t) => {
  const store = memoryStore(t)
  const panelFact = syntheticFact({ id: 'panel-fact', subjectId: 'synthetic-panel' })
  const applianceFact = syntheticFact({ id: 'appliance-fact', subjectId: 'synthetic-hs', fieldPath: 'nacCurrent', unit: 'mA', value: '500' })
  const content = {
    sources: [syntheticSource()],
    models: [
      syntheticModel({ revision: 3, factIds: [panelFact.id], facts: [panelFact] }),
      syntheticModel({ id: 'synthetic-hs', model: 'Appliance B', deviceClass: 'notification-appliance', revision: 7, factIds: [applianceFact.id], facts: [applianceFact] }),
    ],
    compatibility: [{
      id: 'synthetic-pair', revision: 1, circuitType: 'NAC',
      settings: { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' },
      prohibition: false,
      participants: [
        { role: 'panel', manufacturer: 'Synthetic', model: 'Panel A', modelRevision: 3 },
        { role: 'appliance', manufacturer: 'Synthetic', model: 'Appliance B', modelRevision: 7 },
      ],
      requiredModules: [], endOfLineConditions: [], countLimit: 4,
      currentLimit: { value: '1000', unit: 'mA' },
      factIds: [panelFact.id, applianceFact.id], verification: 'source-checked', conflicts: [],
    }],
  }
  const draft = createUpdatedDraft(store, content)
  store.verifyDraftFact(draft.id, 2, panelFact.id, 'Reviewer A', 'Compared panel row')
  store.verifyDraftFact(draft.id, 3, applianceFact.id, 'Reviewer B', 'Compared appliance row')
  const published = await store.publishDraft(draft.id, 4, 'admin', 'Publish exact synthetic pairing')
  assert.equal(published.compatibility.length, 1)
  const comparisons = store.listAttestations('catalog', published.id, 1, 'G3')
  assert.equal(comparisons.length, 2)
  assert.deepEqual(new Set(comparisons.map((row) => row.reviewer)), new Set(['Reviewer A', 'Reviewer B']))
  assert.ok(comparisons.every((row) => row.digest === published.digest && row.gate === 'G3'))
  const subjectDigests = new Set(comparisons.map((row) => row.subjectDigest))
  assert.ok(subjectDigests.has(await contentDigest(published.models[0].facts[0])))
  assert.ok(subjectDigests.has(await contentDigest(published.models[1].facts[0])))
})

test('rule envelopes retain unresolved code metadata without enabling adopted-code rules', async (t) => {
  const store = memoryStore(t)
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
    digest: undefined,
  }
  delete withoutDigest.digest
  const definition = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  const codeProfile = {
    jurisdiction: 'Indiana', projectDate: '2026-12-14', adoptedEdition: null,
    amendments: [], effectiveDates: [], evidence: [], verification: 'unverified',
  }
  const draft = store.createDraft({ kind: 'rules', packageId: 'studio.electrical', baseRevision: 0, actor: 'admin', reason: 'Synthetic Studio policy' })
  store.updateDraft(draft.id, 1, { definitions: [definition], codeProfile }, 'admin')
  const published = await store.publishDraft(draft.id, 2, 'admin', 'Publish synthetic policy')
  assert.equal(rulePackageSchema.parse(published).codeProfile.adoptedEdition, null)

  const adopted = { ...definition, id: 'synthetic.adopted', kind: 'adopted-code' }
  adopted.digest = await contentDigest({ ...adopted, digest: undefined })
  const unsupportedWithoutDigest = { ...published, revision: 2, definitions: [adopted], digest: undefined }
  delete unsupportedWithoutDigest.digest
  const unsupported = { ...unsupportedWithoutDigest, digest: await contentDigest(unsupportedWithoutDigest) }
  await assert.rejects(store.importPackage(unsupported), /validation-failed/)
  assert.equal(store.listPackages('rules').length, 1)
  assert.ok(store.listDrafts().some((row) => row.kind === 'rules' && row.content.definitions[0].kind === 'adopted-code'))
})

test('imported review labels without local evidence stay in review and never become enabled', async (t) => {
  const store = memoryStore(t)
  const withoutDigest = {
    ...syntheticPackage,
    models: [{ ...syntheticPackage.models[0], verification: 'engineering-reviewed' }],
    digest: undefined,
  }
  delete withoutDigest.digest
  const unsupported = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  await assert.rejects(store.importPackage(unsupported), /validation-failed/)
  assert.throws(() => store.getPackage('catalog', unsupported.id, 1), /not-found/)
  const review = store.listDrafts()
  assert.equal(review.length, 1)
  assert.equal(review[0].content.models[0].verification, 'engineering-reviewed')
})


test('eligible placement definitions publish without electrical rules and unresolved definitions remain', async (t) => {
  const store = memoryStore(t)
  const eligible = await syntheticPlacementDefinition()
  const unverified = await syntheticPlacementDefinition({ id: 'synthetic.unverified-grid', verification: 'unverified' })
  const draft = store.createDraft({
    kind: 'rules', packageId: 'synthetic.placement', baseRevision: 0,
    actor: 'admin', reason: 'Synthetic placement publication',
  })
  store.updateDraft(draft.id, 1, {
    definitions: [], placementDefinitions: [eligible, unverified], codeProfile: syntheticPlacementCodeProfile(),
  }, 'admin')
  const published = await store.publishDraft(draft.id, 2, 'admin', 'Publish eligible placement evidence')
  assert.deepEqual(published.definitions, [])
  assert.deepEqual(published.placementDefinitions, [eligible])
  assert.equal(published.digest, await contentDigest(published))

  const remainder = store.listDrafts()
  assert.equal(remainder.length, 1)
  assert.equal(remainder[0].baseRevision, 1)
  assert.deepEqual(remainder[0].content.definitions, [])
  assert.deepEqual(remainder[0].content.placementDefinitions, [unverified])
  assert.deepEqual(remainder[0].content.codeProfile, syntheticPlacementCodeProfile())

  const copy = store.createDraft({
    kind: 'rules', packageId: published.id, baseRevision: 1,
    actor: 'admin', reason: 'Copy placement content',
  })
  assert.deepEqual(copy.content.placementDefinitions, [eligible])

  const importedStore = memoryStore(t)
  const imported = await importedStore.importPackage(published)
  assert.deepEqual(imported.placementDefinitions, [eligible])
  assert.equal(imported.digest, published.digest)

  const rollback = await store.rollbackPackage({
    kind: 'rules', packageId: published.id, targetRevision: 1,
    actor: 'admin', reason: 'Rollback synthetic placement content',
  })
  assert.equal(rollback.revision, 2)
  assert.equal(rollback.rollbackOf, 1)
  assert.deepEqual(rollback.placementDefinitions, [eligible])
  assert.equal(rollback.placementDefinitions[0].digest, eligible.digest)
  assert.equal(store.listAttestations('rules', published.id, 2).length, 0)
})

test('placement publication rejects wrong package identity and definition digest corruption', async (t) => {
  const store = memoryStore(t)
  const wrongIdentity = await syntheticPlacementDefinition({ packageId: 'other.placement' })
  const wrongDraft = store.createDraft({
    kind: 'rules', packageId: 'synthetic.placement', baseRevision: 0,
    actor: 'admin', reason: 'Reject wrong placement identity',
  })
  store.updateDraft(wrongDraft.id, 1, {
    definitions: [], placementDefinitions: [wrongIdentity], codeProfile: syntheticPlacementCodeProfile(),
  }, 'admin')
  await assert.rejects(store.publishDraft(wrongDraft.id, 2, 'admin', 'Reject wrong identity'), /package identity/)
  assert.equal(store.listPackages('rules').length, 0)

  const corrupted = await syntheticPlacementDefinition()
  corrupted.title = 'Changed without updating self digest'
  const corruptDraft = store.createDraft({
    kind: 'rules', packageId: 'synthetic.placement', baseRevision: 0,
    actor: 'admin', reason: 'Reject placement digest corruption',
  })
  store.updateDraft(corruptDraft.id, 1, {
    definitions: [], placementDefinitions: [corrupted], codeProfile: syntheticPlacementCodeProfile(),
  }, 'admin')
  await assert.rejects(store.publishDraft(corruptDraft.id, 2, 'admin', 'Reject corruption'), (error) => {
    assert.equal(error.code, 'digest-conflict')
    return true
  })
  assert.equal(store.listPackages('rules').length, 0)
})


test('requirement definitions publish additively while unverified definitions and source notes remain', async (t) => {
  const store = memoryStore(t)
  const packageId = 'synthetic.generation.requirements'
  const eligible = (await syntheticRequirementDefinition({ packageId })).definition
  const unverified = (await syntheticRequirementDefinition({
    packageId, id: 'synthetic.unverified-requirement', verification: 'unverified',
  })).definition
  const sourceNoteBuilt = await syntheticRequirementDefinition({
    packageId, id: 'synthetic.reference-note-only',
  })
  const sourceNoteUnsigned = {
    ...sourceNoteBuilt.definition,
    sources: sourceNoteBuilt.definition.sources.map((source) => ({
      ...source, verification: 'unverified', reviewer: null, reviewReference: null,
    })),
  }
  delete sourceNoteUnsigned.digest
  const sourceNote = { ...sourceNoteUnsigned, digest: await contentDigest(sourceNoteUnsigned) }
  const draft = store.createDraft({
    kind: 'rules', packageId, baseRevision: 0,
    actor: 'admin', reason: 'Synthetic requirement publication',
  })
  store.updateDraft(draft.id, 1, {
    definitions: [], requirementDefinitions: [eligible, unverified, sourceNote],
    codeProfile: syntheticPlacementCodeProfile(),
  }, 'admin')
  const published = await store.publishDraft(draft.id, 2, 'admin', 'Publish checked requirement evidence')
  assert.deepEqual(published.requirementDefinitions, [eligible])
  assert.equal(published.digest, await contentDigest(published))
  const remainder = store.listDrafts()
  assert.equal(remainder.length, 1)
  assert.deepEqual(remainder[0].content.requirementDefinitions, [unverified, sourceNote])

  const copy = store.createDraft({
    kind: 'rules', packageId, baseRevision: 1,
    actor: 'admin', reason: 'Copy requirement content',
  })
  assert.deepEqual(copy.content.requirementDefinitions, [eligible])
  const importedStore = memoryStore(t)
  assert.deepEqual((await importedStore.importPackage(published)).requirementDefinitions, [eligible])
  const rollback = await store.rollbackPackage({
    kind: 'rules', packageId, targetRevision: 1,
    actor: 'admin', reason: 'Rollback synthetic requirement content',
  })
  assert.deepEqual(rollback.requirementDefinitions, [eligible])
  assert.equal(rollback.requirementDefinitions[0].digest, eligible.digest)
})

test('requirement publication rejects duplicate identities before enabling content', async (t) => {
  const store = memoryStore(t)
  const packageId = 'synthetic.generation.requirements'
  const eligible = (await syntheticRequirementDefinition({ packageId })).definition
  const draft = store.createDraft({
    kind: 'rules', packageId, baseRevision: 0,
    actor: 'admin', reason: 'Reject duplicate requirement identities',
  })
  store.updateDraft(draft.id, 1, {
    definitions: [], requirementDefinitions: [eligible, eligible],
    codeProfile: syntheticPlacementCodeProfile(),
  }, 'admin')
  await assert.rejects(store.publishDraft(draft.id, 2, 'admin', 'Reject duplicate requirement'), /identities and digests must be unique/)
  assert.equal(store.listPackages('rules').length, 0)
})
