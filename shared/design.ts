import { shapes, circuits, isArea } from './geometry.ts'
import { activeScale, hintSchema, insideBox } from './scales.ts'
import { architectureCandidateSchema } from './architecture.ts'
import { planComparisonSchema, revisionChangeSchema } from './revisions.ts'
import { engineeringSchema, type Engineering } from './engineering.ts'
import { surveySchema } from './survey.ts'
import { sha256Schema } from './catalog.ts'
import { z } from 'zod'

const id = z.uuid()
const title = z.string().trim().min(1).max(100)
const point = z.strictObject({ x: z.number().min(0).max(10000), y: z.number().min(0).max(10000) })
export type Point = z.infer<typeof point>
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export const symbols = {
  S: 'Smoke detector',
  H: 'Heat detector',
  F: 'Pull station',
  HS: 'Horn / strobe',
  V: 'Strobe',
  P: 'Control panel',
  M: 'Monitor / relay / control module',
}
const tag = { id, label: title, locked: z.boolean() }
export const geometryConfirmationSchema = z.strictObject({
  polygonDigest: sha256Schema,
  confirmedAt: z.iso.datetime(),
  confirmedBy: z.string().trim().min(1).max(240),
})
// All ratings are optional, manual worksheet inputs. Omitted values remain unknown.
const amount = z.number().nonnegative().max(1e8).optional()
const positive = z.number().positive().max(1e8).optional()
const reference = z.string().max(240).optional()
const loadFields = { standby: amount, alarm: amount, aux: amount, other: amount, source: reference }
const worksheet = z.strictObject({
  ...loadFields,
  hours: positive,
  minutes: positive,
  factor: z.number().min(1).max(1e4).optional(),
  battery: positive,
  charger: positive,
  supplyLimit: positive,
  auxLimit: positive,
})
const device = z.strictObject({
  load: z
    .strictObject({
      ...loadFields,
      nacMa: amount,
      slcMa: amount,
      addresses: z.int().min(0).max(1e8).optional(),
      address: z.int().positive().max(1e8).optional(),
      nac: id.optional(),
      slc: id.optional(),
      pLink: id.optional(),
    })
    .optional(),
  ...tag,
  at: point,
  kind: z.enum(Object.keys(symbols) as (keyof typeof symbols)[]),
  angle: z.number().int().min(0).max(359),
  affected: z.string().max(400).optional(),
})
const route = z.strictObject({
  circuit: z
    .strictObject({
      source: reference,
      wire: reference,
      ampacity: positive,
      limit: positive,
      extra: amount,
      ohms: positive,
      volts: positive,
      minimum: positive,
      radial: z.boolean().optional(),
      addresses: z.int().positive().max(1e8).optional(),
    })
    .optional(),
  ...tag,
  kind: z.enum([...circuits, ...shapes]),
  ceilingFt: positive,
  note: reference,
  points: z.array(point).min(2).max(500),
  affected: z.string().max(400).optional(),
  geometryConfirmation: geometryConfirmationSchema.optional(),
})
const scale = z
  .strictObject({
    a: point,
    b: point,
    feet: z.number().positive().max(100000),
    confirmed: z.boolean().optional(),
    reference: z.string().max(180).optional(),
  })
  .refine((s) => distance(s.a, s.b) >= 1)
const unique = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length
const floorSchema = z
  .strictObject({
    id,
    name: title,
    base: z.enum(['blank', 'office', 'clinic']),
    source: id.optional(),
    page: z.int().min(1).max(100).optional(),
    width: z.number().min(10).max(10000),
    height: z.number().min(10).max(10000),
    scale: scale.nullable(),
    scan: z.boolean().optional(),
    hints: z.array(hintSchema).max(20).optional(),
    candidates: z.array(architectureCandidateSchema).max(500).optional(),
    changes: z.array(revisionChangeSchema).max(500).optional(),
    paperWidth: z.number().positive().max(100000).optional(),
    details: z
      .array(z.strictObject({ a: point, b: point, scale: scale.nullable() }))
      .max(30)
      .optional(),
    devices: z.array(device).max(2000),
    routes: z.array(route).max(500),
  })
  .refine((f) => {
    const inside = ({ x, y }: Point) => x <= f.width && y <= f.height
    return (
      (f.details || []).every(
        (d) =>
          inside(d.a) &&
          inside(d.b) &&
          Math.abs(d.a.x - d.b.x) > 1 &&
          Math.abs(d.a.y - d.b.y) > 1 &&
          (!d.scale || (insideBox(d.scale.a, d) && insideBox(d.scale.b, d))),
      ) &&
      unique([...f.devices, ...f.routes]) &&
      unique(f.candidates || []) &&
      unique(f.changes || []) &&
      f.devices.every((d) => inside(d.at)) &&
      f.routes.every((r) => r.points.every(inside) && (!isArea(r.kind) || r.points.length >= 3)) &&
      (!f.scale || (inside(f.scale.a) && inside(f.scale.b))) &&
      (!f.source || f.base === 'blank')
    )
  })
