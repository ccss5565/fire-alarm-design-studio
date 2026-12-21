import { configurationConditions, type Fact } from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { companyTemplateSchema, type CompanyTemplate } from './companyTemplate.ts'
import { projectSchema, type Project } from './design.ts'
import type { ResolvedPanelEvidence } from './equipmentResolution.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import { generationSeedDigest, generationSeedSchema, type GenerationSeed } from './planGeneration.ts'
import type { PlacementFinding } from './placement.ts'

export type AddressAssignment = {
  deviceId: string
  address: number | null
  basis: 'documented-addressable' | 'documented-non-addressable' | 'unresolved'
  capacityEvidence: string[]
}

export type GenerationIdentityAllocation = {
  labels: Record<string, string>
  addresses: AddressAssignment[]
  findings: PlacementFinding[]
  digest: string
}

const checked = (fact: Fact) => ['source-checked', 'engineering-reviewed'].includes(fact.verification) &&
  fact.value !== null && fact.unresolvedQuestions.length === 0 && fact.source !== null && fact.locator !== null

function exactModelFact(
  placement: GeneratedPlacement,
  fieldPath: string,
): Fact | null {
  const group = placement.proposal.generation.equipment[0]
  const conditions = configurationConditions(group.configuration)
  if (!conditions) return null
  const matches = group.model.facts.filter((fact) => fact.fieldPath === fieldPath && checked(fact) &&
    Object.entries(conditions).every(([key, value]) => fact.conditions?.[key] === value))
  return matches.length === 1 ? matches[0] : null
}

function exactPanelFact(panel: ResolvedPanelEvidence, fieldPath: string, protocol: string): Fact | null {
  const matches = panel.model.facts.filter((fact) => fact.fieldPath === fieldPath && checked(fact) &&
    fact.conditions?.protocol === protocol)
  return matches.length === 1 ? matches[0] : null
}

function finding(code: string, message: string, deviceId?: string): PlacementFinding {
  return { code, message, ...(deviceId ? { details: { deviceId } } : {}) }
}

function canonicalPlacements(placements: GeneratedPlacement[]): GeneratedPlacement[] {
  return [...placements].sort((left, right) => {
    const a = left.proposal.generation.requirements[0]
    const b = right.proposal.generation.requirements[0]
    return canonicalize([
      a.detectionId === null ? 1 : 0,
      a.detectionId ?? '',
      a.definition.id,
      a.requirementId,
      left.proposal.proposalId,
    ]).localeCompare(canonicalize([
      b.detectionId === null ? 1 : 0,
      b.detectionId ?? '',
      b.definition.id,
      b.requirementId,
      right.proposal.proposalId,
    ]))
  })
}

