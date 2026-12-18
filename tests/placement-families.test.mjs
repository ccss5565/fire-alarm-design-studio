import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placementDefinitionSchema, placementOperationSchema } from '../shared/rules.ts'
import { syntheticPlacementDefinition } from './fixtures/placement-rules.mjs'
import { syntheticFact } from './fixtures/catalog.mjs'

const adjacencyRadius = {
  value: '5',
  unit: 'ft',
  fact: syntheticFact({
    id: 'synthetic-adjacency-radius',
    subjectId: 'synthetic.rectangular-room',
    fieldPath: 'adjacencyRadius',
    value: '5',
    unit: 'ft',
  }),
}

test('grid operations require the four spacing constraints and reject adjacencyRadius', async () => {
  const heat = await syntheticPlacementDefinition({ operation: 'rectangular-heat-grid' })
  assert.equal(placementDefinitionSchema.safeParse(heat).success, true)
  const withRadius = await syntheticPlacementDefinition({
    operation: 'rectangular-heat-grid',
    constraints: { ...heat.constraints, adjacencyRadius },
  })
  assert.equal(placementDefinitionSchema.safeParse(withRadius).success, false)
  const missing = await syntheticPlacementDefinition({
    operation: 'rectangular-heat-grid',
    constraints: { spacingU: heat.constraints.spacingU },
  })
  assert.equal(placementDefinitionSchema.safeParse(missing).success, false)
})

test('strobe coverage operations take no constraints; pull station takes adjacencyRadius only', async () => {
  for (const operation of ['wall-strobe-coverage', 'ceiling-strobe-coverage']) {
    const strobe = await syntheticPlacementDefinition({ operation, constraints: {} })
    assert.equal(placementDefinitionSchema.safeParse(strobe).success, true, operation)
  }
  const pull = await syntheticPlacementDefinition({
    operation: 'exit-adjacent-pull-station',
    constraints: { adjacencyRadius },
  })
  assert.equal(placementDefinitionSchema.safeParse(pull).success, true)
  const pullMissing = await syntheticPlacementDefinition({
    operation: 'exit-adjacent-pull-station',
    constraints: {},
  })
  assert.equal(placementDefinitionSchema.safeParse(pullMissing).success, false)
})

test('smoke operation keeps requiring the four constraints (regression)', async () => {
  const smoke = await syntheticPlacementDefinition()
  assert.equal(smoke.operation, 'rectangular-smoke-grid')
  assert.equal(placementDefinitionSchema.safeParse(smoke).success, true)
  assert.deepEqual(placementOperationSchema.options, [
    'rectangular-smoke-grid',
    'rectangular-heat-grid',
    'wall-strobe-coverage',
    'ceiling-strobe-coverage',
    'exit-adjacent-pull-station',
  ])
})
