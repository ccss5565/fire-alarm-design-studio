import { randomUUID } from 'node:crypto'
import { canonicalize, contentDigest } from '../../shared/canonical.ts'
import { projectSchema } from '../../shared/design.ts'
import { onePageVectorPdf } from './vectorDocuments.mjs'
import { syntheticCompletedSheetInput } from './plan-generation.mjs'
import { extractVectorPage } from '../../server/vectorPlanSource.ts'
import { syntheticFact } from './catalog.mjs'

// Exact evidence pinned by the synthetic installed packages. This is test setup,
// not a candidate or output override; browser and server tests both use it.
export async function syntheticGenerationCandidateInput(options = {}) {
  const sheet = await syntheticCompletedSheetInput({
    baseRevision: 1, includePreparedLoads: true, families: ['HS', 'P'], includePowerSupply: false,
    includeEolEvidence: false, ...options,
  })
  const drawing = options.drawing
  const bytes = drawing?.bytes ?? onePageVectorPdf({
    widthPt: 1800,
    heightPt: 1200,
    operators: [
      '100 995 m 1700 995 l 1700 300 l 100 300 l h S',
      '100 200 m 1700 200 l S',
      '100 200 m 100 300 l S',
      '1700 200 m 1700 300 l S',
    ].join('\n'),
    text: [
      { x: 140, y: 1000, size: 6, value: 'SYNTHETIC SOURCE ARCHITECTURE' },
      { x: 900, y: 190, size: 8, value: "40'-0\"" },
    ],
  })
  const extraction = await extractVectorPage({
    bytes, sourceId: '44444444-4444-4444-8444-444444444444', filename: 'synthetic-rooms.pdf', page: 1,
  })
  const { detectRooms } = await import('../../shared/roomDetection.ts')
  const { confirmPlanScale, proposePlanScale } = await import('../../shared/planScale.ts')
  const { createRoomReview, reviewRoom } = await import('../../shared/roomInference.ts')
  const detection = await detectRooms(extraction)
  const generatedRoom = detection.rooms.find(room => room.polygon.length === 4 &&
    room.polygon.some(point => point.x === String(drawing?.left ?? 100) && point.y === String(drawing?.top ?? 205)) &&
    room.polygon.some(point => point.x === String(drawing?.right ?? 1700) && point.y === String(drawing?.bottom ?? 900)))
  if (!generatedRoom) throw new Error('Synthetic generation source did not produce its architectural room.')
  let reviewState = await createRoomReview(detection.rooms)
  for (const room of detection.rooms) {
    reviewState = await reviewRoom(reviewState, room.detectionId === generatedRoom.detectionId
      ? { type: 'next', roomType: 'office', displayLabel: drawing?.label ?? 'SYNTHETIC generated office' }
      : { type: 'skip' })
  }
  const scaleProposal = await proposePlanScale({ extraction, titleHints: extraction.text.map(item => item.text) })
  if (!scaleProposal.selectedDimensionId) throw new Error('Synthetic generation source has no confirmed exterior dimension.')
  const scale = await confirmPlanScale({
    proposal: scaleProposal, selectedDimensionId: scaleProposal.selectedDimensionId,
    conflictResolution: null, confirmedBy: 'synthetic-reviewer', confirmedAt: '2026-12-20T12:00:00.000Z',
  })
  if (!('digest' in scale)) throw new Error('Synthetic generation scale could not be confirmed.')
  const base = structuredClone(sheet.baseProject)
  base.sources = [{ id: extraction.source.sourceId, name: extraction.source.filename, type: 'pdf', base64: Buffer.from(bytes).toString('base64') }]
  base.floors[0].source = extraction.source.sourceId
  base.floors[0].page = 1
  base.engineering.companyTemplate = sheet.template
  base.worksheet = {
    source: 'SYNTHETIC complete generation worksheet', hours: 24, minutes: 10, factor: 1.2,
    battery: 20, charger: 25, supplyLimit: 10, auxLimit: 1, standby: 0, alarm: 0, other: 0, aux: 0,
  }
  const sourceRequirements = sheet.placements.map(placement => {
    const requirement = structuredClone(placement.proposal.generation.requirements[0])
    if (requirement.detectionId !== null) requirement.detectionId = generatedRoom.detectionId
    if (drawing && requirement.inputs.generationAnchorX) {
      requirement.inputs.generationAnchorX.value = String(drawing.panel.x)
      requirement.inputs.generationAnchorY.value = String(drawing.panel.y)
    }
    return requirement
  })
  const requirementPackage = {
    kind: 'rules', id: 'synthetic.generation.acceptance.requirements', revision: 1,
    definitions: [], requirementDefinitions: sourceRequirements.map(requirement => {
      const definition = structuredClone(requirement.definition)
      definition.packageId = 'synthetic.generation.acceptance.requirements'
      definition.sources = definition.sources.map(source => ({ ...source, packageId: definition.packageId }))
      delete definition.digest
      return definition
    }),
    codeProfile: base.engineering.codeProfile, createdAt: '2026-12-20T00:00:00.000Z',
    createdBy: 'SYNTHETIC acceptance fixture', reason: 'SYNTHETIC strict generation only', rollbackOf: null,
  }
  for (const definition of requirementPackage.requirementDefinitions) {
    definition.digest = await contentDigest(definition)
  }
  requirementPackage.digest = await contentDigest(requirementPackage)
  base.engineering.rulePackages = [
    { packageId: requirementPackage.id, revision: 1, digest: requirementPackage.digest },
    ...sheet.placementEvidence.map(evidence => ({
      packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest,
    })),
  ]
  const catalogPackages = structuredClone(sheet.catalogPackages)
  const catalog = catalogPackages[0]
  const panelModel = structuredClone(sheet.equipment.panel.model)
  panelModel.capabilityEvidence = sheet.equipment.panel.capabilityEvidence
  panelModel.facts = panelModel.facts.map((fact, index) => ({
    ...fact, subjectId: panelModel.id,
    ...(index === 0 ? { verifier: 'SYNTHETIC independent compatibility reviewer' } : {}),
  }))
  catalog.models = catalog.models.map(model => model.id === panelModel.id ? panelModel : model)
  catalog.compatibility = sheet.equipment.groups.map(group => ({
    id: `synthetic-generation-compatibility-${group.model.id}`, revision: 1,
    circuitType: group.model.facts.some(fact => fact.fieldPath === 'nacCurrent') ? 'NAC' : 'SLC',
    settings: structuredClone(group.configuration.settings), prohibition: false,
    participants: [
      { role: 'panel', manufacturer: panelModel.manufacturer, model: panelModel.model, modelRevision: panelModel.revision },
      { role: 'appliance', manufacturer: group.model.manufacturer, model: group.model.model, modelRevision: group.model.revision },
    ],
    requiredModules: [], endOfLineConditions: [], countLimit: null, currentLimit: null,
    factIds: [panelModel.facts[0].id, group.model.id === panelModel.id ? group.model.facts[1].id : group.model.facts[0].id],
    verification: 'source-checked', conflicts: [],
  }))
  const sourceFacts = []
  for (const requirement of sourceRequirements) {
    const definition = requirementPackage.requirementDefinitions.find(candidate => candidate.id === requirement.definition.id)
    const source = definition.sources[0]
    for (const [fieldPath, input] of Object.entries(requirement.inputs)) {
      if (!input.factId) continue
      sourceFacts.push(syntheticFact({
        id: input.factId, subjectId: 'system', fieldPath,
        value: String(input.value), unit: input.unit, conditions: { scope: 'system' },
        source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
        locator: structuredClone(definition.sourceLocators[0]),
      }))
    }
  }
  delete catalog.digest
  catalog.digest = await contentDigest(catalog)
  base.engineering.catalogPackages = catalogPackages.map(pkg => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }))
  const equipmentSelection = {
    panel: {
      package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
      modelId: panelModel.id, modelRevision: panelModel.revision,
    },
    groups: sheet.equipment.groups.map(group => ({
      id: `synthetic-generation-${group.model.id}`,
      package: { packageId: catalog.id, revision: catalog.revision, digest: catalog.digest },
      modelId: group.model.id, modelRevision: group.model.revision,
      intendedUse: group.model.facts.some(fact => fact.fieldPath === 'nacCurrent') ? 'NAC' : 'SLC',
      settings: structuredClone(group.configuration.settings),
      configuration: { id: group.configuration.id, revision: group.configuration.revision, digest: group.configuration.digest },
      modules: [], endOfLineConditions: [],
      deviceIds: sheet.placements.filter(placement => placement.proposal.generation.equipment[0].model.id === group.model.id)
        .flatMap(placement => placement.deviceIds),
    })),
  }
  const { resolveGenerationEquipment } = await import('../../shared/generationRequirements.ts')
  const resolvedEquipment = await resolveGenerationEquipment({ selection: equipmentSelection, packages: catalogPackages })
  const seed = {
    ...sheet.seed, baseRevision: 1, sourceSha256: extraction.source.sha256,
    extractionDigest: extraction.digest, scaleDigest: scale.digest,
    roomReviewDigest: reviewState.digest,
    equipmentDigest: await contentDigest({
      ...resolvedEquipment,
      groups: [...resolvedEquipment.groups].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right))),
    }),
    templateDigest: sheet.template.digest, symbolRegistryDigest: sheet.symbols.digest,
  }
  const request = {
    floorId: sheet.floorId, source: extraction.source, extraction, scale,
    detection, review: reviewState, construction: 'New construction', use: 'Commercial',
    equipmentSelection, template: sheet.template, symbols: sheet.symbols, sheet: sheet.sheet, seed,
  }
  const review = {
    comparisons: sheet.placementEvidence[0].comparisons.map(row => ({
      ...row, id: `synthetic-requirement-g3-${randomUUID()}`, packageId: requirementPackage.id,
      digest: requirementPackage.digest, subjectDigest: requirementPackage.digest, scope: 'room-device-requirement@1',
    })),
    reviews: sheet.placementEvidence[0].reviews.map(row => ({
      ...row, id: `synthetic-requirement-g4-${randomUUID()}`, packageId: requirementPackage.id,
      digest: requirementPackage.digest, subjectDigest: requirementPackage.digest, scope: 'room-device-requirement@1',
    })),
  }
  const inputsByRoom = Object.fromEntries(detection.rooms.map(room => [room.detectionId, {}]))
  const systemInputs = {}
  for (const requirement of sourceRequirements) {
    const target = requirement.detectionId === null ? systemInputs : inputsByRoom[requirement.detectionId]
    Object.assign(target, Object.fromEntries(Object.entries(requirement.inputs).map(([key, input]) => {
      const value = { ...input }
      if (!key.startsWith('generationAnchor')) delete value.factId
      return [key, value]
    })))
  }
  return {
    input: {
      base: projectSchema.parse(base), baseRevision: 1, acceptanceId: drawing ? '32222222-3333-4333-8444-555555555555' : randomUUID(), request,
      comparison: null, generatedBy: sheet.generatedBy, generatedAt: sheet.generatedAt,
    },
    base, request, bytes, requirementPackage,
    packages: [requirementPackage, ...sheet.placementEvidence.map(evidence => evidence.package), ...catalogPackages],
    evidence: {
      requirementPackage, catalogPackages, placementEvidence: sheet.placementEvidence,
      review, inputsByRoom, systemInputs, sourceFacts, projectFacts: {},
    },
    confirmedDetectionId: generatedRoom.detectionId,
    equipmentSelection,
  }
}
