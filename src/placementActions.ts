import type { Floor, Project } from '../shared/design.ts'
import {
  geometryConfirmationDigest,
  rectangleFrame,
  type PlacementPackageEvidence,
} from '../shared/placement.ts'
import { rulePackageSchema } from '../shared/rules.ts'

export function clearChangedRoomConfirmations(before: Floor, after: Floor): Floor {
  return {
    ...after,
    routes: after.routes.map((route) => {
      const previous = before.routes.find((candidate) => candidate.id === route.id)
      if (route.kind !== 'Room' || !route.geometryConfirmation || route.points === previous?.points) {
        return route
      }
      const unconfirmed = { ...route }
      delete unconfirmed.geometryConfirmation
      return unconfirmed
    }),
  }
}

export async function confirmRoomGeometry(
  project: Project,
  floorId: string,
  roomId: string,
  actor: string,
  at = new Date().toISOString(),
): Promise<Project> {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  const room = floor?.routes.find((candidate) => candidate.id === roomId && candidate.kind === 'Room')
  if (!floor || !room || rectangleFrame(room.points).kind !== 'rectangle') {
    throw new Error('Select a valid rectangular Room before confirming its geometry.')
  }
  const geometryConfirmation = {
    polygonDigest: await geometryConfirmationDigest(room.points),
    confirmedAt: at,
    confirmedBy: actor,
  }
  return {
    ...project,
    floors: project.floors.map((candidate) => candidate.id === floorId ? {
      ...candidate,
      routes: candidate.routes.map((route) => route.id === roomId
        ? { ...route, geometryConfirmation }
        : route),
    } : candidate),
  }
}


async function placementCatalogJson(path: string): Promise<unknown> {
  const response = await fetch(path, { credentials: 'same-origin' })
  if (!response.ok) throw new Error('The exact placement catalog evidence could not be loaded.')
  return response.json()
}

export async function loadPlacementPackages(): Promise<PlacementPackageEvidence[]> {
  const summaries = await placementCatalogJson('/api/v1/catalog/packages?kind=rules') as Array<{
    id: string
    revision: number
  }>
  if (!Array.isArray(summaries)) throw new Error('The placement catalog package list is invalid.')
  const ordered = [...summaries].sort((left, right) =>
    (left.id < right.id ? -1 : left.id > right.id ? 1 : 0) || left.revision - right.revision)
  const evidence: PlacementPackageEvidence[] = []
  for (const summary of ordered) {
    const exactPath = `/api/v1/catalog/packages/rules/${summary.id}/${summary.revision}`
    const rulePackage = rulePackageSchema.parse(await placementCatalogJson(exactPath))
    if (!rulePackage.placementDefinitions?.length) continue
    const value = await placementCatalogJson(exactPath + '/placement-evidence') as PlacementPackageEvidence
    evidence.push(value)
  }
  return evidence
}
