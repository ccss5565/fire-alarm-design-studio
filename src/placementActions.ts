import type { Floor, Project } from '../shared/design.ts'
import { geometryConfirmationDigest, rectangleFrame } from '../shared/placement.ts'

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
