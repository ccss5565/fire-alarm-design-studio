import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  companyTemplateSchema,
  createCompanyTemplate,
  verifyCompanyTemplate,
} from '../shared/companyTemplate.ts'
import { engineeringSchema, verifyEngineeringIntegrity } from '../shared/engineering.ts'
import { projectSchema } from '../shared/design.ts'
import { stableStructuralStringify } from '../shared/planGeneration.ts'
import {
  syntheticCompanyTemplateInput,
  syntheticPngBase64,
  syntheticProjectAlpha,
  syntheticProjectBeta,
} from './fixtures/plan-generation.mjs'

function canonical(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') return JSON.stringify(value)
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
}

function independentDigest(record) {
  const content = { ...record }
  delete content.digest
  return createHash('sha256').update(canonical(content), 'utf8').digest('hex')
}

function pngDigest(base64) {
  return createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex')
}

function structuralDigest(value) {
  return createHash('sha256').update('studio-structural@1\0' + stableStructuralStringify(value), 'utf8').digest('hex')
}

const emptyEngineering = () => ({ catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] })

test('company template retains exact PNG identity and aspect ratio', async () => {
  const input = syntheticCompanyTemplateInput()
  const template = await createCompanyTemplate(input)
  assert.equal(template.sheet.widthPt, '2160')
  assert.equal(template.sheet.heightPt, '3024')
  assert.equal(template.logo.base64, input.logo.base64)
  assert.equal(template.logo.sha256, pngDigest(input.logo.base64))
  assert.equal(template.logo.widthPx, 4)
  assert.equal(template.logo.heightPx, 2)
  assert.equal(template.logo.widthPx / template.logo.heightPx, 2)
  assert.equal(template.digest, independentDigest(template))
  assert.deepEqual(await verifyCompanyTemplate(template), [])
  assert.equal(companyTemplateSchema.safeParse(template).success, true)
  assert.notEqual(structuredClone(template), input)
  const changed = { ...template, companyName: 'Changed Co' }
  assert.ok((await verifyCompanyTemplate(changed)).includes('company-template-digest-mismatch'))
})

test('non-square source dimensions survive without replacement or distortion', async () => {
  for (const [widthPx, heightPx] of [[4, 2], [3, 5], [1, 1]]) {
    const input = syntheticCompanyTemplateInput()
    const base64 = syntheticPngBase64(widthPx, heightPx)
    input.logo = { mediaType: 'image/png', base64, sha256: pngDigest(base64), widthPx, heightPx }
    const template = await createCompanyTemplate(input)
    assert.equal(template.logo.widthPx, widthPx)
    assert.equal(template.logo.heightPx, heightPx)
    assert.equal(template.logo.base64, base64)
    assert.equal(Object.hasOwn(template.logo, 'displayWidth'), false)
    assert.equal(Object.hasOwn(template.logo, 'displayHeight'), false)
    assert.deepEqual(template.titleBlock, input.titleBlock)
    assert.deepEqual(await verifyCompanyTemplate(template), [])
  }
})

test('PNG signature, IHDR, original SHA-256 and declared dimensions are verified', async () => {
  const valid = syntheticCompanyTemplateInput()
  const badSha = structuredClone(valid)
  badSha.logo.sha256 = '0'.repeat(64)
  await assert.rejects(createCompanyTemplate(badSha), /company-template-logo-sha256-mismatch/)

  const badSignature = structuredClone(valid)
  const signatureBytes = Buffer.from(badSignature.logo.base64, 'base64')
  signatureBytes[0] ^= 0xff
  badSignature.logo.base64 = signatureBytes.toString('base64')
  badSignature.logo.sha256 = pngDigest(badSignature.logo.base64)
  await assert.rejects(createCompanyTemplate(badSignature), /company-template-png-invalid/)

  const badIhdr = structuredClone(valid)
  const ihdrBytes = Buffer.from(badIhdr.logo.base64, 'base64')
  ihdrBytes.write('XXXX', 12, 'ascii')
  badIhdr.logo.base64 = ihdrBytes.toString('base64')
  badIhdr.logo.sha256 = pngDigest(badIhdr.logo.base64)
  await assert.rejects(createCompanyTemplate(badIhdr), /company-template-png-invalid/)

  const wrongDimensions = await createCompanyTemplate(valid)
  wrongDimensions.logo.widthPx = 5
  wrongDimensions.digest = independentDigest(wrongDimensions)
  assert.ok((await verifyCompanyTemplate(wrongDimensions)).includes('company-template-logo-dimension-mismatch'))

  const corrupt = await createCompanyTemplate(valid)
  const corruptBytes = Buffer.from(corrupt.logo.base64, 'base64')
  corruptBytes[16] ^= 0xff
  corrupt.logo.base64 = corruptBytes.toString('base64')
  corrupt.logo.sha256 = pngDigest(corrupt.logo.base64)
  corrupt.digest = independentDigest(corrupt)
  const findings = await verifyCompanyTemplate(corrupt)
  assert.ok(findings.includes('company-template-png-invalid') || findings.includes('company-template-logo-dimension-mismatch'))
  assert.ok(!findings.includes('company-template-logo-sha256-mismatch'))
})

