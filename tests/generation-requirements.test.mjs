import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import {
  deterministicUuid,
  generationSeedDigest,
} from '../shared/planGeneration.ts'
import { reviewRoom } from '../shared/roomInference.ts'
import { rulePackageSchema } from '../shared/rules.ts'
import {
  evaluateGenerationRequirements,
  resolveGenerationEquipment,
} from '../shared/generationRequirements.ts'
import {
  realInspectionEquipmentFixture,
  syntheticBedroomRequirementFixture,
  syntheticGenerationEquipmentSelection,
} from './fixtures/plan-generation.mjs'
import { referenceEquipmentManifest } from './fixtures/reference-equipment.mjs'
import { syntheticPlacementPackage } from './fixtures/placement-rules.mjs'
import {
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticHs30,
  syntheticP2rled15,
} from './fixtures/m7-catalog.mjs'

const clone = structuredClone
const pin = (pkg) => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest })
const bedroom = (result) => result.requirements.filter((requirement) => requirement.detectionId === 'room-bedroom')
const codes = (result) => result.requirements.map((requirement) => requirement.finding.code)

async function seal(value) {
  const unsigned = clone(value)
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

async function resealPackage(fixture, mutate) {
  const pkg = clone(fixture.pkg)
  await mutate(pkg)
  const sealed = await seal(pkg)
  const review = {
    comparisons: fixture.review.comparisons.map((row) => ({
      ...row, packageId: sealed.id, revision: sealed.revision, digest: sealed.digest, subjectDigest: sealed.digest,
    })),
    reviews: fixture.review.reviews.map((row) => ({
      ...row, packageId: sealed.id, revision: sealed.revision, digest: sealed.digest, subjectDigest: sealed.digest,
    })),
  }
  return { ...fixture, pkg: sealed, review }
}

async function changeDefinition(fixture, overrides, options = {}) {
  return resealPackage(fixture, async (pkg) => {
    const definition = { ...pkg.requirementDefinitions[options.index ?? 0], ...clone(overrides) }
    pkg.requirementDefinitions[options.index ?? 0] = options.seal === false
      ? definition
      : await seal(definition)
  })
}

test('a confirmed synthetic bedroom yields cited requirements; Skip yields none', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const result = await evaluateGenerationRequirements(fixture)
  const applicable = bedroom(result)
  assert.ok(applicable.some((requirement) => requirement.definition.requirement.family === 'HS'))
  assert.ok(applicable.some((requirement) => requirement.definition.requirement.configurationConstraints.tone === 'low-frequency-520hz'))
  for (const requirement of applicable) {
    assert.equal(requirement.outcome, 'Pass')
    assert.equal(requirement.placementEligible, true)
    assert.ok(requirement.definition.sourceLocators[0].pageLabel)
    assert.ok(requirement.definition.sources[0].revision)
    assert.ok(requirement.finding.sourceReferences.length > 0)
    assert.match(requirement.finding.sourceReferences.join('\n'), /pageLabel=7/)
    assert.deepEqual(requirement.inputs, fixture.inputsByRoom['room-bedroom'])
    assert.equal(requirement.applicabilityBasis, true)
    assert.equal(requirement.digest, await contentDigest({
      requirementId: requirement.requirementId,
      detectionId: requirement.detectionId,
      roomType: requirement.roomType,
      definition: requirement.definition,
      inputs: requirement.inputs,
      applicabilityBasis: requirement.applicabilityBasis,
      outcome: requirement.outcome,
      finding: requirement.finding,
      placementEligible: requirement.placementEligible,
    }))
  }
  const system = result.requirements.find((requirement) => requirement.definition.requirement.scope === 'system')
  assert.equal(system.detectionId, null)
  assert.equal(system.roomType, null)
  assert.equal(system.outcome, 'Pass')
  assert.equal(result.digest, await contentDigest({ requirements: result.requirements, findings: result.findings }))

  const skipped = await evaluateGenerationRequirements({
    ...fixture,
    reviewState: await reviewRoom(fixture.reviewState, { type: 'skip' }),
  })
  assert.equal(skipped.requirements.some((requirement) => requirement.detectionId === 'room-bedroom'), false)
  assert.ok(skipped.findings.some((finding) => finding.code === 'room-review-unresolved'))
  assert.ok(skipped.requirements.some((requirement) => requirement.detectionId === null))
})

