import { z } from 'zod'
import type { Point } from './design.ts'

export const architectureKinds = [
  'Floor',
  'Room',
  'Wall',
  'Door',
  'Corridor',
  'Stair',
  'Boundary',
  'Restricted path',
  'Elevation',
  'Dimension',
  'Ceiling height',
  'Obstruction',
  'Occupancy',
  'Sprinkler status',
] as const
const point = z.strictObject({ x: z.number().min(0).max(10000), y: z.number().min(0).max(10000) })
export const architectureCandidateSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(architectureKinds),
  label: z.string().trim().min(1).max(100),
  text: z.string().max(240),
  confidence: z.number().min(0).max(1),
  provenance: z.string().max(240),
  status: z.enum(['suggested', 'confirmed', 'dismissed']),
  at: point.optional(),
  points: z.array(point).min(2).max(500).optional(),
})
export type ArchitectureCandidate = z.infer<typeof architectureCandidateSchema>
export type EvidenceLine = string | { text: string; at?: Point }

const normalize = (value: string) =>
  value
    .replace(/[″”“]/g, '"')
    .replace(/[′’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240)

export function layerKind(layer: string): ArchitectureCandidate['kind'] | undefined {
  const value = layer.toUpperCase()
  if (/RESTRICTED|EGRESS|PATHWAY/.test(value)) return 'Restricted path'
  if (/BOUNDARY|PROPERTY|LIMIT/.test(value)) return 'Boundary'
  if (/CORRIDOR|HALLWAY/.test(value)) return 'Corridor'
  if (/STAIR/.test(value)) return 'Stair'
  if (/DOOR/.test(value)) return 'Door'
  if (/WALL/.test(value)) return 'Wall'
  if (/ROOM|LOBBY|OFFICE|AREA/.test(value)) return 'Room'
  if (/OBSTRUCT|BEAM|DUCT|SOFFIT|COLUMN|COLS?/.test(value)) return 'Obstruction'
  return undefined
}

export function identifyText(
  lines: EvidenceLine[],
  origin: 'PDF' | 'OCR' | 'DXF' = 'PDF',
  page?: number,
): ArchitectureCandidate[] {
  const out: ArchitectureCandidate[] = []
  for (const line of lines) {
    if (out.length >= 500) break
    const text = normalize(typeof line === 'string' ? line : line.text)
    if (!text) continue
    let kind: ArchitectureCandidate['kind'] | undefined
    if (/\b(?:LEVEL|FLOOR|STOREY|STORY)\s+(?:\d+|[A-Z]\b|GROUND|BASEMENT|ROOF|MEZZANINE)/i.test(text))
      kind = 'Floor'
    else if (/\b(?:CEILING|CLG)\b.*\d|\d+(?:\.\d+)?\s*(?:'|FT|FEET)\s*(?:CEILING|CLG)/i.test(text))
      kind = 'Ceiling height'
    else if (/\bOCCUPANCY\s*[:\-]?\s*[A-Z]/i.test(text)) kind = 'Occupancy'
    else if (/\b(?:NON[- ]?SPRINKLERED|(?:FULLY\s+)?SPRINKLERED|SPRINKLER\s+STATUS)\b/i.test(text))
      kind = 'Sprinkler status'
    else if (/\b(?:ELEVATION|ELEV\.?|EL\.?)\s*[:\-]?\s*[+\-]?\d/i.test(text)) kind = 'Elevation'
    else if (/\b(?:CORRIDOR|HALLWAY)\b/i.test(text)) kind = 'Corridor'
    else if (/\b(?:STAIR|STAIRCASE)\b/i.test(text)) kind = 'Stair'
    else if (/\b(?:DOOR|DR)\s*(?:NO\.?|#)?\s*[A-Z]?\d+/i.test(text)) kind = 'Door'
    else if (/\b(?:OBSTRUCTION|BEAM|DUCT|COLUMN|SOFFIT)\b/i.test(text)) kind = 'Obstruction'
    else if (
      /\b(?:ROOM|OFFICE|LOBBY|CLASSROOM|EXAM|STORAGE|MECHANICAL|ELECTRICAL|CONFERENCE|RESTROOM|TOILET|BREAK\s+ROOM)\b/i.test(
        text,
      )
    )
      kind = 'Room'
    else if (/\bWALL\b/i.test(text)) kind = 'Wall'
    else if (/\d+\s*'\s*-?\s*[\d /]+"/.test(text)) kind = 'Dimension'
    if (!kind) continue
    out.push({
      id: crypto.randomUUID(),
      kind,
      label: text.slice(0, 100),
      text,
      confidence: origin === 'PDF' ? 0.85 : origin === 'OCR' ? 0.45 : 0.8,
      provenance: origin + ' text' + (page ? ' · page ' + page : ''),
      status: 'suggested',
      ...(typeof line !== 'string' && line.at ? { at: line.at } : {}),
    })
  }
  return out
}
