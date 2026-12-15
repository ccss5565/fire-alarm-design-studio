import { z } from 'zod'

const text = (maximum: number) => z.string().trim().min(1).max(maximum)
const httpsUrl = z.string().max(2048).refine((value) => {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}, 'Expected an HTTPS URL').nullable()
const documentLeadSchema = z.strictObject({
  id: text(160),
  url: httpsUrl,
})
const researchFields = {
  missingEvidence: z.array(text(500)).min(1),
  documentLeads: z.array(documentLeadSchema),
  lastChecked: z.iso.date().nullable(),
  reviewer: text(240).nullable(),
}

export const panelTargetSchema = z.strictObject({
  id: text(160),
  manufacturer: text(240),
  families: z.array(text(240)).min(1),
  position: text(500),
  status: z.literal('research-gap'),
  ...researchFields,
})

export const deviceTargetSchema = z.strictObject({
  id: text(160),
  target: text(240),
  categories: z.array(text(300)).min(1),
  position: text(500),
  status: z.literal('research-gap'),
  ...researchFields,
})

export const coverageCandidateSchema = z.strictObject({
  id: text(160),
  manufacturer: text(240),
  family: text(240),
  model: text(240),
  deviceClass: z.enum(['panel', 'notification-appliance']),
  lifecycle: text(80),
  enabled: z.literal(false),
  gate: z.literal(0),
  verification: z.enum(['incomplete', 'unverified', 'conflicting']),
  ...researchFields,
  documentLeads: z.array(documentLeadSchema).min(1),
  lastChecked: z.null(),
  reviewer: z.null(),
})

export const coveragePairingSchema = z.strictObject({
  id: text(160),
  panelCandidateId: text(160),
  applianceCandidateId: text(160),
  researchTarget: z.literal(true),
  compatibilityClaim: z.literal(false),
  gate: z.literal(0),
  ...researchFields,
  documentLeads: z.array(documentLeadSchema).min(1),
  lastChecked: z.null(),
  reviewer: z.null(),
})

export const coverageSchema = z.strictObject({
  version: z.literal(1),
  panelTargets: z.array(panelTargetSchema).length(14),
  deviceTargets: z.array(deviceTargetSchema).length(11),
  candidates: z.array(coverageCandidateSchema).length(5),
  pairings: z.array(coveragePairingSchema).length(1),
})

export type Coverage = z.infer<typeof coverageSchema>
