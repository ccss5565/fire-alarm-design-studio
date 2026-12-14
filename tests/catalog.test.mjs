import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import {
  catalogPackageSchema,
  factDraftSchema,
  factSchema,
  packagePinSchema,
  reviseFact,
  sourceDocumentSchema,
  sourceLocatorSchema,
  summarizeVerification,
} from '../shared/catalog.ts'
import {
  syntheticFact,
  syntheticPackage,
  syntheticPin,
  syntheticSource,
} from './fixtures/catalog.mjs'

const locator = (overrides = {}) => ({
  pageLabel: '2',
  pdfPageIndex: 2,
  section: null,
  table: 'Current',
  figure: null,
  row: 'Model A',
  column: '15 cd',
  note: null,
  ...overrides,
})

test('RFC 8785 vector and independent SHA-256 digest are exact', async () => {
  const value = { number: 1, literal: '€' }
  const vector = '{"literal":"€","number":1}'
  assert.equal(canonicalize(value), vector)
  assert.equal(
    await contentDigest(value),
    '09c03bcd3882a53c9dff4dd35dae9ca7f2ec480c8652b79ad2830509f5576f4d',
  )
})

test('content digests exclude only the top-level digest and preserve nested changes', async () => {
  const a = {
    revision: 1,
    decimal: '6.468',
    nested: { digest: 'retained', b: 2, a: 1 },
    digest: 'old',
  }
  const b = {
    nested: { a: 1, b: 2, digest: 'retained' },
    decimal: '6.468',
    revision: 1,
    digest: 'different',
  }
  assert.notEqual(canonicalize(a), canonicalize(b))
  assert.equal(await contentDigest(a), await contentDigest(b))
  assert.notEqual(
    await contentDigest(a),
    await contentDigest({ ...a, nested: { ...a.nested, digest: 'changed' } }),
  )
  assert.match(await contentDigest(a), /^[a-f0-9]{64}$/)
  await assert.rejects(contentDigest([]), /record/)
  await assert.rejects(contentDigest(null), /record/)
})

test('canonicalization rejects lossy numbers and unsupported values', () => {
  assert.equal(canonicalize({ zero: 0, negative: -1, null: null, yes: true }), '{"negative":-1,"null":null,"yes":true,"zero":0}')
  for (const invalid of [0.1, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => canonicalize({ invalid }), /safe integer|decimal string/)
  }
  assert.throws(() => canonicalize({ invalid: undefined }), /undefined/)
  assert.throws(() => canonicalize([undefined]), /undefined/)
  assert.throws(() => canonicalize('\uD800'), /well-formed/)
  assert.throws(() => canonicalize({ '\uD800': 1 }), /well-formed/)
  assert.throws(() => canonicalize(1n), /Unsupported/)
  assert.throws(() => canonicalize(() => true), /Unsupported/)
})

test('verification precedence exposes conflicts, missing data, and exact review scope', () => {
  assert.equal(summarizeVerification([], true), 'incomplete')
  assert.equal(summarizeVerification(['source-checked', 'conflicting', 'incomplete'], true), 'conflicting')
  assert.equal(summarizeVerification(['source-checked', 'incomplete'], true), 'incomplete')
  assert.equal(summarizeVerification(['source-checked', 'unverified'], true), 'unverified')
  assert.equal(summarizeVerification(['source-checked', 'engineering-reviewed'], true), 'engineering-reviewed')
  assert.equal(summarizeVerification(['engineering-reviewed'], false), 'source-checked')
  assert.equal(summarizeVerification(['source-checked'], false), 'source-checked')
})

test('engineering edits invalidate verification without mutating the original fact', () => {
  const fact = factSchema.parse(syntheticFact({ id: 'synthetic-fact', subjectId: 'synthetic-model' }))
  const note = reviseFact(fact, { reviewNote: 'Second read' })
  assert.equal(note.verification, 'source-checked')
  assert.equal(note.revision, 2)
  assert.deepEqual(note.supersedes, { id: fact.id, revision: 1 })

  for (const patch of [
    { value: '0.600' },
    { source: { documentId: 'synthetic-doc', revision: 'B', digest: 'b'.repeat(64) } },
    { subjectId: 'another-model' },
    { fieldPath: 'standbyCurrent' },
    { unit: 'mA' },
    { conditions: { waveform: 'fwr', candela: '15' } },
    { locator: locator({ row: 'Model B' }) },
    { applicability: ['Another model'] },
    { exceptions: ['Synthetic exception'] },
    { unresolvedQuestions: ['Synthetic question'] },
    { extraction: 'structured-extraction' },
  ]) {
    const changed = reviseFact(fact, patch)
    assert.equal(changed.verification, 'unverified')
    assert.equal(changed.verifier, null)
    assert.equal(changed.verifiedAt, null)
    assert.equal(changed.revision, 2)
  }

  assert.equal(reviseFact(fact, { value: null }).verification, 'incomplete')
  assert.equal(reviseFact(fact, { locator: null }).verification, 'incomplete')
  assert.equal(reviseFact(fact, { conditions: null }).verification, 'incomplete')
  assert.equal(fact.value, '0.500')
  assert.equal(fact.revision, 1)
  assert.equal(fact.verification, 'source-checked')
  assert.throws(() => reviseFact(fact, { verification: 'source-checked' }), /allowlist|Unknown|unrecognized/i)
  assert.throws(() => reviseFact(fact, { unexpected: true }), /allowlist|Unknown|unrecognized/i)
})

