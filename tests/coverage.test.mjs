import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { coverageSchema } from '../shared/coverage.ts'

const raw = JSON.parse(readFileSync(new URL('../public/coverage.json', import.meta.url), 'utf8'))

test('coverage retains every production family and device target', () => {
  const coverage = coverageSchema.parse(raw)
  assert.equal(coverage.version, 1)
  assert.equal(coverage.panelTargets.length, 14)
  assert.equal(coverage.deviceTargets.length, 11)

  const panels = Object.fromEntries(coverage.panelTargets.map((row) => [row.manufacturer, row.families]))
  assert.deepEqual(panels, {
    Potter: ['IPA Series', 'AFC Series', 'PFC Series'],
    'Fire-Lite': ['ES', 'MS'],
    'Silent Knight': ['6000 series'],
    NOTIFIER: ['INSPIRE', 'ONYX'],
    Edwards: ['EST4', 'EST3', 'iO'],
    Simplex: ['4007ES', '4010ES', '4100ES'],
    Siemens: ['Cerberus PRO', 'Desigo Fire Safety'],
    Bosch: ['FPA', 'FPD'],
    Mircom: ['FX', 'FleX-Net'],
    Kidde: ['VS series'],
    Fike: ['CyberCat'],
    Hochiki: ['FireNET'],
    'Gamewell-FCI': ['E3', 'S3'],
    Honeywell: ['Farenhyt'],
  })
  assert.deepEqual(coverage.deviceTargets.map((row) => row.target), [
    'System Sensor',
    'Eaton Wheelock',
    'Gentex',
    'Potter',
    'Space Age Electronics',
    'Altronix',
    'DMP',
    'AES',
    'Telguard',
    'Napco StarLink',
    'Honeywell CLSS',
  ])
  for (const row of [...coverage.panelTargets, ...coverage.deviceTargets]) {
    assert.equal(row.status, 'research-gap')
    assert.ok(row.missingEvidence.length > 0)
    assert.ok(Array.isArray(row.documentLeads))
    assert.ok(Object.hasOwn(row, 'lastChecked'))
    assert.ok(Object.hasOwn(row, 'reviewer'))
  }
})

test('all five candidates remain disabled research leads', () => {
  const coverage = coverageSchema.parse(raw)
  assert.deepEqual(coverage.candidates.map((row) => [row.id, row.model]), [
    ['potter-ipa-4000', 'IPA-4000'],
    ['potter-pfc-4064', 'PFC-4064'],
    ['fire-lite-es-200x', 'ES-200X'],
    ['silent-knight-6700', '6700'],
    ['potter-hs-24wr', 'HS-24WR'],
  ])
  for (const row of coverage.candidates) {
    assert.equal(row.enabled, false)
    assert.equal(row.gate, 0)
    assert.equal(row.lastChecked, null)
    assert.equal(row.reviewer, null)
    assert.ok(row.missingEvidence.length > 0)
    assert.ok(row.documentLeads.length > 0)
  }
  assert.equal(coverage.candidates.find((row) => row.id === 'silent-knight-6700').lifecycle, 'conflicting')
  assert.equal(coverage.candidates.find((row) => row.id === 'potter-hs-24wr').deviceClass, 'notification-appliance')
})

test('preferred pairing is a research target, not a compatibility claim', () => {
  const coverage = coverageSchema.parse(raw)
  assert.equal(coverage.pairings.length, 1)
  const pairing = coverage.pairings[0]
  assert.equal(pairing.id, 'potter-ipa-4000-hs-24wr')
  assert.equal(pairing.researchTarget, true)
  assert.equal(pairing.compatibilityClaim, false)
  assert.equal(pairing.gate, 0)
  assert.equal(pairing.panelCandidateId, 'potter-ipa-4000')
  assert.equal(pairing.applianceCandidateId, 'potter-hs-24wr')
  assert.ok(pairing.missingEvidence.some((item) => /panel key/i.test(item)))
  assert.ok(pairing.missingEvidence.some((item) => /suffix/i.test(item)))
  assert.equal(pairing.reviewer, null)
})

test('coverage objects reject unknown keys and enabled research rows', () => {
  assert.throws(() => coverageSchema.parse({ ...raw, unexpected: true }))
  assert.throws(() => coverageSchema.parse({
    ...raw,
    candidates: raw.candidates.map((row, index) => index === 0 ? { ...row, enabled: true } : row),
  }))
  assert.throws(() => coverageSchema.parse({
    ...raw,
    panelTargets: raw.panelTargets.map((row, index) => index === 0 ? { ...row, unexpected: true } : row),
  }))
})
