import { makeProject } from '../../shared/design.ts'
import {
  generateSmokeGrid,
  geometryConfirmationDigest,
  modifySmokeGrid,
} from '../../shared/placement.ts'
import { buildPlacementAcceptance } from '../../shared/placementDecisions.ts'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementEvidence,
} from './placement-rules.mjs'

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
