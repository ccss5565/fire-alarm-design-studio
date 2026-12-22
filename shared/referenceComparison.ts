import Decimal from 'decimal.js'
import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import {
  decimalTextSchema,
  normalizeDecimalText,
  sourcePointSchema,
  stableStructuralStringify,
  type PlanPoint,
} from './planGeneration.ts'

export type ReferenceDeviceObservation = {
  observationId: string
  semantic: string
  manufacturer: string | null
  model: string | null
  mounting: string | null
  settings: Record<string, string>
  planAt: PlanPoint
  rotationDegrees: string
  idLabel: string | null
  address: string | null
  circuitId: string | null
  symbolId: string | null
  sourceRegion: string
}
export type ReferenceRouteObservation = {
  observationId: string
  circuitId: string
  kind: 'NAC' | 'SLC' | 'P-Link' | 'other'
  sourceDeviceObservationIds: string[]
  vertices: PlanPoint[]
  eolObservationId: string | null
  continuationLabels: string[]
  sourceRegion: string
}
export type ReferenceLandmark = {
  id: string
  sourcePlanAt: PlanPoint
  referenceAt: PlanPoint
  sourceRegion: string
}
export type ReferenceTextObservation = { id: string; value: string; region: string }
export type ReferenceTargetIndex = {
  algorithm: 'independent-reference-index@1'
  sourceSha256: string
  page: number
  sheet: {
    widthPt: string
    heightPt: string
    identifier: string
    title: string
    keyplan: string | null
    graphicScale: string | null
  }
  landmarks: ReferenceLandmark[]
  devices: ReferenceDeviceObservation[]
  routes: ReferenceRouteObservation[]
  text: ReferenceTextObservation[]
  digest: string
}
export type ReferenceObservationSet = Omit<ReferenceTargetIndex, 'algorithm' | 'digest'>
export type ReferenceDifference = {
  id: string
  category: 'devices' | 'settings' | 'identity-circuits' | 'positions-routes' | 'symbols-labels' | 'title-branding' | 'evidence-source'
  classification: 'intentional-template' | 'source-background' | 'unresolved-evidence' | 'reference-not-reproducible' | 'implementation-mismatch'
  observationId: string | null
  generatedId: string | null
  field: string
  reference: string | null
  generated: string | null
  explanation: string
}

type Category = ReferenceDifference['category']
type Classification = ReferenceDifference['classification']
type DifferenceInput = {
  category: Category
  observationId: string | null
  generatedId: string | null
  field: string
  reference: unknown
  generated: unknown
  explanation?: string
  classification?: Classification
  intentional?: boolean
}

const requiredText = z.string().min(1).refine(
  (value) => value.trim() === value,
  'Expected text without surrounding whitespace.',
)
const nullableText = requiredText.nullable()
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const sheetSchema = z.strictObject({
  widthPt: decimalTextSchema,
  heightPt: decimalTextSchema,
  identifier: requiredText,
  title: requiredText,
  keyplan: nullableText,
  graphicScale: nullableText,
})
const deviceSchema: z.ZodType<ReferenceDeviceObservation> = z.strictObject({
  observationId: requiredText,
  semantic: requiredText,
  manufacturer: nullableText,
  model: nullableText,
  mounting: nullableText,
  settings: z.record(z.string(), z.string()),
  planAt: sourcePointSchema,
  rotationDegrees: decimalTextSchema,
  idLabel: nullableText,
  address: nullableText,
  circuitId: nullableText,
  symbolId: nullableText,
  sourceRegion: requiredText,
})
const routeSchema: z.ZodType<ReferenceRouteObservation> = z.strictObject({
  observationId: requiredText,
  circuitId: requiredText,
  kind: z.enum(['NAC', 'SLC', 'P-Link', 'other']),
  sourceDeviceObservationIds: z.array(requiredText),
  vertices: z.array(sourcePointSchema),
  eolObservationId: nullableText,
  continuationLabels: z.array(z.string()),
  sourceRegion: requiredText,
})
const landmarkSchema: z.ZodType<ReferenceLandmark> = z.strictObject({
  id: requiredText,
  sourcePlanAt: sourcePointSchema,
  referenceAt: sourcePointSchema,
  sourceRegion: requiredText,
})
const textSchema: z.ZodType<ReferenceTextObservation> = z.strictObject({
  id: requiredText,
  value: z.string(),
  region: requiredText,
})
const observationFields = {
  sourceSha256: sha256,
  page: z.int().min(1),
  sheet: sheetSchema,
  landmarks: z.array(landmarkSchema),
  devices: z.array(deviceSchema),
  routes: z.array(routeSchema),
  text: z.array(textSchema),
}
export const referenceTargetIndexSchema: z.ZodType<ReferenceTargetIndex> = z.strictObject({
  algorithm: z.literal('independent-reference-index@1'),
  ...observationFields,
  digest: sha256,
})
const generatedSchema: z.ZodType<ReferenceObservationSet> = z.strictObject(observationFields)
const intentionalFieldsSchema = z.array(z.string())

