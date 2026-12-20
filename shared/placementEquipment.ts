import { z } from 'zod'
import { acceptanceIdSchema, type SelectionIdentity } from './acceptance.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { sha256Schema, type CatalogPackage } from './catalog.ts'
import { projectSchema, type Project } from './design.ts'
import type { Engineering, SelectionContent, SnapshotEnvelope } from './engineering.ts'
import {
  applyEquipmentCandidate,
  candidateDigest,
  configuredEquipmentCandidateSchema,
  type ConfiguredEquipmentCandidate,
} from './equipment.ts'
import {
  placementProposalV2Schema,
  type PlacementDecisionV2,
  type PlacementProposalV2,
} from './placement.ts'
import {
  buildPlacementIntermediate,
  finalizePlacementAcceptance,
} from './placementDecisions.ts'
import { routeMembershipDigest } from './wizardElectrical.ts'

const routeSchema = z.strictObject({
  floorId: z.uuid(),
  routeId: z.uuid(),
  kind: z.literal('NAC'),
  membershipDigest: sha256Schema,
})
const selectionIdentitySchema = z.strictObject({
  target: z.strictObject({
    kind: z.enum(['worksheet', 'device', 'route']),
    id: z.string().trim().min(1).max(160),
  }),
  selectionId: z.uuid(),
})
const uniqueIds = (ids: string[]) => new Set(ids).size === ids.length

export const placementEquipmentIntentSchema = z.strictObject({
  kind: z.literal('placementEquipment'),
  acceptanceId: acceptanceIdSchema,
  baseRevision: z.int().positive(),
  placement: placementProposalV2Schema,
  placementDigest: sha256Schema,
  equipment: configuredEquipmentCandidateSchema,
  equipmentDigest: sha256Schema,
  resolvedConfigurationDigest: sha256Schema,
  route: routeSchema,
  expectedDeviceIds: z.array(z.uuid()).min(1).max(500).refine(uniqueIds),
  decisionId: z.uuid(),
  selectionIdentities: z.array(selectionIdentitySchema).min(2).max(501)
    .refine((identities) => uniqueIds(identities.map((identity) => identity.selectionId))),
  candidateTimestamp: z.iso.datetime(),
}).superRefine((intent, context) => {
  if (canonicalize(intent.route) !== canonicalize(intent.equipment.route)) {
    context.addIssue({ code: 'custom', message: 'Combined route bindings must match exactly' })
  }
})
export type PlacementEquipmentIntent = z.infer<typeof placementEquipmentIntentSchema>

function same(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}

type GeneratedPlacementEquipmentInput = {
  project: Project
  proposal: PlacementProposalV2
  candidate: ConfiguredEquipmentCandidate
  actor: string
  decisionId: string
  deviceIds: string[]
  selectionIdentities: SelectionIdentity[]
  candidateTimestamp: string
}

export async function prepareGeneratedPlacementEquipment(input: GeneratedPlacementEquipmentInput) {
  const project = projectSchema.parse(input.project)
  const proposal = placementProposalV2Schema.parse(input.proposal)
  const candidate = configuredEquipmentCandidateSchema.parse(input.candidate)
  const decisionId = z.uuid().parse(input.decisionId)
  const deviceIds = z.array(z.uuid()).min(1).max(500).refine(uniqueIds).parse(input.deviceIds)
  const candidateTimestamp = z.iso.datetime().parse(input.candidateTimestamp)
  if (candidate.baseRevision !== proposal.baseRevision) {
    throw new Error('Combined placement and Equipment base revisions must match.')
  }
  if (!same(candidate.groups.flatMap((group) => group.deviceIds), deviceIds)) {
    throw new Error('Combined Equipment targets must exactly match the ordered generated device IDs.')
  }
  const prepared = await buildPlacementIntermediate({
    currentProject: project,
    baseRevision: proposal.baseRevision,
    proposal,
    actor: input.actor,
    acceptedAt: candidateTimestamp,
    identities: { decisionId, deviceIds },
    route: candidate.route,
  })
  const generatedGroups = candidate.groups.filter((group) =>
    group.modelId === proposal.resolvedConfiguration.content.modelId &&
    group.configuration.id === proposal.configuration.id &&
    group.configuration.revision === proposal.configuration.revision &&
    group.configuration.digest === proposal.configuration.digest &&
    same(group.package, proposal.resolvedConfiguration.content.package))
  if (candidate.groups.length !== 1 || generatedGroups.length !== 1) {
    throw new Error('Combined acceptance requires one exact generated Equipment configuration and package.')
  }
  const generatedGroup = generatedGroups[0]
  const generatedLoadSource = `Equipment ${generatedGroup.configuration.id}@${generatedGroup.configuration.revision}; package ${generatedGroup.package.packageId} revision ${generatedGroup.package.revision} digest ${generatedGroup.package.digest}`
  const placedProject = projectSchema.parse({
    ...prepared.currentProject,
    floors: prepared.currentProject.floors.map((floor) => floor.id === proposal.floorId
      ? {
        ...floor,
        devices: [
          ...floor.devices,
          ...prepared.devices.map((entry) => ({
            ...entry.device,
            load: {
              standby: 0, alarm: 0, aux: 0, other: 0, slcMa: 0, addresses: 0,
              ...entry.device.load,
              source: generatedLoadSource,
            },
          })),
        ],
      }
      : floor),
  })
  const applicationCandidate: ConfiguredEquipmentCandidate = {
    ...candidate,
    route: {
      ...candidate.route,
      membershipDigest: await routeMembershipDigest(
        placedProject, candidate.route.floorId, candidate.route.routeId,
      ),
    },
  }
  return { prepared, placedProject, applicationCandidate, candidateTimestamp }
}

