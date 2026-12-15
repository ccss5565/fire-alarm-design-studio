import test from 'node:test'
import assert from 'node:assert/strict'
import { sealSnapshot } from '../shared/engineering.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { sealedSyntheticCalculationRun } from './fixtures/saved-run.mjs'

test('saved run reproduces without package or PDF access', async () => {
  const { run } = await sealedSyntheticCalculationRun()
  const first = await reproduceCalculationRun(run)
  const second = await reproduceCalculationRun(run)
  assert.equal(first.outputs.remaining, '0.3')
  assert.equal(first.findings.length, 1)
  assert.equal(first.findings[0].outcome, 'Pass')
  assert.deepEqual(first.outputs, run.content.outputs)
  assert.deepEqual(first.findings, run.content.findings)
  assert.deepEqual(second.outputs, first.outputs)
  assert.deepEqual(second.findings, first.findings)
  assert.equal(first.findings.some((finding) => finding.code === 'catalog-read'), false)
  assert.deepEqual(run.content.assumptions, ['Synthetic arithmetic only'])
})

test('digest corruption and unsupported operation versions block passing', async () => {
  const { run } = await sealedSyntheticCalculationRun()
  const corrupt = {
    ...run,
    content: {
      ...run.content,
      inputs: { ...run.content.inputs, used: { ...run.content.inputs.used, value: '999' } },
    },
  }
  const integrity = await reproduceCalculationRun(corrupt)
  assert.ok(integrity.findings.some((finding) => finding.code === 'snapshot-digest-mismatch'))
  assert.deepEqual(integrity.outputs, {})
  assert.ok(!integrity.findings.some((finding) => finding.outcome === 'Pass'))

  const unsupported = await sealSnapshot({
    ...run.content,
    ruleDefinitions: run.content.ruleDefinitions.map((definition) => ({
      ...definition, operationVersion: 999,
    })),
  })
  const rejected = await reproduceCalculationRun(unsupported)
  assert.ok(rejected.findings.some((finding) => finding.code === 'unsupported-operation-version'))
  assert.ok(rejected.findings.some((finding) => finding.outcome === 'Requires Professional Review'))
  assert.deepEqual(rejected.outputs, {})
})

test('a resealed but different saved result reports replay mismatch without passing', async () => {
  const { run } = await sealedSyntheticCalculationRun()
  const changed = await sealSnapshot({
    ...run.content,
    outputs: { ...run.content.outputs, remaining: '999' },
  })
  const replayed = await reproduceCalculationRun(changed)
  assert.ok(replayed.findings.some((finding) => finding.code === 'replay-mismatch'))
  assert.deepEqual(replayed.outputs, {})
  assert.ok(!replayed.findings.some((finding) => finding.outcome === 'Pass'))
})


test('device breakdown remains outside the sealed scalar operation union and replay output', async () => {
  const { run } = await sealedSyntheticCalculationRun()
  assert.deepEqual(run.content.context.operationVersions, ['continuous-capacity@1'])
  assert.equal(run.content.formulaIds.includes('radial-nac-device-drop@1'), false)
  const replay = await reproduceCalculationRun(run)
  assert.deepEqual(replay.outputs, run.content.outputs)
  assert.deepEqual(replay.findings, run.content.findings)
  assert.equal(Object.hasOwn(replay.outputs, 'rows'), false)
})
