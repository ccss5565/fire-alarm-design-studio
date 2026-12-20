import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import type { WizardEquipmentIntent } from './equipment.ts'
import type { PlacementEquipmentIntent } from './placementEquipment.ts'

export type AcceptanceKind = 'equipment' | 'placementEquipment'

export type AcceptanceStatus =
  | { state: 'absent' }
  | { state: 'pending'; recovery?: 'awaiting-executor' | 'integrity-blocked' }
  | { state: 'rejected'; code: string; message: string }
  | { state: 'retryable'; code: 'acceptance-interrupted' }
  | { state: 'committed'; revision: number; updated: string }

export async function acceptanceIntentDigest(
  intent: WizardEquipmentIntent | PlacementEquipmentIntent,
): Promise<string> {
  return contentDigest(intent)
}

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