export async function previewGeneratedPlacementEquipment(input: GeneratedPlacementEquipmentInput & {
  packages: CatalogPackage[]
}) {
  const prepared = await prepareGeneratedPlacementEquipment(input)
  const applied = await applyEquipmentCandidate({
    project: prepared.placedProject,
    candidate: prepared.applicationCandidate,
    packages: input.packages,
    actor: input.actor,
    identities: {
      selectionIdentities: input.selectionIdentities,
      candidateTimestamp: prepared.candidateTimestamp,
    },
  })
  return { ...prepared, applied }
}

export async function buildPlacementEquipmentAcceptance(input: GeneratedPlacementEquipmentInput & {
  packages: CatalogPackage[]
  acceptanceId: string
}): Promise<{
  project: Project
  decision: SnapshotEnvelope<PlacementDecisionV2>
  selections: SnapshotEnvelope<SelectionContent>[]
  intent: PlacementEquipmentIntent
}> {
  const acceptanceId = acceptanceIdSchema.parse(input.acceptanceId)
  const project = projectSchema.parse(input.project)
  const proposal = placementProposalV2Schema.parse(input.proposal)
  const candidate = configuredEquipmentCandidateSchema.parse(input.candidate)
  const { prepared: placement, placedProject, applicationCandidate, candidateTimestamp } =
    await prepareGeneratedPlacementEquipment(input)
  const decisionId = z.uuid().parse(input.decisionId)
  const deviceIds = z.array(z.uuid()).min(1).max(500).refine(uniqueIds).parse(input.deviceIds)
  // Equipment must see generated devices after their NAC assignment. Its configured
  // path performs exact compatibility, selection, and full-route electrical checks.
  const applied = await applyEquipmentCandidate({
    project: placedProject,
    candidate: applicationCandidate,
    packages: input.packages,
    actor: input.actor,
    identities: {
      selectionIdentities: input.selectionIdentities,
      candidateTimestamp,
    },
  })
  const bindings = placement.devices.map(({ deviceId }) => {
    const matches = applied.selections.filter((selection) =>
      selection.content.target.kind === 'device' && selection.content.target.id === deviceId)
    if (matches.length !== 1) throw new Error('Combined acceptance requires one Equipment selection per generated device.')
    return {
      selectionId: matches[0].content.selectionId,
      digest: matches[0].digest,
      target: matches[0].content.target,
    }
  })
  // Finalization resolves and replays bindings from an engineering base containing
  // the new selections, while placement itself still starts without generated devices.
  const finalized = await finalizePlacementAcceptance({
    ...placement,
    currentProject: {
      ...applied.project,
      floors: placement.currentProject.floors,
    },
  }, bindings)
  if (finalized.decision.content.algorithmVersion !== 2) {
    throw new Error('Combined acceptance requires a version-2 placement decision.')
  }
  const finalEngineering = finalized.project.engineering as Engineering
  const resultProject = projectSchema.parse({
    ...applied.project,
    engineering: {
      ...applied.project.engineering!,
      rulePackages: finalEngineering.rulePackages,
      placementDecisions: finalEngineering.placementDecisions,
    },
  })
  const resultEngineering = resultProject.engineering as Engineering
  const originalEngineering = project.engineering as Engineering | undefined
  if (!same(
    resultEngineering.calculationRuns,
    originalEngineering?.calculationRuns ?? [],
  )) {
    throw new Error('Combined placement and Equipment acceptance cannot change calculation runs.')
  }
  const intent = placementEquipmentIntentSchema.parse({
    kind: 'placementEquipment',
    acceptanceId,
    baseRevision: proposal.baseRevision,
    placement: proposal,
    placementDigest: await contentDigest(proposal),
    equipment: candidate,
    equipmentDigest: await candidateDigest(candidate),
    resolvedConfigurationDigest: proposal.resolvedConfiguration.digest,
    route: candidate.route,
    expectedDeviceIds: deviceIds,
    decisionId,
    selectionIdentities: input.selectionIdentities,
    candidateTimestamp,
  })
  return {
    project: resultProject,
    decision: finalized.decision as SnapshotEnvelope<PlacementDecisionV2>,
    selections: applied.selections,
    intent,
  }
}