test('pending and custom-unresolved rooms emit no room requirement or placement eligibility', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const pendingState = {
    ...fixture.reviewState,
    rooms: fixture.reviewState.rooms.map((room) => ({ ...room, state: 'pending', type: null })),
  }
  const pending = await evaluateGenerationRequirements({ ...fixture, reviewState: pendingState })
  assert.equal(bedroom(pending).length, 0)
  assert.ok(pending.findings.some((finding) => finding.code === 'room-review-unresolved'))

  const customState = await reviewRoom({
    ...fixture.reviewState,
    rooms: fixture.reviewState.rooms.map((room) => ({ ...room, state: 'pending', type: null })),
    cursor: 0,
  }, { type: 'next', roomType: 'other-unresolved', displayLabel: 'Custom unresolved label' })
  const custom = await evaluateGenerationRequirements({ ...fixture, reviewState: customState })
  assert.equal(bedroom(custom).length, 0)
  assert.ok(custom.findings.some((finding) => finding.code === 'room-review-unresolved'))
})

test('all five outcomes remain distinct without inventing a requirement predicate', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  assert.equal(bedroom(await evaluateGenerationRequirements(fixture))[0].outcome, 'Pass')

  const notApplicable = await evaluateGenerationRequirements(await changeDefinition(fixture, {
    applicability: { op: 'never' },
  }))
  assert.equal(bedroom(notApplicable)[0].outcome, 'Not Applicable')
  assert.equal(bedroom(notApplicable)[0].placementEligible, false)

  const unknown = await evaluateGenerationRequirements(await changeDefinition(fixture, {
    applicability: { op: 'eq', path: 'project.unrecordedFact', value: true },
  }))
  assert.equal(bedroom(unknown)[0].applicabilityBasis, 'unknown')
  assert.equal(bedroom(unknown)[0].outcome, 'Requires Professional Review')
  assert.equal(bedroom(unknown)[0].finding.code, 'unresolved-applicability')

  const missing = clone(fixture)
  delete missing.inputsByRoom['room-bedroom'].ceilingHeightFt
  const insufficient = await evaluateGenerationRequirements(missing)
  assert.equal(bedroom(insufficient)[0].outcome, 'Insufficient Information')
  assert.equal(bedroom(insufficient)[0].finding.code, 'missing-input')

  // There is no caller-supplied outcome or hidden satisfied input. Fail is
  // reserved for conclusive disagreement with a checked referenced fact.
  const failed = clone(fixture)
  failed.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  const failure = await evaluateGenerationRequirements(failed)
  assert.equal(bedroom(failure)[0].outcome, 'Fail')
  assert.equal(bedroom(failure)[0].finding.code, 'source-fact-conflict')
  assert.equal(bedroom(failure)[0].placementEligible, false)

  const review = await evaluateGenerationRequirements(await changeDefinition(fixture, {
    professionalReview: 'required',
  }))
  assert.equal(bedroom(review)[0].outcome, 'Requires Professional Review')
  assert.equal(bedroom(review)[0].finding.code, 'professional-review-required')
})

test('ceiling, obstruction, and shared-circuit evidence have no silent defaults', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  for (const path of ['ceilingHeightFt', 'obstructions', 'sharedCircuitResolved']) {
    const input = clone(fixture)
    delete input.inputsByRoom['room-bedroom'][path]
    const result = await evaluateGenerationRequirements(input)
    assert.equal(bedroom(result)[0].outcome, 'Insufficient Information', path)
    assert.ok(bedroom(result)[0].finding.missing.some((message) => message.includes(path)))
    assert.equal(bedroom(result)[0].placementEligible, false)
  }
  const conflicting = clone(fixture)
  conflicting.inputsByRoom['room-bedroom'].obstructions.verification = 'conflicting'
  const conflict = await evaluateGenerationRequirements(conflicting)
  assert.equal(bedroom(conflict)[0].outcome, 'Requires Professional Review')
  assert.equal(bedroom(conflict)[0].finding.code, 'conflicting-source')

  const unchecked = clone(fixture)
  unchecked.inputsByRoom['room-bedroom'].sharedCircuitResolved.verification = 'unverified'
  const uncheckedResult = await evaluateGenerationRequirements(unchecked)
  assert.equal(bedroom(uncheckedResult)[0].finding.code, 'source-review-required')

  const unresolved = await evaluateGenerationRequirements(await changeDefinition(fixture, {
    exceptions: [{ description: 'Synthetic unresolved exception', resolved: false }],
    unresolvedConditions: ['Synthetic unresolved condition'],
  }))
  assert.equal(bedroom(unresolved)[0].finding.code, 'unresolved-exception')
  assert.ok(bedroom(unresolved)[0].finding.reviewReferences.includes('Synthetic unresolved exception'))
  assert.ok(bedroom(unresolved)[0].finding.reviewReferences.includes('Synthetic unresolved condition'))
})