test('a note revision retains source checking but not professional review', () => {
  const reviewed = syntheticFact({ verification: 'engineering-reviewed' })
  const revised = reviseFact(reviewed, { reviewNote: 'Editorial note only' })
  assert.equal(revised.verification, 'source-checked')
  assert.equal(revised.verifier, 'Reviewer A')
  assert.equal(revised.verifiedAt, '2026-12-13T00:00:00.000Z')
})

test('fact contracts distinguish null, zero, invalid decimals, and incomplete drafts', () => {
  assert.equal(factSchema.parse(syntheticFact({ value: '0' })).value, '0')
  const missing = syntheticFact({ value: null, verification: 'incomplete', verifier: null, verifiedAt: null })
  assert.equal(factSchema.parse(missing).value, null)
  assert.throws(() => factSchema.parse({ ...missing, verification: 'source-checked' }))
  assert.throws(() => factSchema.parse({ ...missing, verification: 'unverified' }))

  for (const value of ['', 'NaN', '-0.1', '01', '.5', '1.', 0.1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => factSchema.parse(syntheticFact({ value })))
  }
  assert.throws(() => factSchema.parse({ ...syntheticFact(), unknown: true }))
  assert.throws(() => factSchema.parse(syntheticFact({ locator: null })))

  const draft = factDraftSchema.parse({
    ...syntheticFact(),
    subjectId: null,
    fieldPath: null,
    value: null,
    unit: null,
    conditions: null,
    source: null,
    locator: null,
    verification: 'incomplete',
    verifier: null,
    verifiedAt: null,
  })
  assert.equal(draft.locator, null)
  assert.equal(draft.value, null)
})

test('incomplete drafts normalize omitted required evidence to null', () => {
  const input = syntheticFact({ verification: 'incomplete', verifier: null, verifiedAt: null })
  for (const key of ['subjectId', 'fieldPath', 'value', 'unit', 'conditions', 'source', 'locator', 'verifier', 'verifiedAt']) {
    delete input[key]
  }
  const draft = factDraftSchema.parse(input)
  for (const key of ['subjectId', 'fieldPath', 'value', 'unit', 'conditions', 'source', 'locator', 'verifier', 'verifiedAt']) {
    assert.equal(draft[key], null, key)
  }
})

test('source locations need a real pinpoint, not only row and column', () => {
  assert.throws(() => sourceLocatorSchema.parse(locator({
    pageLabel: null,
    pdfPageIndex: null,
    section: null,
    table: null,
    figure: null,
    note: null,
  })))
  assert.throws(() => sourceLocatorSchema.parse(locator({ pageLabel: '   ', pdfPageIndex: null })))
  assert.throws(() => sourceLocatorSchema.parse(locator({ pageLabel: null, pdfPageIndex: null, table: null, row: 'A', column: 'B' })))
  assert.equal(sourceLocatorSchema.parse(locator({ pageLabel: '102', pdfPageIndex: 102 })).pdfPageIndex, 102)
  assert.equal(sourceLocatorSchema.parse(locator({ pageLabel: null, pdfPageIndex: null, table: 'Ratings' })).table, 'Ratings')
})

test('source contracts preserve original metadata without requiring an attachment', () => {
  const source = sourceDocumentSchema.parse(syntheticSource({ attachmentId: null }))
  assert.equal(source.originalSha256, 'c'.repeat(64))
  assert.equal(source.byteCount, 100)
  assert.equal(source.attachmentId, null)
  assert.equal(sourceDocumentSchema.parse(syntheticSource({ attachmentId: 'attachment-1' })).attachmentId, 'attachment-1')
  assert.throws(() => sourceDocumentSchema.parse(syntheticSource({ mediaType: null })))
  assert.throws(() => sourceDocumentSchema.parse(syntheticSource({ originalSha256: null, mediaType: null, byteCount: null, attachmentId: 'attachment-1' })))
  assert.throws(() => sourceDocumentSchema.parse(syntheticSource({ landingUrl: 'http://example.invalid/source' })))
  assert.throws(() => sourceDocumentSchema.parse(syntheticSource({ originalSha256: 'C'.repeat(64) })))
  assert.throws(() => sourceDocumentSchema.parse({ ...syntheticSource(), unknown: true }))
  assert.throws(() => sourceDocumentSchema.parse(syntheticSource({ reviewer: null })))
})

test('package pins and synthetic package envelopes are strict', () => {
  assert.deepEqual(packagePinSchema.parse(syntheticPin()), syntheticPin())
  assert.equal(catalogPackageSchema.parse(syntheticPackage).digest, syntheticPackage.digest)
  for (const packageId of ['', 'Uppercase', '.leading.dot', 'a']) {
    assert.throws(() => packagePinSchema.parse({ ...syntheticPin(), packageId }))
  }
  assert.throws(() => packagePinSchema.parse({ ...syntheticPin(), revision: 0 }))
  assert.throws(() => packagePinSchema.parse({ ...syntheticPin(), digest: 'x'.repeat(64) }))
  assert.throws(() => packagePinSchema.parse({ ...syntheticPin(), extra: true }))
  assert.throws(() => catalogPackageSchema.parse({ ...syntheticPackage, extra: true }))
})
