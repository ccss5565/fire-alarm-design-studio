import Decimal from 'decimal.js'
import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import { sha256Schema } from './catalog.ts'
import { decimalTextSchema } from './planGeneration.ts'

export type CompanyTemplate = {
  id: string
  revision: number
  companyName: string
  contactLines: string[]
  logo: null | {
    mediaType: 'image/png'
    base64: string
    sha256: string
    widthPx: number
    heightPx: number
  }
  sheet: { widthPt: '2160'; heightPt: '3024'; borderInsetPt: string }
  titleBlock: { x: string; y: string; width: string; height: string }
  revisionBlock: { x: string; y: string; width: string; height: string }
  notes: string[]
  statusWording: string
  identityConvention: {
    floorToken: string
    areaToken: string
    labelPrefixes: Record<string, string>
    circuitPrefixes: Record<'NAC' | 'SLC' | 'P-Link', string>
  }
  layoutVersion: 'fa-floor-sheet@1'
  digest: string
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024
const MAX_BASE64_LENGTH = 4 * 1024 * 1024
const requiredText = (maximum: number) => z.string().min(1).max(maximum)
  .refine(value => value.trim() === value, 'Expected text without surrounding whitespace.')
const positiveDecimal = decimalTextSchema.refine(value => new Decimal(value).gt(0), 'Expected a positive decimal.')
const nonNegativeDecimal = decimalTextSchema.refine(value => new Decimal(value).gte(0), 'Expected a nonnegative decimal.')
const blockSchema = z.strictObject({
  x: nonNegativeDecimal, y: nonNegativeDecimal, width: positiveDecimal, height: positiveDecimal,
})
const logoSchema = z.strictObject({
  mediaType: z.literal('image/png'),
  base64: z.base64().min(24).max(MAX_BASE64_LENGTH),
  sha256: sha256Schema,
  widthPx: z.int().positive().max(0x7fffffff),
  heightPx: z.int().positive().max(0x7fffffff),
})
function validateLayout(template: Pick<CompanyTemplate, 'sheet' | 'titleBlock' | 'revisionBlock'>, context: z.RefinementCtx) {
  const inset = new Decimal(template.sheet.borderInsetPt)
  const width = new Decimal(template.sheet.widthPt)
  const height = new Decimal(template.sheet.heightPt)
  if (inset.gte(width.div(2)) || inset.gte(height.div(2))) {
    context.addIssue({ code: 'custom', message: 'Border inset must leave a positive sheet interior.' })
  }
  for (const [name, block] of Object.entries({ titleBlock: template.titleBlock, revisionBlock: template.revisionBlock })) {
    const right = new Decimal(block.x).plus(block.width)
    const bottom = new Decimal(block.y).plus(block.height)
    if (new Decimal(block.x).lt(inset) || new Decimal(block.y).lt(inset) || right.gt(width.minus(inset)) || bottom.gt(height.minus(inset))) {
      context.addIssue({ code: 'custom', message: `${name} must fit inside the sheet border.` })
    }
  }
}
const companyTemplateContent = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  companyName: requiredText(240),
  contactLines: z.array(requiredText(500)).max(40),
  logo: logoSchema.nullable(),
  sheet: z.strictObject({
    widthPt: z.literal('2160'), heightPt: z.literal('3024'), borderInsetPt: positiveDecimal,
  }),
  titleBlock: blockSchema,
  revisionBlock: blockSchema,
  notes: z.array(requiredText(2000)).max(100),
  statusWording: requiredText(500),
  identityConvention: z.strictObject({
    floorToken: requiredText(80),
    areaToken: requiredText(80),
    labelPrefixes: z.record(z.string(), requiredText(80)),
    circuitPrefixes: z.strictObject({
      NAC: requiredText(80), SLC: requiredText(80), 'P-Link': requiredText(80),
    }),
  }),
  layoutVersion: z.literal('fa-floor-sheet@1'),
}).superRefine(validateLayout)
const companyTemplateInputSchema = companyTemplateContent as z.ZodType<Omit<CompanyTemplate, 'digest'>>

export const companyTemplateSchema: z.ZodType<CompanyTemplate> = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  companyName: requiredText(240),
  contactLines: z.array(requiredText(500)).max(40),
  logo: logoSchema.nullable(),
  sheet: z.strictObject({
    widthPt: z.literal('2160'), heightPt: z.literal('3024'), borderInsetPt: positiveDecimal,
  }),
  titleBlock: blockSchema,
  revisionBlock: blockSchema,
  notes: z.array(requiredText(2000)).max(100),
  statusWording: requiredText(500),
  identityConvention: z.strictObject({
    floorToken: requiredText(80),
    areaToken: requiredText(80),
    labelPrefixes: z.record(z.string(), requiredText(80)),
    circuitPrefixes: z.strictObject({
      NAC: requiredText(80), SLC: requiredText(80), 'P-Link': requiredText(80),
    }),
  }),
  layoutVersion: z.literal('fa-floor-sheet@1'),
  digest: sha256Schema,
}).superRefine(validateLayout)

function decodeBase64(value: string): Uint8Array {
  const decoded = atob(value)
  const bytes = new Uint8Array(decoded.length)
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index)
  return bytes
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const copy = bytes.slice()
  const digest = await crypto.subtle.digest('SHA-256', copy)
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

async function verifyLogo(logo: CompanyTemplate['logo']): Promise<string[]> {
  if (logo === null) return []
  const findings = new Set<string>()
  // Check the encoded ceiling before allocating or decoding untrusted content.
  if (logo.base64.length > Math.ceil(MAX_LOGO_BYTES / 3) * 4 + 4) findings.add('company-template-logo-too-large')
  let bytes: Uint8Array
  try {
    bytes = decodeBase64(logo.base64)
  } catch {
    return ['company-template-png-invalid']
  }
  if (bytes.byteLength > MAX_LOGO_BYTES) findings.add('company-template-logo-too-large')
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const validSignature = bytes.byteLength >= 33 && signature.every((byte, index) => bytes[index] === byte)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const validIhdr = validSignature && view.getUint32(8) === 13 &&
    bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52
  if (!validIhdr) findings.add('company-template-png-invalid')
  if (validIhdr) {
    const width = view.getUint32(16)
    const height = view.getUint32(20)
    if (width === 0 || height === 0) findings.add('company-template-png-invalid')
    if (width !== logo.widthPx || height !== logo.heightPx) findings.add('company-template-logo-dimension-mismatch')
  }
  if (await sha256(bytes) !== logo.sha256) findings.add('company-template-logo-sha256-mismatch')
  return [...findings].sort()
}

export async function createCompanyTemplate(
  input: Omit<CompanyTemplate, 'digest'>,
): Promise<CompanyTemplate> {
  const parsed = companyTemplateInputSchema.safeParse(input)
  if (!parsed.success) throw new Error('company-template-schema-invalid')
  const findings = await verifyLogo(parsed.data.logo)
  if (findings.length > 0) throw new Error(findings.join(','))
  return { ...parsed.data, digest: await contentDigest(parsed.data) }
}

export async function verifyCompanyTemplate(template: CompanyTemplate): Promise<string[]> {
  const parsed = companyTemplateSchema.safeParse(template)
  if (!parsed.success) return ['company-template-schema-invalid']
  const findings = new Set(await verifyLogo(parsed.data.logo))
  try {
    if (await contentDigest(parsed.data) !== parsed.data.digest) findings.add('company-template-digest-mismatch')
  } catch {
    findings.add('company-template-digest-mismatch')
  }
  return [...findings].sort()
}
