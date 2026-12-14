import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  codeProfileFindings,
  evaluateApplicability,
  evaluateRule,
  evaluateRulePackage,
} from '../shared/rules.ts'

const base = {
  id: 'studio.continuous', packageId: 'studio.electrical', revision: 1, digest: 'a'.repeat(64),
  title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
  inputs: {
    used: { type: 'decimal', unit: 'A', sourceRequired: false },
    limit: { type: 'decimal', unit: 'A', sourceRequired: false },
  },
  applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
  threshold: { output: 'remaining', comparison: 'gte', value: '0' },
  explanation: 'Studio policy, not law or a manufacturer limit.', sourceLocators: [],
  professionalReview: 'none', verification: 'source-checked',
  jurisdiction: null, adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [],
}
const values = (used, limit = '2') => ({
  used: { value: used, unit: 'A', verification: 'source-checked' },
  limit: { value: limit, unit: 'A', verification: 'source-checked' },
})
const rule = (id, overrides = {}) => ({ ...base, id, ...overrides })
const manufacturer = rule('manufacturer.raw', {
  kind: 'manufacturer-constraint',
  title: 'Synthetic raw demand limit',
  inputs: {
    used: { type: 'decimal', unit: 'A', sourceRequired: true },
    limit: { type: 'decimal', unit: 'A', sourceRequired: true },
  },
  threshold: { output: 'used', comparison: 'lte', value: '2' },
  explanation: 'Synthetic manufacturer constraint compares raw demand with its own checked limit.',
  sourceFactIds: ['synthetic-limit'],
})

test('five outcomes and unknown handling are explicit', () => {
  assert.equal(evaluateRule(base, values('1.8')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('1.9')).outcome, 'Fail')
  assert.equal(evaluateRule({ ...base, applicability: { op: 'never' } }, values(null)).outcome, 'Not Applicable')
  assert.equal(evaluateRule(base, values(null)).outcome, 'Insufficient Information')
  assert.equal(evaluateRule({ ...base, applicability: { op: 'eq', path: 'jurisdiction', value: 'Indiana' } }, values('1.8')).outcome, 'Requires Professional Review')
})

test('known failure, conflicts, exceptions, and mandatory review cannot be hidden', () => {
  assert.equal(evaluateRule({ ...base, professionalReview: 'required' }, values('1.9')).outcome, 'Fail')
  assert.equal(evaluateRule({ ...base, professionalReview: 'required' }, values('1.8')).outcome, 'Requires Professional Review')
  const conflict = evaluateRule(base, { ...values('1.8'), limit: { value: '2', unit: 'A', verification: 'conflicting' } })
  assert.equal(conflict.outcome, 'Requires Professional Review')
  assert.ok(conflict.conflicts.some((item) => item.includes('limit')))
  assert.equal(evaluateRule({ ...base, exceptions: [{ description: 'Unresolved exception', resolved: false }] }, values('1.8')).outcome, 'Requires Professional Review')
})

test('applicability is recursive tri-state logic and never treats unknown as false', () => {
  const missing = { op: 'eq', path: 'project.jurisdiction', value: 'Indiana' }
  assert.equal(evaluateApplicability(missing, {}), 'unknown')
  assert.equal(evaluateApplicability(missing, { project: { jurisdiction: 'Indiana' } }), true)
  assert.equal(evaluateApplicability({ op: 'not', arg: missing }, {}), 'unknown')
  assert.equal(evaluateApplicability({ op: 'and', args: [missing, { op: 'never' }] }, {}), false)
  assert.equal(evaluateApplicability({ op: 'and', args: [missing, { op: 'always' }] }, {}), 'unknown')
  assert.equal(evaluateApplicability({ op: 'or', args: [missing, { op: 'always' }] }, {}), true)
  assert.equal(evaluateApplicability({ op: 'or', args: [missing, { op: 'never' }] }, {}), 'unknown')
  assert.equal(evaluateApplicability({ op: 'eq', path: 'amendment', value: null }, { amendment: null }), true)
})

test('raw manufacturer demand and Studio reserve remain separate at exact decimal boundaries', () => {
  assert.equal(evaluateRule(manufacturer, values('1.9')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('1.9')).outcome, 'Fail')
  assert.equal(evaluateRule(manufacturer, values('2')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('1.8')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('1.8000000000000001')).outcome, 'Fail')
  const exact = evaluateRule(base, values('1.8'))
  assert.equal(exact.outputs.remaining, '0')
  assert.equal(exact.outputs.used, '1.8')
  assert.equal(exact.outputs.limit, '2')
  assert.equal(exact.outputs.reserve, '0.2')
  assert.equal(exact.outputs.usable, '1.8')
})

test('a known raw violation and unrelated missing information remain visible together', () => {
  const extended = rule('manufacturer.raw-with-unrelated-field', {
    kind: 'manufacturer-constraint',
    inputs: {
      ...manufacturer.inputs,
      unrelated: { type: 'decimal', unit: 'A', sourceRequired: true },
    },
    threshold: manufacturer.threshold,
    explanation: manufacturer.explanation,
  })
  const finding = evaluateRule(extended, values('2.1'))
  assert.equal(finding.outcome, 'Fail')
  assert.ok(finding.missing.some((item) => item.includes('unrelated')))

  const battery = rule('studio.raw-battery', {
    operation: 'battery-capacity',
    inputs: Object.fromEntries(['standbyA', 'standbyHours', 'alarmA', 'alarmMinutes', 'factor'].map((key) => [key, { type: 'decimal', unit: key.includes('Hours') ? 'h' : key.includes('Minutes') ? 'min' : 'A', sourceRequired: false }])),
    threshold: { output: 'rawAh', comparison: 'lte', value: '4.8' },
  })
  const batteryFinding = evaluateRule(battery, {
    standbyA: { value: '0.2', unit: 'A', verification: 'source-checked' },
    standbyHours: { value: '24', unit: 'h', verification: 'source-checked' },
    alarmA: { value: '0.6', unit: 'A', verification: 'source-checked' },
    alarmMinutes: { value: '10', unit: 'min', verification: 'source-checked' },
    factor: { value: null, unit: 'A', verification: 'incomplete' },
  })
  assert.equal(batteryFinding.outcome, 'Fail')
  assert.equal(batteryFinding.outputs.rawAh, '4.9')
  assert.ok(batteryFinding.missing.some((item) => item.includes('factor')))
})