test('logo media type, positive dimensions, byte ceiling and base64 are strict', async () => {
  const wrongMedia = syntheticCompanyTemplateInput()
  wrongMedia.logo.mediaType = 'image/jpeg'
  assert.equal(companyTemplateSchema.safeParse({ ...wrongMedia, digest: '0'.repeat(64) }).success, false)
  await assert.rejects(createCompanyTemplate(wrongMedia), /company-template-schema-invalid/)
  for (const dimensions of [{ widthPx: 0, heightPx: 2 }, { widthPx: 4, heightPx: -2 }, { widthPx: 1.5, heightPx: 2 }]) {
    const invalid = syntheticCompanyTemplateInput()
    invalid.logo = { ...invalid.logo, ...dimensions }
    await assert.rejects(createCompanyTemplate(invalid), /company-template-schema-invalid/)
  }
  const invalidBase64 = syntheticCompanyTemplateInput()
  invalidBase64.logo.base64 = 'not base64!'
  await assert.rejects(createCompanyTemplate(invalidBase64), /company-template-schema-invalid/)
  const oversized = syntheticCompanyTemplateInput()
  oversized.logo.base64 = Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64')
  oversized.logo.sha256 = pngDigest(oversized.logo.base64)
  await assert.rejects(createCompanyTemplate(oversized), /company-template-logo-too-large/)
  const oversizedSaved = await createCompanyTemplate(syntheticCompanyTemplateInput())
  oversizedSaved.logo.base64 = oversized.logo.base64
  oversizedSaved.logo.sha256 = oversized.logo.sha256
  oversizedSaved.digest = independentDigest(oversizedSaved)
  assert.ok((await verifyCompanyTemplate(oversizedSaved)).includes('company-template-logo-too-large'))
})

test('changed bytes, missing logo and template digest drift remain distinguishable', async () => {
  const template = await createCompanyTemplate(syntheticCompanyTemplateInput())
  const changedBytes = structuredClone(template)
  const nextPng = syntheticPngBase64(4, 3)
  changedBytes.logo.base64 = nextPng
  changedBytes.logo.heightPx = 3
  const byteFindings = await verifyCompanyTemplate(changedBytes)
  assert.ok(byteFindings.includes('company-template-logo-sha256-mismatch'))
  assert.ok(byteFindings.includes('company-template-digest-mismatch'))
  changedBytes.logo.sha256 = pngDigest(nextPng)
  assert.deepEqual(await verifyCompanyTemplate(changedBytes), ['company-template-digest-mismatch'])
  changedBytes.digest = independentDigest(changedBytes)
  assert.deepEqual(await verifyCompanyTemplate(changedBytes), [])

  const withoutLogoInput = syntheticCompanyTemplateInput()
  withoutLogoInput.logo = null
  const withoutLogo = await createCompanyTemplate(withoutLogoInput)
  assert.equal(withoutLogo.logo, null)
  assert.deepEqual(await verifyCompanyTemplate(withoutLogo), [])
})