export async function allocateGenerationIdentities(input: {
  project: Project
  floorId: string
  placements: GeneratedPlacement[]
  template: CompanyTemplate
  panel: ResolvedPanelEvidence
  seed: GenerationSeed
}): Promise<GenerationIdentityAllocation> {
  const project = projectSchema.parse(input.project)
  const template = companyTemplateSchema.parse(input.template)
  const seed = generationSeedSchema.parse(input.seed)
  if (seed.floorId !== input.floorId || !project.floors.some((floor) => floor.id === input.floorId)) {
    throw new Error('The generation seed floor is not present in the project.')
  }
  const seedDigest = await generationSeedDigest(seed)
  const placements = canonicalPlacements(input.placements)
  const labels: Record<string, string> = {}
  const addresses: AddressAssignment[] = []
  const findings: PlacementFinding[] = []
  const sequences = new Map<string, number>()
  const existingIds = new Set(project.floors.flatMap((floor) => floor.devices.map((device) => device.id)))
  const generatedIds = new Set<string>()
  const occupied = new Set<number>()
  const existingAddresses = new Set<number>()
  for (const device of project.floors.flatMap((floor) => floor.devices)) {
    if (device.load?.address !== undefined) {
      occupied.add(device.load.address)
      existingAddresses.add(device.load.address)
    }
  }
  let collisionFinding = false
  let addressCollisionFinding = false

  for (const placement of placements) {
    const requirement = placement.proposal.generation.requirements[0]
    const family = placement.proposal.family
    if (!family || placement.deviceIds.length !== placement.proposal.outputs.points.length) {
      throw new Error('Generated placements require a family and one stable device ID per point.')
    }
    if (placement.proposal.generation.generationSeedDigest !== seedDigest) {
      findings.push(finding('generation-seed-mismatch', 'The placement generation seed differs from identity allocation.'))
    }
    const semantic = requirement.definition.requirement.semantic
    const prefix = template.identityConvention.labelPrefixes[semantic] ??
      template.identityConvention.labelPrefixes[family] ?? family
    const scopeToken = requirement.definition.requirement.scope === 'system'
      ? template.identityConvention.areaToken
      : template.identityConvention.floorToken
    const sequenceKey = `${scopeToken}\0${prefix}`
    const protocol = exactModelFact(placement, 'addressing.protocol')
    const mode = exactModelFact(placement, 'addressing.mode')
    const consumption = exactModelFact(placement, 'addresses')
    const protocolId = protocol?.unit ?? null
    const panelProtocol = protocolId ? exactPanelFact(input.panel, 'addressing.protocol', protocolId) : null
    const panelCapacity = protocolId ? exactPanelFact(input.panel, 'addressCapacity', protocolId) : null
    const capacity = panelCapacity?.value === null || panelCapacity?.value === undefined
      ? null : Number(panelCapacity.value)
    const validCapacity = capacity !== null && Number.isSafeInteger(capacity) && capacity >= 0 ? capacity : null
    const use = consumption?.value === null || consumption?.value === undefined ? null : Number(consumption.value)
    const validUse = use !== null && Number.isSafeInteger(use) && use > 0 ? use : null

    for (const deviceId of placement.deviceIds) {
      if (existingIds.has(deviceId) || generatedIds.has(deviceId)) {
        collisionFinding = true
      }
      generatedIds.add(deviceId)
      const sequence = (sequences.get(sequenceKey) ?? 0) + 1
      sequences.set(sequenceKey, sequence)
      labels[deviceId] = `${scopeToken}-${prefix}-${String(sequence).padStart(2, '0')}`

      const capacityEvidence = [protocol, mode, consumption, panelProtocol, panelCapacity]
        .filter((fact): fact is Fact => fact !== null)
        .map((fact) => `${fact.id}@${fact.revision}`)
      let assignment: AddressAssignment
      if (mode?.unit === 'non-addressable') {
        assignment = { deviceId, address: null, basis: 'documented-non-addressable', capacityEvidence }
      } else if (mode?.unit !== 'addressable' || !protocolId || !panelProtocol || validCapacity === null || !validUse) {
        assignment = { deviceId, address: null, basis: 'unresolved', capacityEvidence }
        findings.push(finding(
          'generation-address-evidence-unresolved',
          'Documented protocol, addressability, consumption, and panel capacity evidence are incomplete or ambiguous.',
          deviceId,
        ))
      } else {
        let start = 1
        while (start + validUse - 1 <= validCapacity &&
            Array.from({ length: validUse }, (_, offset) => start + offset).some((address) => occupied.has(address))) {
          if (Array.from({ length: validUse }, (_, offset) => start + offset)
            .some((address) => existingAddresses.has(address))) addressCollisionFinding = true
          start++
        }
        if (start + validUse - 1 > validCapacity) {
          assignment = { deviceId, address: null, basis: 'unresolved', capacityEvidence }
          findings.push(finding(
            'generation-address-capacity-exhausted',
            'The selected panel has insufficient remaining documented address capacity.',
            deviceId,
          ))
        } else {
          for (let offset = 0; offset < validUse; offset++) occupied.add(start + offset)
          assignment = { deviceId, address: start, basis: 'documented-addressable', capacityEvidence }
        }
      }
      addresses.push(assignment)
    }
  }
  if (collisionFinding) {
    findings.push(finding('generation-device-id-collision', 'A generated device ID duplicates another generated or existing project device ID.'))
  }
  if (addressCollisionFinding) {
    findings.push(finding('generation-address-collision', 'An existing project device address was skipped; no generated address duplicates it.'))
  }
  findings.sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
  const unsigned = { labels, addresses, findings }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}