test('invalid units, explicit zero, and unsupported operation versions are distinct', () => {
  const invalid = evaluateRule(base, { ...values('0'), used: { value: '0', unit: 'V', verification: 'source-checked' } })
  assert.equal(invalid.outcome, 'Insufficient Information')
  assert.equal(invalid.code, 'invalid-input')
  assert.ok(invalid.missing.some((item) => item.includes('used')))
  assert.equal(evaluateRule(base, values('0')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('0')).outputs.used, '0')
  assert.equal(evaluateRule({ ...base, operationVersion: 999 }, values('1.8')).outcome, 'Requires Professional Review')
  assert.equal(evaluateRule({ ...base, operationVersion: 999 }, values('1.8')).code, 'unsupported-operation-version')
  assert.equal(evaluateRule({ ...base, operation: 'downloaded-expression' }, values('1.8')).outcome, 'Requires Professional Review')
})

test('hand-authored continuous fixture agrees with the evaluator without generating its expectation', () => {
  const fixture = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))
    .find((candidate) => candidate.fixtureId === 'continuous-hand-derived-example')
  const finding = evaluateRule(base, values('1.5'))
  assert.deepEqual(finding, fixture.expectedFindings[0])
  assert.deepEqual(evaluateRule(base, values('1.5')), finding)
})

test('package results retain all five outcome counts and separate rule records', () => {
  const evaluated = evaluateRulePackage({
    definitions: [
      rule('manufacturer.pass', { ...manufacturer, id: 'manufacturer.pass', threshold: { output: 'used', comparison: 'lte', value: '2' } }),
      rule('studio.fail'),
      rule('studio.not-applicable', { applicability: { op: 'never' } }),
      rule('studio.missing', {
        operation: 'battery-capacity',
        inputs: { standbyA: { type: 'decimal', unit: 'A', sourceRequired: false } },
        threshold: { output: 'rawAh', comparison: 'gte', value: '0' },
      }),
      rule('studio.review', { professionalReview: 'required', threshold: { output: 'remaining', comparison: 'gte', value: '-1' } }),
    ],
    inputs: values('1.9'),
    sourceFacts: [],
  })
  assert.deepEqual(evaluated.counts, {
    Pass: 1,
    Fail: 1,
    'Not Applicable': 1,
    'Insufficient Information': 1,
    'Requires Professional Review': 1,
  })
  assert.deepEqual(evaluated.findings.map((finding) => [finding.ruleId, finding.outcome]), [
    ['manufacturer.pass', 'Pass'],
    ['studio.fail', 'Fail'],
    ['studio.not-applicable', 'Not Applicable'],
    ['studio.missing', 'Insufficient Information'],
    ['studio.review', 'Requires Professional Review'],
  ])
  assert.equal(evaluated.outputs['manufacturer.pass.used'], '1.9')
  assert.equal(evaluated.outputs['studio.fail.remaining'], '-0.1')
  assert.deepEqual(evaluateRulePackage({
    definitions: [base], inputs: values('1.5'), sourceFacts: [],
  }).outputs, evaluateRule(base, values('1.5')).outputs)
})

test('package source snapshots cannot be replaced by a different fact value', () => {
  const sourced = {
    ...values('1.8'),
    used: { value: '1.8', unit: 'A', verification: 'source-checked', factId: 'synthetic-used' },
  }
  const sourceFacts = [{
    id: 'synthetic-used', revision: 3, value: '1.9', unit: 'A', verification: 'source-checked',
  }]
  const evaluated = evaluateRulePackage({ definitions: [base], inputs: sourced, sourceFacts })
  assert.equal(evaluated.findings[0].outcome, 'Requires Professional Review')
  assert.equal(evaluated.findings[0].code, 'source-fact-conflict')
  assert.ok(evaluated.findings[0].conflicts.some((item) => item.includes('synthetic-used')))
})

test('unresolved Indiana profile creates explicit gaps, never a substantive code rule', () => {
  const findings = codeProfileFindings({ jurisdiction: 'Indiana', projectDate: '2026-12-13', adoptedEdition: null, amendments: [], effectiveDates: [], evidence: [], verification: 'unverified' })
  assert.deepEqual(findings.map((finding) => finding.code), [
    'code-profile-adoption-unresolved',
    'code-profile-lawful-source-unresolved',
    'code-profile-professional-mapping-unresolved',
  ])
  assert.ok(findings.every((finding) => finding.outcome === 'Requires Professional Review'))
  assert.ok(findings.every((finding) => !finding.message?.includes('NFPA 72 requires') && !finding.explanation.includes('NFPA 72 requires')))
  assert.deepEqual(codeProfileFindings({
    jurisdiction: 'Synthetic jurisdiction', projectDate: '2026-12-13', adoptedEdition: 'Synthetic adopted edition',
    amendments: [], effectiveDates: ['2026-12-13'], evidence: ['Lawful synthetic adoption record'], verification: 'engineering-reviewed',
  }), [])
})