test('exact code profile, jurisdiction, edition, amendments, and effective applicability are enforced', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  for (const [key, value] of [
    ['jurisdiction', 'Different jurisdiction'],
    ['adoptedEdition', 'Different edition'],
    ['amendments', ['Different amendment']],
  ]) {
    const result = await evaluateGenerationRequirements({ ...fixture, codeProfile: { ...fixture.codeProfile, [key]: value } })
    assert.equal(bedroom(result)[0].finding.code, 'code-profile-mismatch', key)
    assert.equal(bedroom(result)[0].placementEligible, false)
  }
  const nullProfile = await evaluateGenerationRequirements({ ...fixture, codeProfile: null })
  assert.equal(bedroom(nullProfile)[0].finding.code, 'code-profile-mismatch')
  const studioSystem = (await evaluateGenerationRequirements({ ...fixture, codeProfile: null }))
    .requirements.find((requirement) => requirement.definition.requirement.scope === 'system')
  assert.equal(studioSystem.outcome, 'Pass', 'non-code system policy does not acquire a code anchor')
})

test('exact G3/G4 operation, package, revision, digest, decision, and scope are mandatory', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  for (const collection of ['comparisons', 'reviews']) {
    for (const patch of [
      { scope: 'rectangular-smoke-grid@1' },
      { decision: 'rejected' },
      { digest: 'ab'.repeat(32) },
      { subjectDigest: 'cd'.repeat(32) },
      { packageId: 'synthetic.other-package' },
      { revision: 2 },
    ]) {
      const review = clone(fixture.review)
      review[collection] = [{ ...review[collection][0], ...patch }]
      const result = await evaluateGenerationRequirements({ ...fixture, review })
      assert.equal(bedroom(result)[0].outcome, 'Requires Professional Review')
      assert.match(bedroom(result)[0].finding.code, new RegExp(collection === 'comparisons' ? 'g3' : 'g4'))
      assert.equal(bedroom(result)[0].placementEligible, false)
    }
  }
})

test('package, definition, and source digest drift cannot be hidden by resealing', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const badPackage = clone(fixture)
  badPackage.pkg.reason = 'Changed without sealing'
  await assert.rejects(evaluateGenerationRequirements(badPackage), /package digest/i)

  const badDefinition = await changeDefinition(fixture, { title: 'Changed title' }, { seal: false })
  await assert.rejects(evaluateGenerationRequirements(badDefinition), /definition digest/i)

  const wrongPackage = await changeDefinition(fixture, { packageId: 'synthetic.other-package' })
  await assert.rejects(evaluateGenerationRequirements(wrongPackage), /belongs to a different package/i)

  const sourceDrift = await resealPackage(fixture, async (pkg) => {
    const definition = clone(pkg.requirementDefinitions[0])
    definition.sources[0].revision = 'DRIFTED-REVISION'
    pkg.requirementDefinitions[0] = await seal(definition)
  })
  const result = await evaluateGenerationRequirements(sourceDrift)
  assert.equal(bedroom(result)[0].outcome, 'Requires Professional Review')
  assert.match(bedroom(result)[0].finding.code, /source/)
  assert.ok(bedroom(result)[0].finding.sourceReferences.some((reference) => reference.includes('synthetic-bedroom-ceiling-height')))
})

