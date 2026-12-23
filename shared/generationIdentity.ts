import { configurationConditions, type Fact } from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { companyTemplateSchema, verifyCompanyTemplate, type CompanyTemplate } from './companyTemplate.ts'
import { projectSchema, type Device, type Project } from './design.ts'
import type { ResolvedPanelEvidence } from './equipmentResolution.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import { deterministicUuid, generationSeedDigest, generationSeedSchema, type GenerationSeed } from './planGeneration.ts'
import {
  generationIdentityAllocationSchema,
  generationIdentityEvidenceSchema,
  type GenerationEquipmentBinding,
  type GenerationIdentityEvidence,
  type PlacementFinding,
  type PlacementProposalV3,
} from './placement.ts'

export type AddressAssignment = {
  deviceId: string
  address: number | null
  basis: 'documented-addressable' | 'documented-non-addressable' | 'unresolved'
  capacityEvidence: string[]
}

export type GenerationIdentityAllocation = {
  evidence: GenerationIdentityEvidence
  labels: Record<string, string>
  addresses: AddressAssignment[]
  findings: PlacementFinding[]
  digest: string
}

const checked = (fact: Fact) => ['source-checked', 'engineering-reviewed'].includes(fact.verification) &&
  fact.value !== null && fact.unresolvedQuestions.length === 0 && fact.source !== null && fact.locator !== null
const same = (left: unknown, right: unknown) => canonicalize(left) === canonicalize(right)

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

function canonicalDevices(devices: Device[]): Device[] {
  return [...devices].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
}

function expectedBindings(placement: GeneratedPlacement): GenerationEquipmentBinding[] {
  const requirement = placement.proposal.generation.requirements[0]
  const group = placement.proposal.generation.equipment[0]
  return placement.deviceIds.map((deviceId) => ({
    requirementId: requirement.requirementId,
    deviceId,
    package: group.package,
    modelId: group.model.id,
    modelRevision: group.model.revision,
    configuration: {
      id: group.configuration.id,
      revision: group.configuration.revision,
      digest: group.configuration.digest,
    },
    resolverDigest: group.digest,
    sourceReferences: requirement.finding.sourceReferences,
  }))
}