test('layout and configurable identity fields use strict normalized fixed decimals', async () => {
  const input = syntheticCompanyTemplateInput()
  input.companyName = 'Another Synthetic Company'
  input.contactLines = ['Synthetic alternate contact']
  input.notes = ['Alternate synthetic title wording']
  input.statusWording = 'Unresolved — synthetic alternate status'
  input.identityConvention.floorToken = 'ALT-FLOOR'
  input.identityConvention.areaToken = 'ALT-AREA'
  input.identityConvention.labelPrefixes.S = 'ALT-S'
  input.identityConvention.circuitPrefixes.NAC = 'ALT-NAC'
  const changed = await createCompanyTemplate(input)
  assert.equal(changed.companyName, input.companyName)
  assert.equal(changed.statusWording, input.statusWording)
  assert.equal(changed.identityConvention.floorToken, 'ALT-FLOOR')
  assert.equal(changed.identityConvention.labelPrefixes.S, 'ALT-S')
  assert.notEqual(changed.digest, (await createCompanyTemplate(syntheticCompanyTemplateInput())).digest)

  for (const [field, value] of [
    ['sheet', { ...input.sheet, widthPt: '2000' }],
    ['sheet', { ...input.sheet, heightPt: '3000' }],
    ['sheet', { ...input.sheet, borderInsetPt: '36.0' }],
    ['titleBlock', { ...input.titleBlock, x: '1440.0' }],
    ['revisionBlock', { ...input.revisionBlock, width: '-1' }],
    ['titleBlock', { ...input.titleBlock, width: '900' }],
  ]) {
    const invalid = structuredClone(input)
    invalid[field] = value
    assert.equal(companyTemplateSchema.safeParse({ ...invalid, digest: '0'.repeat(64) }).success, false, JSON.stringify(value))
  }
  assert.equal(companyTemplateSchema.safeParse({ ...input, digest: '0'.repeat(64), designer: 'Forbidden' }).success, false)
  assert.equal(companyTemplateSchema.safeParse({ ...input, digest: '0'.repeat(64), approval: 'Approved' }).success, false)
})

test('synthetic templates contain no reference branding, personal credentials or watermark', async () => {
  const template = await createCompanyTemplate(syntheticCompanyTemplateInput())
  const serialized = JSON.stringify(template)
  assert.match(serialized, /SYNTHETIC FIXTURE COMPANY/)
  assert.doesNotMatch(serialized, /OnGuard|First Response|NATHANIEL|NICET|CERTIFICATION|PRELIMINARY|AHJ APPROVED/i)
  assert.equal(Object.hasOwn(template, 'designer'), false)
  assert.equal(Object.hasOwn(template, 'approval'), false)
  assert.equal(Object.hasOwn(template, 'watermark'), false)
})

test('optional active template integrity leaves historical schema-1 bytes and digests unchanged', async () => {
  const template = await createCompanyTemplate(syntheticCompanyTemplateInput())
  const active = { ...emptyEngineering(), companyTemplate: template }
  assert.equal(engineeringSchema.safeParse(active).success, true)
  assert.deepEqual(await verifyEngineeringIntegrity(active), [])
  assert.equal(projectSchema.safeParse({ ...syntheticProjectAlpha, engineering: active }).success, true)
  const changed = { ...active, companyTemplate: { ...template, statusWording: 'Changed after sealing' } }
  const findings = await verifyEngineeringIntegrity(changed)
  assert.ok(findings.some(finding => finding.code === 'company-template-digest-mismatch'))
  assert.ok(findings.every(finding => finding.outcome === 'Requires Professional Review'))
  assert.equal(engineeringSchema.safeParse({ ...emptyEngineering(), companyTemplate: { ...template, extra: true } }).success, false)

  assert.equal('engineering' in syntheticProjectAlpha, false)
  assert.equal('engineering' in syntheticProjectBeta, false)
  assert.equal(projectSchema.safeParse(syntheticProjectAlpha).success, true)
  assert.equal(projectSchema.safeParse(syntheticProjectBeta).success, true)
  assert.equal(structuralDigest(syntheticProjectAlpha), '0bc5281dbfe9efefe24d7fa06eeb858154857af7498ee4122bbcc8377e0dff18')
  assert.equal(structuralDigest(syntheticProjectBeta), 'ff6b7b5e542c1f0ea74339f82779291a61a669f8ff5e5bc6de5be1f36d158ae6')
  const parsedLegacy = projectSchema.parse(structuredClone(syntheticProjectAlpha))
  assert.equal('engineering' in parsedLegacy, false)
  assert.equal(stableStructuralStringify(parsedLegacy), stableStructuralStringify(syntheticProjectAlpha))
  assert.deepEqual(await verifyEngineeringIntegrity(undefined), [])
  assert.deepEqual(await verifyEngineeringIntegrity(emptyEngineering()), [])
})
