import { z } from 'zod'
import { unsignedDecimalSchema } from './catalog.ts'

const allowanceText = (maximum: number) => z.string().trim().min(1).max(maximum)

export const studioAllowanceSchema = z.strictObject({
  id: z.literal('studio.hs-24wr.15cd.70ma'),
  value: unsignedDecimalSchema,
  unit: z.literal('mA'),
  scope: z.strictObject({
    manufacturer: z.literal('Potter'),
    model: z.literal('HS-24WR'),
    waveform: z.literal('regulated DC'),
    voltage: z.literal('24 VDC'),
    candela: z.literal('15'),
    pattern: z.literal('Temporal 3'),
    volume: z.literal('high'),
    tones: z.tuple([
      z.literal('mechanical'),
      z.literal('2400 Hz'),
    ]),
  }),
  reason: allowanceText(1000),
  provenance: allowanceText(1000),
})
export type StudioAllowance = z.infer<typeof studioAllowanceSchema>

export const hs15StudioAllowance: StudioAllowance = studioAllowanceSchema.parse({
  id: 'studio.hs-24wr.15cd.70ma',
  value: '70',
  unit: 'mA',
  scope: {
    manufacturer: 'Potter',
    model: 'HS-24WR',
    waveform: 'regulated DC',
    voltage: '24 VDC',
    candela: '15',
    pattern: 'Temporal 3',
    volume: 'high',
    tones: ['mechanical', '2400 Hz'],
  },
  reason: 'Separate owner/Studio comparison allowance only; never a manufacturer rating, applied load, compatibility fact, or saved-run source fact.',
  provenance: 'Owner-approved Studio policy recorded in evidence/m3-source-validation.md; M7 specification §4.4 retains the exact scope and separation.',
})

export const studioAllowances: readonly StudioAllowance[] = [hs15StudioAllowance]
