import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'
import { validateSurveyAcceptance } from '../server/engineering.ts'
import {
  currentSurvey, sealSurveyDevice, sealSurveyPathway, surveyDeviceRecordSchema,
  surveyDigest, surveyKinds, surveyPathwayRecordSchema, verifySurveyIntegrity,
} from '../shared/survey.ts'
import { symbols, projectSchema } from '../shared/design.ts'
import { buildSurveyAcceptance } from '../shared/surveyAcceptance.ts'
import { surveyDeviceRecord, surveyPathwayRecord, surveyProject } from './fixtures/survey.mjs'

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

test('projects parse with or without a survey section; malformed sections are rejected', async () => {
  const project = surveyProject()
  assert.equal(projectSchema.safeParse(project).success, true)
  const withSurvey = {
    ...project,
    survey: { devices: [await sealSurveyDevice(surveyDeviceRecord())], pathways: [] },
  }
  assert.equal(projectSchema.safeParse(withSurvey).success, true)
  assert.equal(
    projectSchema.safeParse({ ...project, survey: { devices: [{}], pathways: [] } }).success,
    false,
  )
})

test('buildSurveyAcceptance appends sealed records and a matching intent digest', async () => {
  const project = surveyProject()
  const device = surveyDeviceRecord({ baseRevision: 1 })
  const pathway = surveyPathwayRecord({ baseRevision: 1 })
  const built = await buildSurveyAcceptance(project, 1, { devices: [device], pathways: [pathway] })
  assert.equal(built.project.survey.devices.length, 1)
  assert.equal(built.project.survey.pathways.length, 1)
  assert.equal(built.project.survey.devices[0].digest, independentDigest(device))
  assert.equal(built.intent.baseRevision, 1)
  assert.equal(built.intent.surveyDigest, await surveyDigest(built.project.survey))
  // Original project untouched (no input mutation).
  assert.equal(project.survey, undefined)
  // A superseding record appends and keeps history.
  const moved = surveyDeviceRecord({
    recordId: randomUUID(), status: 'demolished',
    supersedes: device.recordId, baseRevision: 2,
  })
  const second = await buildSurveyAcceptance(built.project, 2, { devices: [moved] })
  assert.equal(second.project.survey.devices.length, 2)
  assert.equal(currentSurvey(second.project.survey).devices[0].content.status, 'demolished')
})

test('buildSurveyAcceptance rejects bad bases, empty additions, unknown floors and supersedes', async () => {
  const project = surveyProject()
  const record = surveyDeviceRecord({ baseRevision: 1 })
  await assert.rejects(() => buildSurveyAcceptance(project, 0, { devices: [record] }), /positive base revision/)
  await assert.rejects(() => buildSurveyAcceptance(project, 1, {}), /at least one record/)
  await assert.rejects(
    () => buildSurveyAcceptance(project, 1, { devices: [surveyDeviceRecord({ floorId: randomUUID(), baseRevision: 1 })] }),
    /floor is not present/,
  )
  await assert.rejects(
    () => buildSurveyAcceptance(project, 1, { devices: [surveyDeviceRecord({ supersedes: randomUUID(), baseRevision: 1 })] }),
    /supersedes a record that is not in the project/,
  )
  await assert.rejects(
    () => buildSurveyAcceptance(project, 2, { devices: [record] }),
    /base revision does not match/,
  )
})

const stubCatalog = {
  getPackage: () => { throw new Error('unavailable') },
  listAttestations: () => [],
}

async function acceptedFixture(revision = 1) {
  const base = surveyProject()
  const record = surveyDeviceRecord({ baseRevision: revision, capturedBy: 'fixture-actor' })
  const built = await buildSurveyAcceptance(base, revision, { devices: [record] })
  return { base, record, built }
}

