import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { radialNacDrop } from '../shared/electrical.ts'

const fixtures = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))

// These literals are hand-derived independently of the implementation and fixture expectations:
// Rloop = 2 * 100 * 8 / 1000 = 1.6 ohm; drop = Rloop * mA / 1000.
const cases = [
  {
    fixtureId: 'm7-radial-four-appliance-hs-15-derived',
    loadmA: '280',
    expected: {
      oneWayFt: '100', loopOhms: '1.6', dropV: '0.448', endV: '23.552', marginV: '7.552',
    },
  },
  {
    fixtureId: 'm7-radial-four-appliance-hs-30-derived',
    loadmA: '344',
    expected: {
      oneWayFt: '100', loopOhms: '1.6', dropV: '0.5504', endV: '23.4496', marginV: '7.4496',
    },
  },
  {
    fixtureId: 'm7-radial-four-appliance-p2rled-15-published',
    loadmA: '140',
    expected: {
      oneWayFt: '100', loopOhms: '1.6', dropV: '0.224', endV: '23.776', marginV: '7.776',
    },
  },
  {
    fixtureId: 'm7-radial-four-appliance-p2rled-30-published',
    loadmA: '152',
    expected: {
      oneWayFt: '100', loopOhms: '1.6', dropV: '0.2432', endV: '23.7568', marginV: '7.7568',
    },
  },
]

for (const { fixtureId, loadmA, expected } of cases) {
  test(`${fixtureId} matches the independent four-appliance arithmetic`, () => {
    const fixture = fixtures.find((candidate) => candidate.fixtureId === fixtureId)
    assert.ok(fixture, `Missing ${fixtureId}`)
    assert.deepEqual(fixture.inputs, {
      planFt: '100',
      extraFt: '0',
      ohmsPer1000Ft: '8',
      loadmA,
      sourceV: '24',
      minimumV: '16',
      radialConfirmed: true,
      assignmentsResolved: true,
    })
    assert.deepEqual(fixture.expected, expected)
    assert.deepEqual(fixture.reviewer, { identity: null, status: 'Pending', reviewedAt: null })
    assert.ok(fixture.derivation.includes('Rloop = 2 × 100 × 8 / 1000 = 1.6 Ω'))
    assert.ok(fixture.limitations.some((limitation) => /Arithmetic characterization only/.test(limitation)))

    const result = radialNacDrop(fixture.inputs)
    assert.equal(result.formulaId, 'radial-nac-drop@1')
    assert.deepEqual(result.findings, [])
    assert.deepEqual(result.values, expected)
  })
}