const source = z
  .strictObject({
    id,
    name: z.string().min(1).max(255),
    type: z.enum(['png', 'jpeg', 'pdf', 'dxf']),
    base64: z.base64().min(4).max(12000000),
  })
  .refine((s) => {
    const header = atob(s.base64.slice(0, 64))
    switch (s.type) {
      case 'png':
        return header.startsWith('\x89PNG\r\n\x1a\n')
      case 'jpeg':
        return header.startsWith('\xff\xd8\xff')
      case 'pdf':
        return header.startsWith('%PDF-')
      case 'dxf':
        return /^\s*0\s+SECTION/i.test(header)
    }
  })
const projectRecord = (engineering: z.ZodType) => z
  .strictObject({
    schema: z.literal(1),
    worksheet: worksheet.optional(),
    id,
    name: title,
    address: z.string().max(250),
    jurisdiction: z.string().max(120),
    occupancy: z.string().max(120),
    work: z.enum(['New construction', 'Existing system']),
    sources: z.array(source).max(40),
    floors: z.array(floorSchema).min(1).max(100),
    comparisons: z.array(planComparisonSchema).max(100).optional(),
    engineering: engineering.optional(),
    survey: surveySchema.optional(),
  })
  .refine(
    (p) =>
      unique(p.sources) &&
      unique(p.floors) &&
      unique(p.comparisons || []) &&
      unique(p.floors.flatMap((f) => [...f.devices, ...f.routes])) &&
      p.floors.every((f) => !f.source || p.sources.some((s) => s.id === f.source)),
  )
  .refine((p) => p.floors.every((floor) => floor.routes.every((route) =>
    route.kind === 'Room' || route.geometryConfirmation === undefined)))
export const projectSchema = projectRecord(z.lazy(() => engineeringSchema))
// Stored rows may contain damaged evidence. Preserve it for diagnosis and export
// while the normal write schema above remains strict.
export const storedProjectSchema = projectRecord(z.unknown())
export type Project = z.infer<typeof projectSchema>
export type StoredProject = z.infer<typeof storedProjectSchema>
export type Floor = z.infer<typeof floorSchema>
export type Source = z.infer<typeof source>
export type Device = z.infer<typeof device>
export type Route = z.infer<typeof route>
export type Draft = { revision: number; project: Project; updated: string }
export type Snapshot = Draft & { interrupted?: Draft }
export type Summary = Pick<Project, 'id' | 'name' | 'work' | 'address'> & {
  revision: number
  updated: string
  count: number
}
export const uid = () => crypto.randomUUID()
export const newFloor = (name: string): Floor => ({
  id: uid(),
  name,
  base: 'blank',
  width: 1100,
  height: 680,
  scale: null,
  devices: [],
  routes: [],
})
export function makeProject(name: string): Project {
  return {
    id: uid(),
    schema: 1,
    name,
    address: '',
    jurisdiction: '',
    occupancy: '',
    work: 'New construction',
    sources: [],
    floors: [newFloor('Floor 1')],
  }
}
export function lengthFeet(floor: Floor, points: Point[]) {
  const s = activeScale(floor, points)
  if (!s || distance(s.a, s.b) < 1) return null
  return (
    (points.slice(1).reduce((sum, p, i) => sum + distance(points[i], p), 0) * s.feet) /
    distance(s.a, s.b)
  )
}
export function findings(p: Project) {
  const missing = 'Insufficient Information'
  const engineering = p.engineering as Engineering | undefined
  const profile = engineering?.codeProfile
  const profileResolved = profile?.verification === 'engineering-reviewed' && profile.jurisdiction !== null &&
    profile.projectDate !== null && profile.adoptedEdition !== null && profile.effectiveDates.length > 0 &&
    profile.evidence.length > 0
  const selections = engineering?.selections ?? []
  const devices = p.floors.flatMap((floor) => floor.devices)
  const uncovered = devices.filter((device) => !selections.some((selection) =>
    selection.content.target.kind === 'device' && selection.content.target.id === device.id &&
    selection.content.appliedFields.length > 0))
  const catalogConflict = selections.some((selection) => selection.content.model.verification === 'conflicting' ||
    selection.content.model.facts.some((fact) => fact.verification === 'conflicting'))
  const issues = [
    ...p.floors
      .filter(
        (f) =>
          !f.scale ||
          f.scale.confirmed === false ||
          f.details?.some((d) => !d.scale || d.scale.confirmed === false),
      )
      .map((f) => ({
        code: 'scale',
        title: f.name + ' needs a scale',
        detail: 'Calibrate two points using a known dimension before measuring.',
        status: missing,
      })),
    ...(!profileResolved ? [{
      code: 'profile',
      title: 'Code profile unverified',
      detail: 'No adopted edition or local amendments have been verified for this site.',
      status: missing,
    }] : []),
    ...((uncovered.length || !devices.length || catalogConflict) ? [{
      code: 'catalog',
      title: catalogConflict ? 'Catalog evidence conflict' : 'Equipment data unavailable',
      detail: catalogConflict
        ? 'Conflicting catalog evidence blocks reliance on the affected selection.'
        : `${uncovered.length || devices.length || 'All'} device symbol(s) remain generic or have uncovered model data. Listings, compatibility and electrical loads require exact evidence.`,
      status: catalogConflict ? 'Requires Professional Review' : missing,
    }] : []),
    {
      code: 'review',
      title: 'Engineering review required',
      detail:
        'Coverage, circuit design and installation conditions require independent verification. This draft cannot be submitted.',
      status: 'Requires Professional Review',
    },
  ]
  return issues
}