test('source fact absence, conflict, unchecked evidence, and unsupported versions remain inspectable', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const absent = await evaluateGenerationRequirements({ ...fixture, sourceFacts: [] })
  assert.equal(bedroom(absent)[0].outcome, 'Requires Professional Review')
  assert.equal(bedroom(absent)[0].finding.code, 'source-fact-unavailable')

  const conflictingFact = clone(fixture.sourceFacts[0])
  conflictingFact.verification = 'conflicting'
  const conflict = await evaluateGenerationRequirements({ ...fixture, sourceFacts: [conflictingFact] })
  assert.equal(bedroom(conflict)[0].outcome, 'Requires Professional Review')

  const uncheckedDefinition = await changeDefinition(fixture, { verification: 'unverified' })
  const unchecked = await evaluateGenerationRequirements(uncheckedDefinition)
  assert.equal(bedroom(unchecked)[0].finding.code, 'source-review-required')

  const unsupported = await changeDefinition(fixture, { operationVersion: 2 })
  const unsupportedResult = await evaluateGenerationRequirements(unsupported)
  assert.equal(bedroom(unsupportedResult)[0].outcome, 'Requires Professional Review')
  assert.equal(bedroom(unsupportedResult)[0].finding.code, 'unsupported-operation-version')
})

test('source facts bind exact input field, room context, and definition locator without same-document substitution', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const legitimate = bedroom(await evaluateGenerationRequirements(fixture))[0]
  assert.equal(legitimate.outcome, 'Pass')
  assert.equal(legitimate.placementEligible, true)

  const originalSource = clone(fixture.sourceFacts[0].source)
  const cases = [
    ['wrong input field', { fieldPath: 'otherCeilingHeightFt' }, 'source-field-mismatch'],
    ['wrong room subject', { subjectId: 'room-other' }, 'source-context-mismatch'],
    ['wrong room condition', {
      conditions: { scope: 'room', detectionId: 'room-other', roomType: 'bedroom' },
    }, 'source-context-mismatch'],
    ['wrong source locator', {
      locator: { ...fixture.sourceFacts[0].locator, row: 'A different room and input' },
    }, 'source-locator-mismatch'],
  ]
  for (const [label, patch, code] of cases) {
    const input = clone(fixture)
    input.sourceFacts[0] = { ...input.sourceFacts[0], ...patch }
    assert.deepEqual(input.sourceFacts[0].source, originalSource, label)
    const requirement = bedroom(await evaluateGenerationRequirements(input))[0]
    assert.equal(requirement.outcome, 'Requires Professional Review', label)
    assert.equal(requirement.finding.code, code, label)
    assert.equal(requirement.placementEligible, false, label)
    assert.ok(requirement.finding.conflicts.some((message) => message.includes('ceilingHeightFt')), label)
  }
})

test('system-scope facts require the exact system subject and context', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const input = await changeDefinition(fixture, {
    inputs: { panelCapacity: { type: 'decimal', unit: 'A', sourceRequired: true } },
  }, { index: 1 })
  const definition = input.pkg.requirementDefinitions[1]
  const source = definition.sources[0]
  const fact = {
    ...clone(fixture.sourceFacts[0]),
    id: 'synthetic-system-panel-capacity', subjectId: 'system', fieldPath: 'panelCapacity',
    value: '10', unit: 'A', conditions: { scope: 'system' },
    source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
    locator: clone(definition.sourceLocators[0]),
  }
  input.systemInputs = {
    panelCapacity: { value: '10', unit: 'A', verification: 'source-checked', factId: fact.id },
  }
  input.sourceFacts = [fact]
  const system = (result) => result.requirements.find((requirement) => requirement.definition.requirement.scope === 'system')
  assert.equal(system(await evaluateGenerationRequirements(input)).outcome, 'Pass')

  const wrongContext = clone(input)
  wrongContext.sourceFacts[0] = {
    ...fact, subjectId: 'room-bedroom',
    conditions: { scope: 'room', detectionId: 'room-bedroom', roomType: 'bedroom' },
  }
  const requirement = system(await evaluateGenerationRequirements(wrongContext))
  assert.equal(requirement.outcome, 'Requires Professional Review')
  assert.equal(requirement.finding.code, 'source-context-mismatch')
  assert.equal(requirement.placementEligible, false)
})