// Decimal supplies strict decimal parsing/normalization and exact modulo for rotations.
// Affine coefficients use rationals converted from those Decimal strings so division,
// comparison and tiny nonzero deviations never depend on binary floating point or rounding.
const ExactDecimal = Decimal.clone({ precision: 80, toExpNeg: -1000, toExpPos: 1000 })
type Rational = { n: bigint; d: bigint }
type AffineTransform = {
  a: Rational
  b: Rational
  c: Rational
  d: Rational
  e: Rational
  f: Rational
}
type Alignment =
  | { aligned: true; transform: AffineTransform; record: Record<string, unknown> }
  | { aligned: false; record: Record<string, unknown> }

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left
  let b = right < 0n ? -right : right
  while (b !== 0n) [a, b] = [b, a % b]
  return a || 1n
}

function rational(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n) throw Error('Exact rational denominator cannot be zero.')
  const sign = denominator < 0n ? -1n : 1n
  const divisor = gcd(numerator, denominator)
  return { n: sign * numerator / divisor, d: sign * denominator / divisor }
}

function decimalRational(value: string): Rational {
  const normalized = normalizeDecimalText(value)
  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [whole, fraction = ''] = unsigned.split('.')
  const digits = whole + fraction
  const numerator = BigInt(digits) * (negative ? -1n : 1n)
  return rational(numerator, 10n ** BigInt(fraction.length))
}

function add(left: Rational, right: Rational): Rational {
  return rational(left.n * right.d + right.n * left.d, left.d * right.d)
}
function subtract(left: Rational, right: Rational): Rational {
  return add(left, { n: -right.n, d: right.d })
}
function multiply(left: Rational, right: Rational): Rational {
  return rational(left.n * right.n, left.d * right.d)
}
function divide(left: Rational, right: Rational): Rational {
  if (right.n === 0n) throw Error('Exact rational division by zero.')
  return rational(left.n * right.d, left.d * right.n)
}
function isZero(value: Rational): boolean {
  return value.n === 0n
}
function rationalText(value: Rational): string {
  return value.d === 1n ? value.n.toString() : `${value.n.toString()}/${value.d.toString()}`
}
function rationalPoint(point: PlanPoint): { x: Rational; y: Rational } {
  return { x: decimalRational(point.x), y: decimalRational(point.y) }
}
function equalPoints(left: { x: Rational; y: Rational }, right: { x: Rational; y: Rational }): boolean {
  return isZero(subtract(left.x, right.x)) && isZero(subtract(left.y, right.y))
}
function applyAffine(transform: AffineTransform, point: PlanPoint): { x: Rational; y: Rational } {
  const source = rationalPoint(point)
  return {
    x: add(add(multiply(transform.a, source.x), multiply(transform.b, source.y)), transform.c),
    y: add(add(multiply(transform.d, source.x), multiply(transform.e, source.y)), transform.f),
  }
}
function transformRecord(transform: AffineTransform): Record<string, string> {
  return Object.fromEntries(Object.entries(transform).map(([key, value]) => [key, rationalText(value)]))
}

function orientation(a: PlanPoint, b: PlanPoint, c: PlanPoint): Rational {
  const pa = rationalPoint(a)
  const pb = rationalPoint(b)
  const pc = rationalPoint(c)
  return subtract(
    multiply(subtract(pb.x, pa.x), subtract(pc.y, pa.y)),
    multiply(subtract(pb.y, pa.y), subtract(pc.x, pa.x)),
  )
}

