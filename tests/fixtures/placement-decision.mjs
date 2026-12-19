import { contentDigest } from '../../shared/canonical.ts'
import { catalogPackageSchema, verifyModelConfigurations } from '../../shared/catalog.ts'
import { makeProject } from '../../shared/design.ts'
import { sealSnapshot } from '../../shared/engineering.ts'
import {
  generatePlacement,
  generateSmokeGrid,
  geometryConfirmationDigest,
  modifySmokeGrid,
} from '../../shared/placement.ts'
import { buildPlacementAcceptance } from '../../shared/placementDecisions.ts'
import { routeMembershipDigest } from '../../shared/wizardElectrical.ts'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './placement-rules.mjs'
import {
  realHsInstallationSource,
  realHsModel,
  syntheticHs15,
  syntheticM7Source,
} from './m7-catalog.mjs'

export async function placementProposalFixture(options = {}) {
  const project = makeProject('Synthetic placement decision')
  const points = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }]
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic confirmed Room', locked: false, kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z', confirmedBy: options.confirmedBy ?? 'Synthetic administrator',
    },
  }
  project.floors[0] = {
    ...project.floors[0], width: 10000, height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: options.existingDevices ?? [], routes: [room],
  }
  const evidence = options.evidence ?? await syntheticPlacementEvidence()
  const codeProfile = syntheticPlacementCodeProfile()
  project.engineering = {
    catalogPackages: [],
    rulePackages: [{ packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest }],
    selections: [], calculationRuns: [], codeProfile,
  }
  const generated = await generateSmokeGrid({
    baseRevision: options.baseRevision ?? 7, floor: project.floors[0], room, evidence, codeProfile,
    ceiling: 'flat-smooth-unobstructed', proposalId: 'synthetic-placement-proposal',
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  if (generated.kind !== 'proposal') throw new Error(JSON.stringify(generated.findings))
  let proposal = generated
  if (options.modified) {
    const original = proposal.outputs.points[0]
    proposal = modifySmokeGrid(proposal, [{
      proposalPointId: original.proposalPointId, action: 'move',
      original: { local: original.local, plan: original.plan },
      revised: { local: { u: '15', v: '10' }, plan: { x: '150', y: '100' } },
      actor: 'Synthetic administrator', at: '2026-12-15T04:00:00.000Z',
    }])
  }
  return { project, proposal, evidence, codeProfile, room }
}

export async function acceptedPlacementFixture(options = {}) {
  const fixture = await placementProposalFixture(options)
  const actor = options.actor ?? 'Synthetic administrator'
  const acceptedAt = options.acceptedAt ?? '2026-12-15T05:00:00.000Z'
  const baseRevision = options.baseRevision ?? 7
  const acceptance = await buildPlacementAcceptance(fixture.project, baseRevision, fixture.proposal, actor, acceptedAt)
  return { ...fixture, ...acceptance, actor, acceptedAt }
}


// Task 5 uses only synthetic complete configurations for accepted v2 decisions.
// The Table A model below is an explicitly synthetic algorithm double, not real-equipment enablement.
export async function configurationBoundCatalog(
  model,
  configuration = model.configurations[0],
  sources = [syntheticM7Source],
  options = {},
) {
  const unsigned = {
    kind: 'catalog', id: sources[0].packageId, revision: 1,
    sources, models: [model], compatibility: [],
    createdAt: '2026-12-18T00:00:00.000Z', createdBy: 'SYNTHETIC Task 5 fixture',
    reason: 'SYNTHETIC algorithm-version-2 placement tests only', rollbackOf: null,
  }
  const pkg = { ...unsigned, digest: await contentDigest(unsigned) }
  if (options.validate !== false) {
    catalogPackageSchema.parse(pkg)
    await verifyModelConfigurations(model)
  }
  const packagePin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
  const configurationPin = {
    id: configuration.id, revision: configuration.revision, digest: configuration.digest,
  }
  const resolvedConfiguration = await sealSnapshot({
    package: packagePin,
    modelId: model.id,
    modelRevision: model.revision,
    configuration,
    facts: structuredClone(model.facts),
    sources: structuredClone(sources),
  })
  return {
    pkg, packagePin, configurationPin, resolvedConfiguration,
    catalogModel: { package: packagePin, modelId: model.id, modelRevision: model.revision, model },
  }
}

export async function configurationBoundPlacementFixture(options = {}) {
  const model = options.model ?? syntheticHs15
  const catalog = await configurationBoundCatalog(model, options.configuration, options.sources, {
    validate: options.catalogValidation !== 'skip-invalid-catalog-negative-test',
  })
  const definition = await syntheticPlacementDefinition({ operation: 'wall-strobe-coverage', constraints: {} })
  const rulePackage = await syntheticPlacementPackage({ placementDefinitions: [definition] })
  const evidence = await syntheticPlacementEvidence({ package: rulePackage })
  for (const row of [...evidence.comparisons, ...evidence.reviews]) row.scope = 'wall-strobe-coverage@1'
  const [widthFt, heightFt] = options.roomFeet ?? [20, 20]
  const points = [
    { x: 0, y: 0 }, { x: widthFt * 10, y: 0 },
    { x: widthFt * 10, y: heightFt * 10 }, { x: 0, y: heightFt * 10 },
  ]
  const project = makeProject('SYNTHETIC configuration-bound placement')
  project.id = '12121212-1212-4121-8121-121212121212'
  const room = {
    id: '33333333-3333-4333-8333-333333333333', label: 'SYNTHETIC confirmed Room', locked: false,
    kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-18T02:00:00.000Z', confirmedBy: 'Synthetic administrator',
    },
  }
  project.floors[0] = {
    ...project.floors[0], id: '44444444-4444-4444-8444-444444444444', width: 10000, height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: [], routes: [room],
  }
  const codeProfile = syntheticPlacementCodeProfile()
  project.engineering = {
    catalogPackages: [catalog.packagePin],
    rulePackages: [{ packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest }],
    selections: [], calculationRuns: [], codeProfile,
  }
  const proposal = await generatePlacement({
    baseRevision: 7, floor: project.floors[0], room, evidence, codeProfile,
    ceiling: 'flat-smooth-unobstructed', family: 'HS', catalogModel: catalog.catalogModel,
    algorithmVersion: 2, configuration: catalog.configurationPin,
    resolvedConfiguration: catalog.resolvedConfiguration,
    ...(options.sleepingArea !== undefined ? { sleepingArea: options.sleepingArea } : {}),
    proposalId: 'synthetic-v2-placement-proposal',
    generatedAt: '2026-12-18T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  return { project, proposal, evidence, codeProfile, room, model, ...catalog }
}

export async function hsTableAAlgorithmDouble(candela = '15', options = {}) {
  const model = structuredClone(realHsModel)
  const source = structuredClone(realHsInstallationSource)
  source.verification = 'source-checked'
  source.reviewer = 'SYNTHETIC algorithm reviewer only'
  source.reviewReference = 'SYNTHETIC Table A algorithm double; no real-product approval'
  source.packageId = 'synthetic.m7.table-a'
  const sourceDigest = await contentDigest(source)
  const subjectId = `synthetic-hs-table-a-${candela}`
  const coverage = model.facts.find((fact) => fact.id === `hs-square-side-${candela}`)
  const lens = model.facts.filter((fact) => fact.fieldPath.startsWith('mounting.lens'))
  const facts = [coverage, ...lens].map((fact) => ({
    ...structuredClone(fact), subjectId,
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    verification: 'source-checked', verifier: 'SYNTHETIC algorithm reviewer only',
    verifiedAt: '2026-12-18T00:00:00.000Z', reviewNote: 'SYNTHETIC checked algorithm double only',
  }))
  const selected = {
    waveform: 'regulated DC', candela, tone: '2400 Hz Temporal 3', mode: 'horn-strobe',
    sync: 'SYNTHETIC-ONLY-SYNC', voltage: '24 VDC', volume: 'high', mounting: 'wall',
    'switch.3': 'ON', 'switch.4': 'OFF', 'switch.5': 'ON', 'switch.6': 'ON',
  }
  for (const fact of facts) fact.conditions = { ...selected, ...fact.conditions }
  const roleFact = (id, fieldPath, unit) => ({
    ...structuredClone(facts[0]), id, subjectId, fieldPath, value: '1', unit,
    conditions: { ...selected }, applicability: ['SYNTHETIC algorithm double only'], exceptions: [],
  })
  facts.push(roleFact(`synthetic-mounting-${candela}`, 'mounting', 'synthetic-mounting'))
  facts.push(roleFact(`synthetic-tone-${candela}`, 'tone', 'synthetic-tone'))
  if (options.encompassingSquare) {
    const encompassing = {
      ...structuredClone(facts[0]), id: `synthetic-encompassing-square-${candela}`,
      conditions: { ...facts[0].conditions, roomShape: 'encompassing-square' },
      applicability: ['SYNTHETIC explicit permitted encompassing-square algorithm fixture'],
    }
    facts.splice(facts.findIndex((fact) => fact.fieldPath === 'coverage.squareSideMax'), 1, encompassing)
  }
  if (options.fourLightOnly) {
    for (const fact of facts.filter((candidate) => candidate.fieldPath === 'coverage.squareSideMax')) {
      fact.conditions = { ...fact.conditions, lights: 'four' }
      fact.value = null
      fact.unit = null
      fact.verification = 'incomplete'
      fact.verifier = null
      fact.verifiedAt = null
      fact.reviewNote = null
    }
  }
  const configurationUnsigned = {
    id: `synthetic-hs-table-a-${candela}-complete`, revision: 1,
    label: 'SYNTHETIC Table A algorithm double — not real equipment enablement', completeness: 'complete',
    settings: {
      waveform: selected.waveform, candela, tone: selected.tone, mode: selected.mode,
      sync: selected.sync, voltage: selected.voltage,
    },
    supplementalConditions: {
      volume: 'high', mounting: 'wall', switchPositions: { 3: 'ON', 4: 'OFF', 5: 'ON', 6: 'ON' },
    },
    facts: facts.map((fact) => ({ id: fact.id, revision: fact.revision })),
    evidence: facts.map((fact) => ({
      factId: fact.id, factRevision: fact.revision, source: fact.source,
      locator: fact.locator, verification: fact.verification,
    })),
  }
  if (options.fourLightOnly) {
    // Keep the complete configuration schema valid while the four-light coverage itself remains NA.
    configurationUnsigned.facts = configurationUnsigned.facts.filter((reference) =>
      !facts.find((fact) => fact.id === reference.id && fact.fieldPath === 'coverage.squareSideMax'))
    configurationUnsigned.evidence = configurationUnsigned.evidence.filter((item) =>
      !facts.find((fact) => fact.id === item.factId && fact.fieldPath === 'coverage.squareSideMax'))
  }
  const configuration = { ...configurationUnsigned, digest: await contentDigest(configurationUnsigned) }
  model.id = subjectId
  model.model = `SYNTHETIC HS Table A ${candela} algorithm double`
  model.manufacturer = 'SYNTHETIC ONLY'
  model.facts = facts
  model.factIds = facts.map((fact) => fact.id)
  model.configurations = [configuration]
  model.verification = 'source-checked'
  return { model, configuration, sources: [source] }
}

export const v2Identities = {
  decisionId: '77777777-7777-4777-8777-777777777777',
  deviceIds: [
    '88888888-8888-4888-8888-888888888881',
    '88888888-8888-4888-8888-888888888882',
    '88888888-8888-4888-8888-888888888883',
    '88888888-8888-4888-8888-888888888884',
  ],
  selectionIds: [
    '66666666-6666-4666-8666-666666666661',
    '66666666-6666-4666-8666-666666666662',
    '66666666-6666-4666-8666-666666666663',
    '66666666-6666-4666-8666-666666666664',
  ],
}

export async function prepareV2AcceptanceFixture(options = {}) {
  const fixture = await configurationBoundPlacementFixture(options)
  if (fixture.proposal.kind !== 'proposal') throw new Error(JSON.stringify(fixture.proposal.findings))
  const count = fixture.proposal.outputs.points.length
  const identities = {
    decisionId: v2Identities.decisionId,
    deviceIds: v2Identities.deviceIds.slice(0, count),
  }
  const route = {
    floorId: fixture.project.floors[0].id,
    routeId: '99999999-9999-4999-8999-999999999999', kind: 'NAC',
    membershipDigest: '0'.repeat(64),
  }
  fixture.project.floors[0].routes.push({
    id: route.routeId, label: 'SYNTHETIC NAC', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
  })
  route.membershipDigest = await routeMembershipDigest(fixture.project, route.floorId, route.routeId)
  const selections = identities.deviceIds.map((deviceId, index) => ({
    selectionId: v2Identities.selectionIds[index],
    package: fixture.packagePin,
    model: fixture.model,
    sources: fixture.pkg.sources,
    compatibility: [],
    target: { kind: 'device', id: deviceId },
    appliedFields: [], appliedAt: '2026-12-18T04:00:00.000Z', appliedBy: 'Synthetic administrator',
    configuration: fixture.model.configurations[0],
  }))
  const sealedSelections = []
  for (const selection of selections) sealedSelections.push(await sealSnapshot(selection))
  fixture.project.engineering.selections = sealedSelections
  const equipmentSelections = sealedSelections.map((selection) => ({
    selectionId: selection.content.selectionId,
    digest: selection.digest,
    target: selection.content.target,
  }))
  return { ...fixture, identities, route, equipmentSelections }
}
