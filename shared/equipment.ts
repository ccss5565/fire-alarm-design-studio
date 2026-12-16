import { z } from 'zod'
import { packagePinSchema, sha256Schema } from './catalog.ts'
import { contentDigest } from './canonical.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

export const fieldAliases: Record<string, string> = {
  nacCurrent: 'nacMa',
  slcCurrent: 'slcMa',
  standbyCurrent: 'standby',
  alarmCurrent: 'alarm',
  auxiliaryCurrent: 'aux',
  otherCurrent: 'other',
}

export const allowedTargetPaths: Record<'device' | 'worksheet' | 'route', Set<string>> = {
  device: new Set(['standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses']),
  worksheet: new Set(['standby', 'alarm', 'aux', 'other', 'hours', 'minutes', 'factor', 'battery', 'charger', 'supplyLimit', 'auxLimit']),
  route: new Set(['ampacity', 'limit', 'extra', 'ohms', 'volts', 'minimum', 'addresses']),
}

export const equipmentGroupSchema = z.strictObject({
  id: requiredText(160),
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  intendedUse: requiredText(80),
  settings: z.record(z.string(), requiredText(80)),
  modules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  deviceIds: z.array(z.uuid()).min(1).max(1000),
})
export type EquipmentGroup = z.infer<typeof equipmentGroupSchema>

export const equipmentCandidateSchema = z.strictObject({
  baseRevision: z.int().positive(),
  panel: z.strictObject({
    package: packagePinSchema,
    modelId: requiredText(160),
    modelRevision: z.int().positive(),
  }).nullable(),
  groups: z.array(equipmentGroupSchema).max(100),
})
export type EquipmentCandidate = z.infer<typeof equipmentCandidateSchema>

export const equipmentIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: equipmentCandidateSchema,
})
export type EquipmentIntent = z.infer<typeof equipmentIntentSchema>

export async function candidateDigest(candidate: EquipmentCandidate): Promise<string> {
  return contentDigest(equipmentCandidateSchema.parse(candidate))
}