test('source drift with differing values stays unresolved and exact contradictions retain gate precedence', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  for (const [label, patch] of [
    ['revision', { revision: 'DRIFTED-REVISION' }],
    ['digest', { digest: 'ab'.repeat(32) }],
  ]) {
    const input = clone(fixture)
    input.sourceFacts[0].source = { ...input.sourceFacts[0].source, ...patch }
    input.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
    const requirement = bedroom(await evaluateGenerationRequirements(input))[0]
    assert.equal(requirement.outcome, 'Requires Professional Review', label)
    assert.equal(requirement.finding.code, 'source-digest-mismatch', label)
    assert.equal(requirement.placementEligible, false, label)
    assert.ok(requirement.finding.conflicts.some((message) => message.includes('exact retained source')), label)
    assert.ok(requirement.finding.conflicts.some((message) => message.includes('does not match source fact')), label)
  }

  const driftReview = await changeDefinition(fixture, { professionalReview: 'required' })
  driftReview.sourceFacts = clone(fixture.sourceFacts)
  driftReview.sourceFacts[0].source.revision = 'DRIFTED-REVISION'
  driftReview.inputsByRoom = clone(fixture.inputsByRoom)
  driftReview.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  const driftReviewed = bedroom(await evaluateGenerationRequirements(driftReview))[0]
  assert.equal(driftReviewed.outcome, 'Requires Professional Review')
  assert.equal(driftReviewed.finding.code, 'source-digest-mismatch')

  const driftConflict = clone(fixture)
  driftConflict.sourceFacts[0].source.digest = 'ef'.repeat(32)
  driftConflict.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  driftConflict.inputsByRoom['room-bedroom'].obstructions.verification = 'conflicting'
  const driftConflicted = bedroom(await evaluateGenerationRequirements(driftConflict))[0]
  assert.equal(driftConflicted.outcome, 'Requires Professional Review')
  assert.equal(driftConflicted.finding.code, 'source-digest-mismatch')
  assert.ok(driftConflicted.finding.conflicts.includes('obstructions has conflicting evidence.'))

  const missingG4 = clone(fixture)
  missingG4.review.reviews = []
  missingG4.sourceFacts[0].source.digest = 'cd'.repeat(32)
  missingG4.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  assert.equal(bedroom(await evaluateGenerationRequirements(missingG4))[0].finding.code, 'g4-review-required')

  const exactReview = await changeDefinition(fixture, { professionalReview: 'required' })
  exactReview.inputsByRoom = clone(fixture.inputsByRoom)
  exactReview.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  const reviewed = bedroom(await evaluateGenerationRequirements(exactReview))[0]
  assert.equal(reviewed.outcome, 'Requires Professional Review')
  assert.equal(reviewed.finding.code, 'professional-review-required')

  const exactConflict = clone(fixture)
  exactConflict.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  exactConflict.inputsByRoom['room-bedroom'].obstructions.verification = 'conflicting'
  const conflicted = bedroom(await evaluateGenerationRequirements(exactConflict))[0]
  assert.equal(conflicted.outcome, 'Requires Professional Review')
  assert.equal(conflicted.finding.code, 'conflicting-source')

  const exactFailure = clone(fixture)
  exactFailure.inputsByRoom['room-bedroom'].ceilingHeightFt.value = '11'
  const failed = bedroom(await evaluateGenerationRequirements(exactFailure))[0]
  assert.equal(failed.outcome, 'Fail')
  assert.equal(failed.finding.code, 'source-fact-conflict')
})