function fitAffine(
  generated: [PlanPoint, PlanPoint, PlanPoint],
  target: [PlanPoint, PlanPoint, PlanPoint],
): AffineTransform {
  const [p0, p1, p2] = generated.map(rationalPoint)
  const [q0, q1, q2] = target.map(rationalPoint)
  const dx1 = subtract(p1.x, p0.x)
  const dx2 = subtract(p2.x, p0.x)
  const dy1 = subtract(p1.y, p0.y)
  const dy2 = subtract(p2.y, p0.y)
  const denominator = subtract(multiply(dx1, dy2), multiply(dy1, dx2))
  if (isZero(denominator)) throw Error('Affine source landmarks are collinear.')
  const ux1 = subtract(q1.x, q0.x)
  const ux2 = subtract(q2.x, q0.x)
  const uy1 = subtract(q1.y, q0.y)
  const uy2 = subtract(q2.y, q0.y)
  const a = divide(subtract(multiply(ux1, dy2), multiply(ux2, dy1)), denominator)
  const b = divide(subtract(multiply(ux2, dx1), multiply(ux1, dx2)), denominator)
  const d = divide(subtract(multiply(uy1, dy2), multiply(uy2, dy1)), denominator)
  const e = divide(subtract(multiply(uy2, dx1), multiply(uy1, dx2)), denominator)
  const c = subtract(q0.x, add(multiply(a, p0.x), multiply(b, p0.y)))
  const f = subtract(q0.y, add(multiply(d, p0.x), multiply(e, p0.y)))
  return { a, b, c, d, e, f }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}
function sortedById<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => compareText(left.id, right.id))
}
function sortedByObservationId<T extends { observationId: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => compareText(left.observationId, right.observationId))
}
function requireUnique(values: string[], label: string): void {
  if (new Set(values).size !== values.length) throw Error(`Reference comparison requires unique ${label}.`)
}
function observationContent(set: ReferenceObservationSet): Record<string, unknown> {
  return {
    sourceSha256: set.sourceSha256,
    page: set.page,
    sheet: { ...set.sheet },
    landmarks: sortedById(set.landmarks),
    devices: sortedByObservationId(set.devices),
    routes: sortedByObservationId(set.routes).map((route) => ({
      ...route,
      sourceDeviceObservationIds: [...route.sourceDeviceObservationIds].sort(compareText),
    })),
    text: sortedById(set.text),
  }
}

function alignLandmarks(target: ReferenceObservationSet, generated: ReferenceObservationSet): Alignment {
  const targetById = new Map(target.landmarks.map((landmark) => [landmark.id, landmark]))
  const generatedById = new Map(generated.landmarks.map((landmark) => [landmark.id, landmark]))
  const targetIds = [...targetById.keys()].sort(compareText)
  const generatedIds = [...generatedById.keys()].sort(compareText)
  const sharedIds = targetIds.filter((id) => generatedById.has(id))
  const missing = targetIds.filter((id) => !generatedById.has(id))
  const extra = generatedIds.filter((id) => !targetById.has(id))
  const reasons: string[] = []
  if (missing.length) reasons.push(`Missing stable landmark IDs: ${missing.join(', ')}.`)
  if (extra.length) reasons.push(`Extra stable landmark IDs: ${extra.join(', ')}.`)
  if (sharedIds.length < 3) reasons.push('At least three matched stable landmark IDs are required.')
  for (const id of sharedIds) {
    const sourceTarget = rationalPoint(targetById.get(id)!.sourcePlanAt)
    const sourceGenerated = rationalPoint(generatedById.get(id)!.sourcePlanAt)
    if (!equalPoints(sourceTarget, sourceGenerated)) {
      reasons.push(`Source-plan landmark coordinates differ for stable ID ${id}.`)
    }
  }

  let transform: AffineTransform | null = null
  if (!reasons.length) {
    for (let first = 0; first < sharedIds.length && !transform; first += 1) {
      for (let second = first + 1; second < sharedIds.length && !transform; second += 1) {
        for (let third = second + 1; third < sharedIds.length && !transform; third += 1) {
          const ids = [sharedIds[first], sharedIds[second], sharedIds[third]]
          const generatedPoints = ids.map((id) => generatedById.get(id)!.referenceAt)
          const targetPoints = ids.map((id) => targetById.get(id)!.referenceAt)
          if (isZero(orientation(generatedPoints[0], generatedPoints[1], generatedPoints[2]))) continue
          if (isZero(orientation(targetPoints[0], targetPoints[1], targetPoints[2]))) continue
          transform = fitAffine(
            generatedPoints as [PlanPoint, PlanPoint, PlanPoint],
            targetPoints as [PlanPoint, PlanPoint, PlanPoint],
          )
        }
      }
    }
    if (!transform) reasons.push('Landmarks are collinear or lack three noncollinear matched points.')
  }

  if (transform) {
    const determinant = subtract(multiply(transform.a, transform.e), multiply(transform.b, transform.d))
    if (determinant.n < 0n) {
      reasons.push('Mirrored landmark orientation is ambiguous and is not accepted as alignment.')
      transform = null
    } else if (isZero(determinant)) {
      reasons.push('The affine landmark transform is singular or collinear.')
      transform = null
    }
  }
  if (transform) {
    for (const id of sharedIds) {
      const actual = applyAffine(transform, generatedById.get(id)!.referenceAt)
      const expected = rationalPoint(targetById.get(id)!.referenceAt)
      if (!equalPoints(actual, expected)) {
        reasons.push(`Landmark spacing/affine consistency mismatch at stable ID ${id}.`)
      }
    }
    if (reasons.length) transform = null
  }

  if (transform) {
    return {
      aligned: true,
      transform,
      record: {
        algorithm: 'reference-landmark-affine@1',
        status: 'aligned',
        landmarkIds: sharedIds,
        transform: transformRecord(transform),
      },
    }
  }
  return {
    aligned: false,
    record: {
      algorithm: 'reference-landmark-affine@1',
      status: 'unresolved',
      landmarkIds: sharedIds,
      reasons: reasons.sort(compareText),
    },
  }
}

