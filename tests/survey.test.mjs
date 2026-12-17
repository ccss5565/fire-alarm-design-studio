import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import {
  currentSurvey, sealSurveyDevice, sealSurveyPathway, surveyDeviceRecordSchema,
  surveyDigest, surveyKinds, surveyPathwayRecordSchema, verifySurveyIntegrity,
} from '../shared/survey.ts'
import { symbols } from '../shared/design.ts'
import { surveyDeviceRecord, surveyPathwayRecord } from './fixtures/survey.mjs'

// Independent canonicalizer: sorted keys, JSON string values, no production imports.
function independentCanonical(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return '[' + value.map(independentCanonical).join(',') + ']'
  if (typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .map((key) => JSON.stringify(key) + ':' + independentCanonical(value[key])).join(',') + '}'
  }
  return JSON.stringify(value)
}
function independentDigest(content) {
  return createHash('sha256')
    .update(Buffer.from(independentCanonical({ content }), 'utf8')).digest('hex')
}

test('survey kind vocabulary matches the design device symbols', () => {
  assert.deepEqual([...surveyKinds].sort(), Object.keys(symbols).sort())
})

test('survey records reject unknown confidence, status, extra keys and bad required fields', () => {
  for (const bad of [
    { confidence: 'guessed' }, { status: 'missing' }, { extra: true },
    { recordId: 'not-a-uuid' }, { baseRevision: 0 }, { capturedBy: '  ' },
    { kind: 'X' }, { supersedes: 'not-a-uuid' },
  ]) {
    assert.equal(surveyDeviceRecordSchema.safeParse(surveyDeviceRecord(bad)).success, false)
  }
  for (const bad of [
    { status: 'relocated' }, { points: [{ x: '1', y: '1' }] }, { label: '' },
  ]) {
    assert.equal(surveyPathwayRecordSchema.safeParse(surveyPathwayRecord(bad)).success, false)
  }
})

test('sealed survey envelopes verify and match an independent digest; tampering is found', async () => {
  const record = surveyDeviceRecord()
  const envelope = await sealSurveyDevice(record)
  assert.equal(envelope.digest, independentDigest(record))
  const pathway = await sealSurveyPathway(surveyPathwayRecord())
  assert.equal(pathway.digest, independentDigest(pathway.content))
  const section = { devices: [envelope], pathways: [pathway] }
  assert.deepEqual(await verifySurveyIntegrity(section), [])
  assert.deepEqual(await verifySurveyIntegrity(undefined), [])
  const tampered = { ...envelope, content: { ...envelope.content, model: 'Swapped' } }
  const findings = await verifySurveyIntegrity({ devices: [tampered], pathways: [] })
  assert.equal(findings.length, 1)
  assert.equal(findings[0].code, 'snapshot-digest-mismatch')
})

test('survey section digest covers the whole parsed section', async () => {
  const section = {
    devices: [await sealSurveyDevice(surveyDeviceRecord())],
    pathways: [],
  }
  assert.match(await surveyDigest(section), /^[a-f0-9]{64}$/)
})

test('currentSurvey reduces supersede chains latest-per-ID and rejects bad chains', async () => {
  const original = await sealSurveyDevice(surveyDeviceRecord())
  const relocated = await sealSurveyDevice(surveyDeviceRecord({
    recordId: randomUUID(), status: 'relocated', supersedes: original.content.recordId,
    capturedAt: '2026-12-17T01:00:00.000Z',
  }))
  const section = { devices: [original, relocated], pathways: [] }
  const current = currentSurvey(section)
  assert.equal(current.devices.length, 1)
  assert.equal(current.devices[0].content.status, 'relocated')
  assert.equal(current.devices[0].content.recordId, relocated.content.recordId)

  const unknown = await sealSurveyDevice(surveyDeviceRecord({ supersedes: randomUUID() }))
  assert.throws(() => currentSurvey({ devices: [original, unknown], pathways: [] }), /unknown record/)
  const dupA = await sealSurveyDevice(surveyDeviceRecord({ supersedes: original.content.recordId }))
  assert.throws(() => currentSurvey({ devices: [original, relocated, dupA], pathways: [] }), /more than one/)
  const self = await sealSurveyDevice(surveyDeviceRecord())
  self.content.supersedes = self.content.recordId
  assert.throws(() => currentSurvey({ devices: [self], pathways: [] }), /itself/)
  const loopA = surveyDeviceRecord()
  const loopB = surveyDeviceRecord({ supersedes: loopA.recordId })
  loopA.supersedes = loopB.recordId
  const sealedA = await sealSurveyDevice(loopA)
  const sealedB = await sealSurveyDevice(loopB)
  assert.throws(() => currentSurvey({ devices: [sealedA, sealedB], pathways: [] }), /cycles/)
  const findings = await verifySurveyIntegrity({ devices: [sealedA, sealedB], pathways: [] })
  assert.equal(findings.length, 1)
  assert.equal(findings[0].code, 'survey-chain-invalid')
})
