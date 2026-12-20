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
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticM7Source,
  syntheticPanel,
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

// Task 7 uses one installed synthetic package for both v2 placement and Equipment.
// The caller's candidate retains the pre-placement NAC membership digest; the builder
// must derive the placed intermediate and recalculate membership before applying Equipment.
export async function combinedPlacementEquipmentFixture(options = {}) {
  let model = options.model ?? syntheticHs15
  let pkg = options.pkg
  if (!pkg) {
    // Keep the importable API fixture limited to the exact complete model under
    // test; the broader catalog deliberately contains incomplete negative models.
    // Publication also requires local byte evidence for reviewed source claims.
    pkg = structuredClone(syntheticCatalogPackage)
    const source = {
      ...structuredClone(syntheticM7Source),
      originalSha256: 'a'.repeat(64), mediaType: 'application/pdf', byteCount: 100,
    }
    const sourceDigest = await contentDigest(source)
    const updateModel = async (input) => {
      const updated = structuredClone(input)
      for (const fact of updated.facts) {
        if (fact.source?.documentId === source.id) fact.source.digest = sourceDigest
      }
      for (const configuration of updated.configurations ?? []) {
        for (const item of configuration.evidence) {
          if (item.source?.documentId === source.id) item.source.digest = sourceDigest
        }
        const { digest: _oldConfigurationDigest, ...unsignedConfiguration } = configuration
        configuration.digest = await contentDigest(unsignedConfiguration)
      }
      return updated
    }
    model = await updateModel(model)
    const panel = await updateModel(syntheticPanel)
    // Compatibility publication requires independent comparison identities.
    for (const fact of panel.facts) fact.verifier = 'Synthetic Reviewer B'
    pkg.sources = [source]
    pkg.models = [panel, model]
    pkg.compatibility = syntheticCatalogPackage.compatibility.filter((assertion) =>
      assertion.participants.some((participant) =>
        participant.role === 'appliance' && participant.manufacturer === model.manufacturer &&
        participant.model === model.model && participant.modelRevision === model.revision))
    const { digest: _oldDigest, ...unsigned } = pkg
    pkg.digest = await contentDigest(unsigned)
  }
  const configuration = options.configuration ?? model.configurations[0]
  const baseRevision = options.baseRevision ?? 7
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
    sources: structuredClone(pkg.sources),
  })
  const definition = await syntheticPlacementDefinition({
    operation: 'wall-strobe-coverage', constraints: {},
  })
  const rulePackage = options.evidence?.package ?? await syntheticPlacementPackage({ placementDefinitions: [definition] })
  const evidence = options.evidence ?? await syntheticPlacementEvidence({ package: rulePackage })
  if (!options.evidence) {
    for (const row of [...evidence.comparisons, ...evidence.reviews]) row.scope = 'wall-strobe-coverage@1'
  }

  const points = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }]
  const project = makeProject('SYNTHETIC combined placement and Equipment')
  project.id = '12121212-1212-4121-8121-121212121212'
  const room = {
    id: '33333333-3333-4333-8333-333333333333', label: 'SYNTHETIC combined confirmed Room', locked: false,
    kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-19T02:00:00.000Z', confirmedBy: options.actor ?? 'Synthetic administrator',
    },
  }
  const route = {
    floorId: '44444444-4444-4444-8444-444444444444',
    routeId: '99999999-9999-4999-8999-999999999999', kind: 'NAC', membershipDigest: '',
  }
  const nac = {
    id: route.routeId, label: 'SYNTHETIC combined NAC', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
    circuit: {
      source: 'SYNTHETIC combined route · Rev 1', wire: 'SYNTHETIC pair',
      ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  }
  const existingDevices = [{
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa101', label: 'SYNTHETIC fractional unrelated detector',
    kind: 'S', at: { x: 0.125, y: 0.25 }, angle: 15, locked: true,
    load: {
      standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 0, addresses: 0,
      source: 'SYNTHETIC unrelated complete load · Rev 1',
    },
  }]
  if (options.unresolvedRouteMember) {
    existingDevices.push({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa102', label: 'SYNTHETIC unresolved existing route member',
      kind: 'HS', at: { x: 175, y: 175 }, angle: 0, locked: false,
      load: { nac: route.routeId, standby: 1, alarm: 2, aux: 0, other: 0, slcMa: 0, addresses: 0 },
    })
  }
  project.floors[0] = {
    ...project.floors[0], id: route.floorId, width: 10000, height: 10000,
    scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true },
    devices: existingDevices, routes: [room, nac],
  }
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'SYNTHETIC combined worksheet · Rev 1',
  }
  const codeProfile = syntheticPlacementCodeProfile()
  project.engineering = {
    catalogPackages: [packagePin],
    rulePackages: [{ packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest }],
    selections: [], calculationRuns: [], codeProfile,
  }
  const proposal = await generatePlacement({
    baseRevision, floor: project.floors[0], room, evidence, codeProfile,
    ceiling: 'flat-smooth-unobstructed', family: 'HS',
    catalogModel: { package: packagePin, modelId: model.id, modelRevision: model.revision, model },
    algorithmVersion: 2, configuration: configurationPin, resolvedConfiguration,
    proposalId: 'synthetic-combined-placement-equipment-proposal',
    generatedAt: '2026-12-19T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  if (proposal.kind !== 'proposal') throw new Error(JSON.stringify(proposal.findings))
  const deviceIds = v2Identities.deviceIds.slice(0, proposal.outputs.points.length)
  route.membershipDigest = await routeMembershipDigest(project, route.floorId, route.routeId)
  const candidate = {
    baseRevision,
    panel: { package: packagePin, modelId: syntheticPanel.id, modelRevision: syntheticPanel.revision },
    route: structuredClone(route),
    groups: [{
      id: 'synthetic-combined-hs-group', package: packagePin,
      modelId: model.id, modelRevision: model.revision, intendedUse: 'NAC',
      settings: { ...configuration.settings }, configuration: configurationPin,
      modules: [], endOfLineConditions: [], deviceIds: [...deviceIds],
    }],
  }
  const selectionIdentities = [
    {
      target: { kind: 'worksheet', id: project.id },
      selectionId: '66666666-6666-4666-8666-666666666660',
    },
    ...deviceIds.map((id, index) => ({
      target: { kind: 'device', id }, selectionId: v2Identities.selectionIds[index],
    })),
  ]
  return {
    project, proposal, candidate, packages: [pkg], pkg, packagePin, model, configuration,
    resolvedConfiguration, evidence, codeProfile, room, route,
    actor: options.actor ?? 'Synthetic administrator',
    acceptanceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7',
    decisionId: v2Identities.decisionId,
    deviceIds,
    selectionIdentities,
    candidateTimestamp: '2026-12-19T04:00:00.000Z',
  }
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
