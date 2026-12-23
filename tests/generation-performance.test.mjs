import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { extractVectorPage } from '../server/vectorPlanSource.ts'
import { detectRooms } from '../shared/roomDetection.ts'
import { buildGenerationCandidate } from '../shared/generation.ts'
import { syntheticGenerationCandidateInput } from './fixtures/generation-acceptance.mjs'
import { onePageVectorPdf } from './fixtures/vectorDocuments.mjs'

test('cold public extraction retains 500 paths and 150 labels within two seconds', async (t) => {
  const { syntheticVectorDocument } = await import('./fixtures/vectorDocuments.mjs')
  const input = syntheticVectorDocument()
  const started = performance.now()
  const result = await extractVectorPage(input)
  const ms = performance.now() - started
  t.diagnostic('Cold Node PDF.js extraction ' + ms.toFixed(1) + ' ms, ' + result.serializedBytes + ' bytes')
  assert.equal(result.paths.length, 500)
  assert.equal(result.text.length, 150)
  assert.ok(ms <= 2000, 'Cold extraction exceeded two seconds')
})

test('a clipping rectangle terminated by endPath is not a painted wall', async () => {
  const bytes = onePageVectorPdf({
    widthPt: 400,
    heightPt: 400,
    operators: '0 0 400 400 re W n\n20 20 m 120 120 l S',
  })
  const result = await extractVectorPage({
    bytes,
    sourceId: crypto.randomUUID(),
    filename: 'clip.pdf',
    page: 1,
  })
  assert.equal(result.paths.length, 1)
  assert.equal(result.paths[0].paint, 'stroke')
})

test('partial and nonrectangular clips cannot turn invisible paths into detected rooms', async () => {
  for (const clip of ['0 0 50 50 re W n', '0 0 m 400 0 l 0 400 l h W* n']) {
    const bytes = onePageVectorPdf({
      widthPt: 400, heightPt: 400, operators: clip + '\n100 100 200 200 re S',
    })
    await assert.rejects(
      extractVectorPage({ bytes, sourceId: crypto.randomUUID(), filename: 'hidden.pdf', page: 1 }),
      /unsupported clipping/i,
    )
  }
})

test('a page boundary cannot turn off-page geometry into a visible room', async () => {
  for (const clip of ['', '0 0 400 400 re W n']) {
    for (const rectangle of ['450 450 50 50 re S', '350 350 100 100 re S']) {
      const bytes = onePageVectorPdf({ widthPt: 400, heightPt: 400, operators: clip + '\n' + rectangle })
      const extraction = await extractVectorPage({
        bytes, sourceId: crypto.randomUUID(), filename: 'outside.pdf', page: 1,
      })
      await assert.rejects(detectRooms(extraction), /outside the visible page/i)
    }
  }
})

test('production source contains no owner plan names, identifiers, hashes or test imports', async () => {
  const { assertProductionHasNoOwnerFixtures, loadOwnerSamples } = await import('./fixtures/ownerSamples.mjs')
  const files = ['src', 'server', 'shared', 'public'].flatMap((dir) =>
    readdirSync(dir, { recursive: true })
      .filter((f) => /\.(?:html|[cm]?[jt]sx?|css|json|svg)$/i.test(f))
      .map((f) => ({ path: join(dir, f), text: readFileSync(join(dir, f), 'utf8') })),
  )
  assert.ok(files.length > 50)
  for (const text of [
    'e104',
    'Fa-5',
    "import '../../tests/fixtures/synthetic-reference-index.mjs'",
    "import('../tests/owner-plan-comparison.mjs')",
  ]) {
    assert.throws(() => assertProductionHasNoOwnerFixtures([{ path: 'fake.ts', text }]), /fake.ts/)
  }
  await assert.rejects(loadOwnerSamples({}), /STUDIO_OWNER_SAMPLE_DIR/)
  assertProductionHasNoOwnerFixtures(files)
})

test('two dimensioned synthetic plans retain exact semantics across translation, scale, rotation and relabelling', async (t) => {
  const { independentPlans } = await import('./fixtures/vectorDocuments.mjs')
  for (const plan of independentPlans()) {
    let original
    for (const variant of plan.variants) {
      const { input, evidence } = await syntheticGenerationCandidateInput({ drawing: variant })
      const { record, candidate } = await buildGenerationCandidate({ ...input, evidence })
      const devices = candidate.floors[0].devices
      const nac = record.routes.filter((route) => route.kind === 'NAC')
      const where = plan.label + ' ' + variant.name
      assert.deepEqual(devices.map((d) => d.kind).sort(), ['HS', 'P'], where)
      assert.deepEqual(devices.find((d) => d.kind === 'P').at, variant.panel, where)
      const pointsPerFoot = variant.name === 'scaled' ? 32 : 40
      const horn = { x: (variant.left + variant.right) / 2, y: variant.top + pointsPerFoot / 2 }
      assert.deepEqual(devices.find((d) => d.kind === 'HS').at, horn, where)
      assert.deepEqual(
        record.request.scale.planFeetPerPdfPoint,
        { numerator: '1', denominator: String(pointsPerFoot) },
        where,
      )
      assert.equal(nac.length, 1, where)
      // Exact glyph offsets in hundredths of a point. The orthogonal
      // path between facing anchors has no backtracking.
      const span = (horn.x - variant.panel.x + variant.panel.y - horn.y) * 100 - 1869 - 1000
      assert.equal(nac[0].exactLengthFeet, String(span / (100 * pointsPerFoot)), where)
      assert.equal(nac[0].orderedVertices[0].y, nac[0].orderedVertices[1].y, where)
      assert.equal(nac[0].orderedVertices.at(-1).y, nac[0].orderedVertices.at(-2).y, where)
      assert.deepEqual(nac[0].targetDeviceIds, [devices.find((d) => d.kind === 'HS').id], where)
      assert.deepEqual(nac[0].sourceDeviceIds, [devices.find((d) => d.kind === 'P').id], where)
      assert.equal(record.electrical.routes[nac[0].routeId].selectedDeviceContributionMa, '61', where)
      assert.equal(record.electrical.calculation.standby, 22, where)
      assert.equal(record.electrical.calculation.alarm, 24, where)
      assert.equal(
        record.request.review.rooms.filter(
          (r) => r.state === 'confirmed' && r.type === 'office' && r.displayLabel === variant.label,
        ).length,
        1,
        where,
      )
      assert.deepEqual(record.electrical.findings, [], where)
      assert.equal(record.complete, false)
      assert.deepEqual(
        record.findings.map((f) => f.code),
        ['room-review-unresolved'],
      )
      const ids = [record.generationId, ...devices.map((d) => d.id), ...record.routes.map((r) => r.routeId)]
      if (original)
        assert.ok(
          ids.every((id) => !original.includes(id)),
          where,
        )
      else original = ids
      t.diagnostic(where)
    }
  }
})