test('requirement IDs and ordered digests are deterministic and change with exact evidence', async () => {
  const fixture = await syntheticBedroomRequirementFixture()
  const first = await evaluateGenerationRequirements(fixture)
  const second = await evaluateGenerationRequirements(clone(fixture))
  assert.deepEqual(first, second)
  const seedDigest = await generationSeedDigest(fixture.seed)
  const requirement = bedroom(first)[0]
  const expectedId = deterministicUuid('studio.generation-requirement@1', canonicalize({
    seedDigest,
    anchor: 'room-bedroom',
    definition: {
      id: requirement.definition.id,
      revision: requirement.definition.revision,
      digest: requirement.definition.digest,
    },
  }))
  assert.equal(requirement.requirementId, expectedId)

  const reversed = await evaluateGenerationRequirements(await resealPackage(fixture, async (pkg) => {
    pkg.requirementDefinitions.reverse()
  }))
  assert.deepEqual(reversed.requirements.map((item) => item.requirementId), first.requirements.map((item) => item.requirementId))
  assert.equal(reversed.digest, first.digest)

  const changed = await evaluateGenerationRequirements(await changeDefinition(fixture, { revision: 2 }))
  assert.notEqual(bedroom(changed)[0].requirementId, requirement.requirementId)
  assert.notEqual(changed.digest, first.digest)
})

test('old placement packages omit requirement definitions and retain their historical digest', async () => {
  const pkg = await syntheticPlacementPackage()
  const parsed = rulePackageSchema.parse(pkg)
  assert.equal(parsed.requirementDefinitions, undefined)
  // Independently recomputed from the unchanged HEAD fixture and canonical encoder.
  assert.equal(pkg.digest, '0e7f42e68699910029ae23faaedd1cf3dca72441173dd4afbc0e7311127d814f')
  assert.equal(await contentDigest(parsed), pkg.digest)
})

