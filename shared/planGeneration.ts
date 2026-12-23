import Decimal from 'decimal.js'
import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import { sha256Schema } from './catalog.ts'

// Generation arithmetic is local to this module. Never change the electrical
// engine's process-wide Decimal precision or exponential-format thresholds.
const ExactDecimal = Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })

export type PlanPoint = { x: string; y: string }
export type PlanSourceIdentity = {
  sourceId: string
  filename: string
  sha256: string
  page: number
  widthPt: string
  heightPt: string
  transform: [string, string, string, string, string, string]
}
export type AlgorithmPin = { name: string; version: number }
export type GenerationSeed = {
  algorithm: 'studio-plan-generation@1'
  baseRevision: number
  floorId: string
  sourceSha256: string
  extractionDigest: string
  scaleDigest: string
  roomReviewDigest: string
  equipmentDigest: string
  templateDigest: string
  symbolRegistryDigest: string
}

export function normalizeDecimalText(value: string | number | Decimal): string {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Decimal text must be finite.')
  }
  let decimal: Decimal
  try {
    decimal = new ExactDecimal(value)
  } catch {
    throw new Error('Decimal text must be a finite base-10 value.')
  }
  if (!decimal.isFinite()) throw new Error('Decimal text must be finite.')
  if (decimal.isZero()) return '0'
  if (decimal.sd(true) > 40) {
    throw new Error('Nonzero decimal values cannot exceed 40 significant digits.')
  }
  return decimal.toFixed()
}

export const decimalTextSchema: z.ZodType<string> = z.string().refine((value) => {
  try {
    return normalizeDecimalText(value) === value
  } catch {
    return false
  }
}, 'Expected normalized fixed-point decimal text with at most 40 significant digits.')

export const sourcePointSchema: z.ZodType<PlanPoint> = z.strictObject({
  x: decimalTextSchema,
  y: decimalTextSchema,
})

const requiredText = (maximum: number) => z.string().min(1).max(maximum)
  .refine((value) => value.trim() === value, 'Expected text without surrounding whitespace.')
const positiveDecimalText = decimalTextSchema.refine(
  (value) => new ExactDecimal(value).gt(0),
  'Expected a positive decimal value.',
)

export const planSourceIdentitySchema: z.ZodType<PlanSourceIdentity> = z.strictObject({
  sourceId: requiredText(240),
  filename: requiredText(255),
  sha256: sha256Schema,
  page: z.int().min(1).max(100),
  widthPt: positiveDecimalText,
  heightPt: positiveDecimalText,
  transform: z.tuple([
    decimalTextSchema, decimalTextSchema, decimalTextSchema,
    decimalTextSchema, decimalTextSchema, decimalTextSchema,
  ]),
})

export const algorithmPinSchema: z.ZodType<AlgorithmPin> = z.strictObject({
  name: requiredText(240),
  version: z.int().positive(),
})

export const generationSeedSchema: z.ZodType<GenerationSeed> = z.strictObject({
  algorithm: z.literal('studio-plan-generation@1'),
  baseRevision: z.int().positive(),
  floorId: z.uuid(),
  sourceSha256: sha256Schema,
  extractionDigest: sha256Schema,
  scaleDigest: sha256Schema,
  roomReviewDigest: sha256Schema,
  equipmentDigest: sha256Schema,
  templateDigest: sha256Schema,
  symbolRegistryDigest: sha256Schema,
})

export function stableStructuralStringify(value: unknown): string {
  return serializeStructural(value, new Set<object>())
}

function serializeStructural(value: unknown, ancestors: Set<object>): string {
  if (value === null) return 'null'
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false'
    case 'string':
      return JSON.stringify(value)
    case 'number':
      if (!Number.isFinite(value) || Object.is(value, -0)) {
        throw new Error('Structural numbers must be finite and cannot be negative zero.')
      }
      return JSON.stringify(value)
    case 'object':
      break
    default:
      throw new Error('Unsupported structural value: ' + typeof value)
  }

  if (ancestors.has(value)) throw new Error('Structural content cannot contain cycles.')
  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      return '[' + Array.from(value, (item) => serializeStructural(item, ancestors)).join(',') + ']'
    }
    const record = value as Record<string, unknown>
    const prototype = Object.getPrototypeOf(record)
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error('Structural objects must be plain records.')
    }
    if (Reflect.ownKeys(record).some((key) => typeof key !== 'string')) {
      throw new Error('Structural object keys must be strings.')
    }
    return '{' + Object.keys(record).sort().map((key) =>
      JSON.stringify(key) + ':' + serializeStructural(record[key], ancestors),
    ).join(',') + '}'
  } finally {
    ancestors.delete(value)
  }
}

export async function structuralDigest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode('studio-structural@1\0' + stableStructuralStringify(value))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function deterministicUuid(namespace: string, key: string): string {
  if (typeof namespace !== 'string' || typeof key !== 'string') {
    throw new TypeError('Deterministic UUID namespace and key must be strings.')
  }
  const digest = sha256(namespace + '\0' + key)
  const bytes = new Uint8Array(16)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(digest.slice(index * 2, index * 2 + 2), 16)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export async function generationSeedDigest(seed: GenerationSeed): Promise<string> {
  return contentDigest(generationSeedSchema.parse(seed))
}

// Synchronous counterpart of Web Crypto for deterministic UUID allocation.
// This is local browser-safe SHA-256, not a Node crypto import.
const roundConstants = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function rotateRight(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
}

function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLength)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const bitLength = bytes.length * 8
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000))
  view.setUint32(paddedLength - 4, bitLength >>> 0)

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const words = new Uint32Array(64)
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) words[index] = view.getUint32(offset + index * 4)
    for (let index = 16; index < 64; index += 1) {
      const previous = words[index - 15]
      const next = words[index - 2]
      const sigma0 = rotateRight(previous, 7) ^ rotateRight(previous, 18) ^ (previous >>> 3)
      const sigma1 = rotateRight(next, 17) ^ rotateRight(next, 19) ^ (next >>> 10)
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25)
      const choice = (e & f) ^ (~e & g)
      const temporary1 = (h + sum1 + choice + roundConstants[index] + words[index]) >>> 0
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const temporary2 = (sum0 + majority) >>> 0
      h = g
      g = f
      f = e
      e = (d + temporary1) >>> 0
      d = c
      c = b
      b = a
      a = (temporary1 + temporary2) >>> 0
    }
    hash[0] = (hash[0] + a) >>> 0
    hash[1] = (hash[1] + b) >>> 0
    hash[2] = (hash[2] + c) >>> 0
    hash[3] = (hash[3] + d) >>> 0
    hash[4] = (hash[4] + e) >>> 0
    hash[5] = (hash[5] + f) >>> 0
    hash[6] = (hash[6] + g) >>> 0
    hash[7] = (hash[7] + h) >>> 0
  }
  return [...hash].map((word) => word.toString(16).padStart(8, '0')).join('')
}
