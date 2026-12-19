import { z } from 'zod'

export const acceptanceIdSchema: z.ZodUUID = z.uuid()

export type NacRouteBinding = {
  floorId: string
  routeId: string
  kind: 'NAC'
  membershipDigest: string
}

export type AcceptanceTarget = {
  kind: 'worksheet' | 'device' | 'route'
  id: string
}

export type SelectionIdentity = {
  target: AcceptanceTarget
  selectionId: string
}