test('real reference manifest covers all twelve models without M7 substitutions or empty complete citations', () => {
  const manifest = referenceEquipmentManifest()
  const expected = ['AFC-1000', 'PSN-1000(E)', 'PAD300-PD', 'PAD300-HD', 'PAD300-6DB',
    'PAD100-PSDA', 'PAD100-RM', 'PAD100-SIM', 'PE-4XHS-FR', 'PE-HSW', 'PE-STW', 'PE-LFHNW']
  assert.deepEqual(manifest.map((entry) => entry.model).sort(), expected.sort())
  assert.equal(manifest.some((entry) => ['IPA-4000', 'HS-24WR', 'P2RLED'].includes(entry.model)), false)
  for (const entry of manifest) {
    if (entry.complete) {
      assert.ok(entry.source?.sha256 && entry.source.revision && entry.locator?.page)
    } else {
      assert.ok(entry.blockers.length > 0, entry.model)
    }
    if (entry.source !== null || entry.locator !== null) {
      assert.match(entry.source?.sha256 ?? '', /^[0-9a-f]{64}$/, entry.model)
      assert.ok(entry.source?.documentNumber && entry.source.revision, entry.model)
      assert.match(entry.source?.url ?? '', /^https:\/\/www\.pottersignal\.com\//, entry.model)
      assert.ok(entry.locator?.page && entry.locator.position, entry.model)
    }
  }
})

test('generation equipment resolves exact synthetic packages, all six settings, and independent panel/group findings', async () => {
  const selection = syntheticGenerationEquipmentSelection()
  const result = await resolveGenerationEquipment({ selection, packages: [syntheticCatalogPackage] })
  assert.deepEqual(result.panel.package, pin(syntheticCatalogPackage))
  assert.equal(result.panel.model.id, 'syn-panel')
  assert.equal(result.panel.findings.length, 0)
  assert.equal(result.groups.length, 1)
  assert.equal(result.groups[0].model.id, syntheticHs15.id)
  assert.equal(result.groups[0].compatibility.state, 'compatible')
  assert.deepEqual(Object.keys(result.groups[0].configuration.settings).sort(),
    ['candela', 'mode', 'sync', 'tone', 'voltage', 'waveform'])
  assert.equal(result.groups[0].mappings.find((mapping) => mapping.path === 'nacMa').fact.value, '61')
  assert.equal(result.groups[0].derivedCurrent, null)
  assert.equal(result.groups[0].allowance, null)
  assert.equal(result.findings.length, 0)
  assert.equal(result.digest, await contentDigest({ panel: result.panel, groups: result.groups, findings: result.findings }))
  assert.equal('appliedFields' in result, false)
})

test('15 to 30 switching never retains current, configuration, mappings, compatibility, or digest', async () => {
  const first = await resolveGenerationEquipment({
    selection: syntheticGenerationEquipmentSelection(syntheticHs15), packages: [syntheticCatalogPackage],
  })
  const prohibited = await resolveGenerationEquipment({
    selection: syntheticGenerationEquipmentSelection(syntheticHs30), packages: [syntheticCatalogPackage],
  })
  assert.equal(prohibited.groups[0].configuration.settings.candela, '30')
  assert.equal(prohibited.groups[0].mappings.find((mapping) => mapping.path === 'nacMa').fact.value, '82')
  assert.equal(prohibited.groups[0].compatibility.state, 'prohibited')
  assert.notEqual(prohibited.groups[0].digest, first.groups[0].digest)
  assert.notEqual(prohibited.digest, first.digest)
  assert.ok(prohibited.findings.some((finding) => finding.code === 'generation-equipment-not-compatible'))

  const back = await resolveGenerationEquipment({
    selection: syntheticGenerationEquipmentSelection(syntheticHs15), packages: [syntheticCatalogPackage],
  })
  assert.deepEqual(back, first)
})

test('unknown pairings and strict setting mismatches block without discarding evidence', async () => {
  const unknown = await resolveGenerationEquipment({
    selection: syntheticGenerationEquipmentSelection(syntheticP2rled15), packages: [syntheticCatalogPackage],
  })
  assert.equal(unknown.groups[0].compatibility.state, 'unknown')
  assert.ok(unknown.groups[0].findings.some((finding) => finding.code === 'exact-model-evidence-missing'))
  assert.ok(unknown.findings.some((finding) => finding.blocking))

  const selection = syntheticGenerationEquipmentSelection(syntheticHs15)
  selection.groups[0].settings.tone = 'stale-setting'
  const mismatch = await resolveGenerationEquipment({ selection, packages: [syntheticCatalogPackage] })
  assert.ok(mismatch.groups[0].findings.some((finding) => finding.code === 'configuration-settings-mismatch'))
  assert.equal(mismatch.groups[0].compatibility.state, 'unknown')
})

test('exact package, model, revision, configuration, and digest identities reject drift', async () => {
  const selection = syntheticGenerationEquipmentSelection()
  const wrongPin = clone(selection)
  wrongPin.panel.package.digest = 'ab'.repeat(32)
  await assert.rejects(resolveGenerationEquipment({ selection: wrongPin, packages: [syntheticCatalogPackage] }), /package/i)

  const wrongModel = clone(selection)
  wrongModel.groups[0].modelRevision = 999
  await assert.rejects(resolveGenerationEquipment({ selection: wrongModel, packages: [syntheticCatalogPackage] }), /model revision/i)

  const wrongConfiguration = clone(selection)
  wrongConfiguration.groups[0].configuration.digest = 'cd'.repeat(32)
  await assert.rejects(resolveGenerationEquipment({ selection: wrongConfiguration, packages: [syntheticCatalogPackage] }), /configuration digest/i)

  const changedPackage = clone(syntheticCatalogPackage)
  changedPackage.reason = 'Unsealed package drift'
  await assert.rejects(resolveGenerationEquipment({ selection, packages: [changedPackage] }), /package digest/i)
})

test('real incomplete records remain inspectable and blocked; synthetic success enables no real model', async () => {
  const real = await realInspectionEquipmentFixture()
  const result = await resolveGenerationEquipment(real)
  assert.equal(result.panel.model.model, 'IPA-4000')
  assert.ok(result.panel.findings.some((finding) => finding.blocking))
  assert.equal(result.groups.length, 1)
  assert.equal(result.groups[0].model.model, 'HS-24WR')
  assert.ok(result.groups[0].findings.some((finding) => finding.blocking))
  assert.equal(result.groups[0].compatibility.state, 'unknown')
  assert.ok(result.findings.every((finding) => finding.blocking))

  const synthetic = await resolveGenerationEquipment({
    selection: syntheticGenerationEquipmentSelection(), packages: [syntheticCatalogPackage],
  })
  assert.equal(synthetic.findings.length, 0)
  assert.ok(synthetic.groups[0].model.model.startsWith('SYNTHETIC'))
  assert.equal(referenceEquipmentManifest().some((entry) => entry.complete && entry.model === synthetic.groups[0].model.model), false)
})