function display(value: unknown): string | null {
  if (value === null || value === undefined) return null
  return typeof value === 'string' ? value : stableStructuralStringify(value)
}
function normalizedRotation(value: string): string {
  let rotation = new ExactDecimal(value).mod(360)
  if (rotation.isNegative()) rotation = rotation.add(360)
  return normalizeDecimalText(rotation)
}
function brandingRegion(text: ReferenceTextObservation | undefined): boolean {
  return !!text && /(^|[.:_-])(company|name|logo|brand)([.:_-]|$)/i.test(text.region)
}

export async function compareReferenceTarget(input: {
  target: ReferenceTargetIndex
  generated: ReferenceObservationSet
  intentionalTemplateFields: string[]
}): Promise<{ differences: ReferenceDifference[]; alignmentDigest: string; digest: string }> {
  const target = referenceTargetIndexSchema.parse(input.target)
  const generated = generatedSchema.parse(input.generated)
  const intentionalFields = new Set(intentionalFieldsSchema.parse(input.intentionalTemplateFields))
  requireUnique(target.landmarks.map((item) => item.id), 'target landmark IDs')
  requireUnique(generated.landmarks.map((item) => item.id), 'generated landmark IDs')
  requireUnique(target.devices.map((item) => item.observationId), 'target device observation IDs')
  requireUnique(generated.devices.map((item) => item.observationId), 'generated device observation IDs')
  requireUnique(target.routes.map((item) => item.observationId), 'target route observation IDs')
  requireUnique(generated.routes.map((item) => item.observationId), 'generated route observation IDs')
  requireUnique(target.text.map((item) => item.id), 'target text IDs')
  requireUnique(generated.text.map((item) => item.id), 'generated text IDs')

  const targetDigest = await contentDigest(target)
  if (targetDigest !== target.digest) throw Error('Reference target digest does not match its sealed content.')
  const targetObservationDigest = await contentDigest(observationContent(target))
  const generatedObservationDigest = await contentDigest(observationContent(generated))
  const differences: ReferenceDifference[] = []
  const differenceKeys = new Set<string>()

  function add(difference: DifferenceInput): void {
    const key = JSON.stringify([
      difference.category, difference.observationId, difference.field, difference.generatedId,
    ])
    if (differenceKeys.has(key)) throw Error(`Duplicate reference difference identity: ${key}`)
    differenceKeys.add(key)
    const reference = display(difference.reference)
    const generatedValue = display(difference.generated)
    let classification = difference.classification ?? 'implementation-mismatch'
    if (!difference.classification && reference !== null && generatedValue === null) {
      classification = 'reference-not-reproducible'
    }
    if (!difference.classification && difference.intentional) classification = 'intentional-template'
    const explanation = difference.explanation ?? (
      classification === 'intentional-template'
        ? `Intentional template field ${difference.field} is explicitly listed; the difference remains recorded.`
        : classification === 'reference-not-reproducible'
          ? `Reference evidence for ${difference.field} has no resolved generated counterpart.`
          : `Reference and generated ${difference.field} differ; no tolerance suppresses the difference.`
    )
    differences.push({
      id: `refdiff:${key}`,
      category: difference.category,
      classification,
      observationId: difference.observationId,
      generatedId: difference.generatedId,
      field: difference.field,
      reference,
      generated: generatedValue,
      explanation,
    })
  }

  function intentional(field: string, category: Category, targetText?: ReferenceTextObservation, generatedText?: ReferenceTextObservation): boolean {
    if (!intentionalFields.has(field)) return false
    if (category !== 'title-branding') return false
    if (field === 'sheet.identifier') return true
    // Engineering sheet titles always remain differences, even when listed.
    return field.startsWith('text.') && field.endsWith('.value') &&
      brandingRegion(targetText) && brandingRegion(generatedText)
  }

  for (const field of ['sourceSha256', 'page'] as const) {
    if (target[field] !== generated[field]) {
      add({
        category: 'evidence-source', observationId: null, generatedId: null, field,
        reference: target[field], generated: generated[field], classification: 'unresolved-evidence',
        explanation: `Reference and generated ${field} differ; source identity is unresolved.`,
      })
    }
  }

  const alignment = alignLandmarks(target, generated)
  if (!alignment.aligned) {
    add({
      category: 'evidence-source', observationId: null, generatedId: null, field: 'alignment',
      reference: target.landmarks, generated: generated.landmarks, classification: 'unresolved-evidence',
      explanation: `${(alignment.record.reasons as string[]).join(' ')} No aligned coordinates are claimed.`,
    })
  }

  const targetLandmarks = new Map(target.landmarks.map((item) => [item.id, item]))
  const generatedLandmarks = new Map(generated.landmarks.map((item) => [item.id, item]))
  for (const id of [...targetLandmarks.keys()].filter((id) => generatedLandmarks.has(id)).sort(compareText)) {
    const reference = targetLandmarks.get(id)!
    const generatedLandmark = generatedLandmarks.get(id)!
    if (reference.sourceRegion !== generatedLandmark.sourceRegion) {
      add({
        category: 'evidence-source', observationId: id, generatedId: id, field: 'landmark.sourceRegion',
        reference: reference.sourceRegion, generated: generatedLandmark.sourceRegion,
      })
    }
  }

  const targetDevices = new Map(target.devices.map((item) => [item.observationId, item]))
  const generatedDevices = new Map(generated.devices.map((item) => [item.observationId, item]))
  const deviceIds = [...new Set([...targetDevices.keys(), ...generatedDevices.keys()])].sort(compareText)
  for (const id of deviceIds) {
    const reference = targetDevices.get(id)
    const generatedDevice = generatedDevices.get(id)
    if (!reference || !generatedDevice) {
      add({
        category: 'devices', observationId: id, generatedId: generatedDevice?.observationId ?? null,
        field: 'device', reference: reference?.semantic ?? null, generated: generatedDevice?.semantic ?? null,
        explanation: reference
          ? 'The independently observed reference device is not reproducible from the generated observation set.'
          : 'The generated device is extra relative to the independently observed reference target.',
      })
      continue
    }
    const fields: Array<{
      key: 'semantic' | 'manufacturer' | 'model' | 'mounting' | 'idLabel' | 'address' | 'circuitId' | 'symbolId' | 'sourceRegion'
      category: Category
    }> = [
      { key: 'semantic', category: 'devices' },
      { key: 'manufacturer', category: 'devices' },
      { key: 'model', category: 'devices' },
      { key: 'mounting', category: 'devices' },
      { key: 'idLabel', category: 'identity-circuits' },
      { key: 'address', category: 'identity-circuits' },
      { key: 'circuitId', category: 'identity-circuits' },
      { key: 'symbolId', category: 'symbols-labels' },
      { key: 'sourceRegion', category: 'evidence-source' },
    ]
    for (const { key, category } of fields) {
      if (reference[key] !== generatedDevice[key]) {
        add({
          category, observationId: id, generatedId: id, field: `device.${key}`,
          reference: reference[key], generated: generatedDevice[key],
        })
      }
    }
    for (const key of [...new Set([...Object.keys(reference.settings), ...Object.keys(generatedDevice.settings)])].sort(compareText)) {
      const referenceSetting = reference.settings[key] ?? null
      const generatedSetting = generatedDevice.settings[key] ?? null
      if (referenceSetting !== generatedSetting) {
        add({
          category: 'settings', observationId: id, generatedId: id, field: `device.settings.${key}`,
          reference: referenceSetting, generated: generatedSetting,
        })
      }
    }
    if (alignment.aligned) {
      const expected = rationalPoint(reference.planAt)
      const actual = applyAffine(alignment.transform, generatedDevice.planAt)
      if (!equalPoints(expected, actual)) {
        add({
          category: 'positions-routes', observationId: id, generatedId: id, field: 'device.planAt',
          reference: reference.planAt,
          generated: {
            source: generatedDevice.planAt,
            aligned: { x: rationalText(actual.x), y: rationalText(actual.y) },
          },
          explanation: 'The exact affine-aligned device position has a nonzero deviation.',
        })
      }
    } else {
      add({
        category: 'evidence-source', observationId: id, generatedId: id, field: 'device.planAt.alignment',
        reference: reference.planAt, generated: generatedDevice.planAt, classification: 'unresolved-evidence',
        explanation: 'Alignment is unresolved; no aligned coordinates are claimed for this device position.',
      })
    }
    const referenceRotation = normalizedRotation(reference.rotationDegrees)
    const generatedRotation = normalizedRotation(generatedDevice.rotationDegrees)
    if (referenceRotation !== generatedRotation) {
      add({
        category: 'symbols-labels', observationId: id, generatedId: id, field: 'device.rotationDegrees',
        reference: referenceRotation, generated: generatedRotation,
      })
    }
  }

  const targetRoutes = new Map(target.routes.map((item) => [item.observationId, item]))
  const generatedRoutes = new Map(generated.routes.map((item) => [item.observationId, item]))
  const routeIds = [...new Set([...targetRoutes.keys(), ...generatedRoutes.keys()])].sort(compareText)
  for (const id of routeIds) {
    const reference = targetRoutes.get(id)
    const generatedRoute = generatedRoutes.get(id)
    if (!reference || !generatedRoute) {
      add({
        category: 'positions-routes', observationId: id, generatedId: generatedRoute?.observationId ?? null,
        field: 'route', reference: reference?.circuitId ?? null, generated: generatedRoute?.circuitId ?? null,
        explanation: reference
          ? 'The independently observed reference route is not reproducible from the generated observation set.'
          : 'The generated route is extra relative to the independently observed reference target.',
      })
      continue
    }
    const fields: Array<{
      key: 'circuitId' | 'kind' | 'eolObservationId' | 'sourceRegion'
      category: Category
      field: string
    }> = [
      { key: 'circuitId', category: 'identity-circuits', field: 'route.circuitId' },
      { key: 'kind', category: 'identity-circuits', field: 'route.kind' },
      { key: 'eolObservationId', category: 'symbols-labels', field: 'route.eolObservationId' },
      { key: 'sourceRegion', category: 'evidence-source', field: 'route.sourceRegion' },
    ]
    for (const { key, category, field } of fields) {
      if (reference[key] !== generatedRoute[key]) {
        add({ category, observationId: id, generatedId: id, field, reference: reference[key], generated: generatedRoute[key] })
      }
    }
    const referenceMembers = [...reference.sourceDeviceObservationIds].sort(compareText)
    const generatedMembers = [...generatedRoute.sourceDeviceObservationIds].sort(compareText)
    if (stableStructuralStringify(referenceMembers) !== stableStructuralStringify(generatedMembers)) {
      add({
        category: 'positions-routes', observationId: id, generatedId: id,
        field: 'route.sourceDeviceObservationIds', reference: referenceMembers, generated: generatedMembers,
      })
    }
    if (stableStructuralStringify(reference.continuationLabels) !== stableStructuralStringify(generatedRoute.continuationLabels)) {
      add({
        category: 'symbols-labels', observationId: id, generatedId: id, field: 'route.continuationLabels',
        reference: reference.continuationLabels, generated: generatedRoute.continuationLabels,
      })
    }
    if (reference.vertices.length !== generatedRoute.vertices.length) {
      add({
        category: 'positions-routes', observationId: id, generatedId: id, field: 'route.vertices.length',
        reference: String(reference.vertices.length), generated: String(generatedRoute.vertices.length),
      })
    }
    const vertexCount = Math.max(reference.vertices.length, generatedRoute.vertices.length)
    for (let index = 0; index < vertexCount; index += 1) {
      const referenceVertex = reference.vertices[index]
      const generatedVertex = generatedRoute.vertices[index]
      if (!referenceVertex || !generatedVertex) {
        add({
          category: 'positions-routes', observationId: id, generatedId: id, field: `route.vertices[${index}]`,
          reference: referenceVertex ?? null, generated: generatedVertex ?? null,
        })
      } else if (alignment.aligned) {
        const expected = rationalPoint(referenceVertex)
        const actual = applyAffine(alignment.transform, generatedVertex)
        if (!equalPoints(expected, actual)) {
          add({
            category: 'positions-routes', observationId: id, generatedId: id, field: `route.vertices[${index}]`,
            reference: referenceVertex,
            generated: {
              source: generatedVertex,
              aligned: { x: rationalText(actual.x), y: rationalText(actual.y) },
            },
            explanation: 'The exact affine-aligned ordered route vertex has a nonzero deviation.',
          })
        }
      }
    }
    if (!alignment.aligned) {
      add({
        category: 'evidence-source', observationId: id, generatedId: id, field: 'route.vertices.alignment',
        reference: reference.vertices, generated: generatedRoute.vertices, classification: 'unresolved-evidence',
        explanation: 'Alignment is unresolved; no aligned coordinates are claimed for ordered route vertices.',
      })
    }
  }

  const sheetFields: Array<{ key: keyof ReferenceObservationSet['sheet']; category: Category }> = [
    { key: 'widthPt', category: 'title-branding' },
    { key: 'heightPt', category: 'title-branding' },
    { key: 'identifier', category: 'title-branding' },
    { key: 'title', category: 'title-branding' },
    { key: 'keyplan', category: 'symbols-labels' },
    { key: 'graphicScale', category: 'symbols-labels' },
  ]
  for (const { key, category } of sheetFields) {
    if (target.sheet[key] !== generated.sheet[key]) {
      const field = `sheet.${key}`
      add({
        category, observationId: null, generatedId: null, field,
        reference: target.sheet[key], generated: generated.sheet[key],
        intentional: intentional(field, category),
      })
    }
  }

  const targetText = new Map(target.text.map((item) => [item.id, item]))
  const generatedText = new Map(generated.text.map((item) => [item.id, item]))
  const textIds = [...new Set([...targetText.keys(), ...generatedText.keys()])].sort(compareText)
  for (const id of textIds) {
    const reference = targetText.get(id)
    const generatedObservation = generatedText.get(id)
    const category: Category = brandingRegion(reference) || brandingRegion(generatedObservation)
      ? 'title-branding'
      : 'symbols-labels'
    if (!reference || !generatedObservation) {
      add({
        category, observationId: id, generatedId: generatedObservation?.id ?? null, field: 'text',
        reference: reference?.value ?? null, generated: generatedObservation?.value ?? null,
        explanation: reference
          ? 'The reference text observation has no resolved generated counterpart.'
          : 'The generated text observation is extra relative to the reference target.',
      })
      continue
    }
    if (reference.region !== generatedObservation.region) {
      add({
        category: 'evidence-source', observationId: id, generatedId: id, field: `text.${id}.region`,
        reference: reference.region, generated: generatedObservation.region,
      })
    }
    if (reference.value !== generatedObservation.value) {
      const field = `text.${id}.value`
      add({
        category, observationId: id, generatedId: id, field,
        reference: reference.value, generated: generatedObservation.value,
        intentional: intentional(field, category, reference, generatedObservation),
      })
    }
  }

  differences.sort((left, right) =>
    compareText(left.category, right.category) ||
    compareText(left.observationId ?? '', right.observationId ?? '') ||
    compareText(left.field, right.field) ||
    compareText(left.generatedId ?? '', right.generatedId ?? ''),
  )
  const alignmentDigest = await contentDigest(alignment.record)
  const digest = await contentDigest({
    algorithm: 'reference-comparison@1',
    targetObservationDigest,
    generatedObservationDigest,
    alignmentDigest,
    differences,
  })
  return { differences, alignmentDigest, digest }
}