async function calculateGenerationIdentities(
  input: GenerationIdentityEvidence,
): Promise<{ labels: Record<string, string>; addresses: AddressAssignment[]; findings: PlacementFinding[] }> {
  const evidence = generationIdentityEvidenceSchema.parse(input)
  const templateFindings = await verifyCompanyTemplate(evidence.template)
  if (templateFindings.length) throw new Error(`Identity template evidence is invalid: ${templateFindings.join(',')}`)
  if (await generationSeedDigest(evidence.seed) !== evidence.generationSeedDigest ||
      evidence.seed.floorId !== evidence.floorId) {
    throw new Error('The retained generation seed does not match its digest or identity floor.')
  }
  const placements = canonicalPlacements(evidence.placements)
  const labels: Record<string, string> = {}
  const addresses: AddressAssignment[] = []
  const findings: PlacementFinding[] = []
  const sequences = new Map<string, number>()
  const existingIds = new Set(evidence.projectDevices.map((device) => device.id))
  const generatedIds = new Set<string>()
  const occupied = new Set<number>()
  const existingAddresses = new Set<number>()
  for (const device of evidence.projectDevices) {
    if (device.load?.address !== undefined) {
      occupied.add(device.load.address)
      existingAddresses.add(device.load.address)
    }
  }
  let collisionFinding = false
  let addressCollisionFinding = false
  const proposalIds = new Set<string>()
  const decisionIds = new Set<string>()
  const requirementIds = new Set<string>()

  for (const placement of placements) {
    const proposal = placement.proposal
    const requirement = proposal.generation.requirements[0]
    const family = proposal.family
    if (!family || placement.deviceIds.length !== proposal.outputs.points.length ||
        placement.deviceIds.length !== placement.bindings.length) {
      throw new Error('Generated placements require a family and one stable device ID and binding per point.')
    }
    if (proposalIds.has(proposal.proposalId) || decisionIds.has(placement.decisionId) ||
        requirementIds.has(requirement.requirementId)) {
      findings.push(finding('generation-identity-duplicate', 'Generated proposal, decision, and requirement identities must be unique.'))
    }
    proposalIds.add(proposal.proposalId)
    decisionIds.add(placement.decisionId)
    requirementIds.add(requirement.requirementId)
    if (proposal.floorId !== evidence.floorId || proposal.generation.generationSeedDigest !== evidence.generationSeedDigest) {
      findings.push(finding('generation-seed-mismatch', 'The placement generation seed or floor differs from identity allocation.'))
    }
    if (proposal.generation.templateDigest !== evidence.template.digest ||
        proposal.generation.templateDigest !== evidence.seed.templateDigest ||
        proposal.generation.scale.digest !== evidence.seed.scaleDigest ||
        proposal.generation.detection.sourceSha256 !== evidence.seed.sourceSha256 ||
        !same(proposal.generation.panel, evidence.panel)) {
      findings.push(finding('generation-identity-evidence-mismatch', 'Identity template, panel, source, and confirmed scale must exactly match the retained generation seed and placement.'))
    }
    if (proposal.proposalId !== deterministicUuid(
      evidence.generationSeedDigest, `placement-proposal:${requirement.requirementId}`,
    ) || placement.decisionId !== deterministicUuid(
      evidence.generationSeedDigest, `placement-decision:${requirement.requirementId}`,
    )) {
      findings.push(finding('generation-identity-nondeterministic', 'Proposal and decision IDs must derive from the retained generation seed.'))
    }
    const deterministicIds = proposal.outputs.points.map((point) => deterministicUuid(
      evidence.generationSeedDigest, `device:${requirement.requirementId}:${point.proposalPointId}`,
    ))
    if (!same(placement.deviceIds, deterministicIds) || !same(placement.bindings, expectedBindings(placement))) {
      findings.push(finding('generation-identity-nondeterministic', 'Device IDs and equipment bindings must derive from retained generation evidence.'))
    }

    const semantic = requirement.definition.requirement.semantic
    const prefix = evidence.template.identityConvention.labelPrefixes[semantic] ??
      evidence.template.identityConvention.labelPrefixes[family] ?? family
    const scopeToken = requirement.definition.requirement.scope === 'system'
      ? evidence.template.identityConvention.areaToken
      : evidence.template.identityConvention.floorToken
    const sequenceKey = `${scopeToken}\0${prefix}`
    const protocol = exactModelFact(placement, 'addressing.protocol')
    const mode = exactModelFact(placement, 'addressing.mode')
    const consumption = exactModelFact(placement, 'addresses')
    const protocolId = protocol?.unit ?? null
    const panelProtocol = protocolId ? exactPanelFact(evidence.panel, 'addressing.protocol', protocolId) : null
    const panelCapacity = protocolId ? exactPanelFact(evidence.panel, 'addressCapacity', protocolId) : null
    const capacity = panelCapacity?.value === null || panelCapacity?.value === undefined
      ? null : Number(panelCapacity.value)
    const validCapacity = capacity !== null && Number.isSafeInteger(capacity) && capacity >= 0 ? capacity : null
    const use = consumption?.value === null || consumption?.value === undefined ? null : Number(consumption.value)
    const validUse = use !== null && Number.isSafeInteger(use) && use > 0 ? use : null

    for (const deviceId of placement.deviceIds) {
      if (existingIds.has(deviceId) || generatedIds.has(deviceId)) collisionFinding = true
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
  return { labels, addresses, findings }
}

async function sealAllocation(evidence: GenerationIdentityEvidence): Promise<GenerationIdentityAllocation> {
  const unsigned = await calculateGenerationIdentities(evidence)
  return { evidence, ...unsigned, digest: await contentDigest({ evidence, ...unsigned }) }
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
  const evidence = generationIdentityEvidenceSchema.parse({
    generationSeedDigest: await generationSeedDigest(seed),
    seed,
    floorId: input.floorId,
    placements: canonicalPlacements(input.placements),
    template,
    panel: input.panel,
    projectDevices: canonicalDevices(project.floors.flatMap((floor) => floor.devices)),
  })
  return sealAllocation(evidence)
}

export async function verifyGenerationIdentityAllocation(input: {
  allocation: GenerationIdentityAllocation
  placements?: GeneratedPlacement[]
  project?: Project
  proposal?: PlacementProposalV3
}): Promise<GenerationIdentityAllocation> {
  const allocation = generationIdentityAllocationSchema.parse(input.allocation)
  const expected = await sealAllocation(allocation.evidence)
  if (!same(allocation, expected)) {
    throw new Error('Generation identity labels, addresses, findings, evidence, or digest differ from independent reconstruction.')
  }
  if (expected.findings.length) {
    throw new Error(`Generation identity allocation has blocking findings: ${expected.findings.map((row) => row.code).join(',')}`)
  }
  if (input.placements && !same(
    canonicalPlacements(allocation.evidence.placements), canonicalPlacements(input.placements),
  )) {
    throw new Error('The identity allocation does not retain the exact complete generated placement set.')
  }
  if (input.project) {
    const project = projectSchema.parse(input.project)
    if (!project.floors.some((floor) => floor.id === allocation.evidence.floorId) || !same(
      canonicalDevices(allocation.evidence.projectDevices),
      canonicalDevices(project.floors.flatMap((floor) => floor.devices)),
    )) {
      throw new Error('The identity allocation does not match the current project floor and existing devices.')
    }
  }
  if (input.proposal) {
    const matches = allocation.evidence.placements.filter((placement) =>
      placement.proposal.proposalId === input.proposal!.proposalId)
    if (matches.length !== 1 || !same(matches[0].proposal, input.proposal)) {
      throw new Error('The current generation proposal is not an exact member of the retained identity evidence.')
    }
  }
  return allocation
}
