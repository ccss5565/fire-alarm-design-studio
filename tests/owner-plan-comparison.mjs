import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { loadOwnerSamples } from './fixtures/ownerSamples.mjs'
import { referenceEquipmentManifest } from './fixtures/reference-equipment.mjs'
import { referenceTargetIndexSchema } from '../shared/referenceComparison.ts'
import { contentDigest } from '../shared/canonical.ts'
import { extractVectorPage } from '../server/vectorPlanSource.ts'
import { proposePlanScale } from '../shared/planScale.ts'

test('exact owner comparison prerequisites', async (t) => {
  const samples = await loadOwnerSamples()
  await t.test('source scale', async () => {
    const start = performance.now()
    try {
      const extraction = await extractVectorPage({
        bytes: new Uint8Array(samples.source),
        sourceId: crypto.randomUUID(),
        filename: 'source-electrical.pdf',
        page: 1,
      })
      assert.equal(extraction.source.sha256, samples.sourceSha256)
      const proposal = await proposePlanScale({
        extraction,
        titleHints: extraction.text.map((row) => row.text),
      })
      assert.ok(proposal.selectedDimensionId, 'Resolve the exterior dimension before comparison.')
    } finally {
      t.diagnostic('Source analysis attempt in ms ' + (performance.now() - start).toFixed(1))
    }
  })
  await t.test('independent reference observations', async () => {
    const bytes = await readFile(join(samples.directory, 'reference-target-index.json'), 'utf8').catch(
      (error) => {
        if (error.code === 'ENOENT')
          throw Error(
            'Supply independently reviewed reference-target-index.json for PDF page 5 in the private sample directory.',
          )
        throw error
      },
    )
    const target = referenceTargetIndexSchema.parse(JSON.parse(bytes))
    assert.equal(target.digest, await contentDigest(target))
    assert.equal(target.sourceSha256, samples.targetSha256)
    assert.equal(target.page, 5)
    assert.ok(target.devices.length && target.routes.length && target.landmarks.length)
  })
  await t.test('exact real electrical evidence', () => {
    const manifest = referenceEquipmentManifest()
    assert.ok(manifest.length)
    const missing = manifest.filter((item) => !item.complete)
    assert.equal(
      missing.length,
      0,
      missing.map((item) => item.model + ' — ' + item.blockers.join(' ')).join('\n'),
    )
  })
})