test('validateSurveyAcceptance accepts an exact appended capture and rejects every drift', async () => {
  const { base, built } = await acceptedFixture()
  await validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1)

  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 0),
    /positive existing-project revision/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, { ...built.intent, baseRevision: 2 }, stubCatalog, 'fixture-actor', 1),
    /revision-conflict/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, { ...built.intent, surveyDigest: '0'.repeat(64) }, stubCatalog, 'fixture-actor', 1),
    /digest-conflict/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'someone-else', 1),
    /actor is not authoritative/,
  )
  // A change outside the survey section is rejected.
  const drifted = { ...built.project, name: 'Renamed elsewhere' }
  await assert.rejects(
    () => validateSurveyAcceptance(base, drifted, built.intent, stubCatalog, 'fixture-actor', 1),
    /differs from the exact server-derived survey acceptance/,
  )
})

test('validateSurveyAcceptance requires a calibrated floor and a known supersede target', async () => {
  const base = surveyProject()
  base.floors[0].scale = null
  const record = surveyDeviceRecord({ baseRevision: 1, capturedBy: 'fixture-actor' })
  const built = await buildSurveyAcceptance(base, 1, { devices: [record] })
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /calibrated floor/,
  )
  const base2 = surveyProject()
  base2.id = base.id
  base2.floors[0].scale = { ...base2.floors[0].scale, confirmed: false }
  await assert.rejects(
    () => validateSurveyAcceptance(base2, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /calibrated floor/,
  )
})

test('validateSurveyAcceptance checks catalog model links against the exact installed package', async () => {
  const base = surveyProject()
  const record = surveyDeviceRecord({
    baseRevision: 1,
    capturedBy: 'fixture-actor',
    catalogModel: {
      package: { packageId: 'test.equipment', revision: 1, digest: 'f'.repeat(64) },
      modelId: 'test-hs-a',
      modelRevision: 1,
    },
  })
  const built = await buildSurveyAcceptance(base, 1, { devices: [record] })
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /source-unavailable/,
  )
})

test('the save API applies a survey intent, rejects intent-less survey edits and command mixing', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-survey-'))
  const api = await start(0, join(dir, 'projects.sqlite'))
  t.after(async () => {
    await api.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const fetch = await signedIn(api)
  const actor = (await (await fetch(api.url + '/api/v1/session')).json()).user.id
  const editor = randomUUID()
  const put = (revision, project, extra = {}) =>
    fetch(api.url + '/api/v1/projects/' + project.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin: api.url, 'x-studio-editor': editor },
      body: JSON.stringify({ revision, project, ...extra }),
    })

  const project = surveyProject()
  assert.equal((await put(0, project)).status, 200)
  const lock = await fetch(api.url + '/api/v1/projects/' + project.id + '/lease', {
    method: 'POST',
    headers: { origin: api.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lock.status, 200)
  const record = surveyDeviceRecord({ baseRevision: 1, capturedBy: actor })
  const built = await buildSurveyAcceptance(project, 1, { devices: [record] })
  assert.equal((await put(1, built.project, { survey: built.intent })).status, 200)
  const stored = await (await fetch(api.url + '/api/v1/projects/' + project.id)).json()
  assert.equal(stored.revision, 2)
  assert.equal(stored.project.survey.devices.length, 1)
  assert.deepEqual(await verifySurveyIntegrity(stored.project.survey), [])

  // Intent-less survey change is rejected and nothing persists.
  const sneaked = {
    ...stored.project,
    survey: { devices: [], pathways: stored.project.survey.pathways },
  }
  const rejected = await put(2, sneaked)
  assert.equal(rejected.status, 400)
  const after = await (await fetch(api.url + '/api/v1/projects/' + project.id)).json()
  assert.equal(after.project.survey.devices.length, 1)

  // At most one engineering command per save.
  const mixed = await put(2, stored.project, {
    survey: built.intent,
    placement: {
      decisionId: randomUUID(), proposalId: 'x', baseRevision: 2,
      inputDigest: '0'.repeat(64), decisionDigest: '0'.repeat(64),
    },
  })
  assert.equal(mixed.status, 400)
})
