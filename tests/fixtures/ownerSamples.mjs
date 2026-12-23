import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readFile, realpath } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const originals = [
  ['source', 'source-electrical.pdf', 'ded6edbf49f1734a190767671f28c016a23b96eb5435e937127fe2f773668be8'],
  ['target', 'target-fire-alarm.pdf', '50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa'],
  ['logo', 'onguard-logo.png', '0c8bc8dbc68cc1d9dd5163669071c38eca42fedceb7da9af6a7ec7e512012468'],
]

export async function loadOwnerSamples(environment = process.env) {
  const root = environment.STUDIO_OWNER_SAMPLE_DIR
  assert.ok(
    root?.trim(),
    'Set STUDIO_OWNER_SAMPLE_DIR to the private directory containing all three originals.',
  )
  const directory = await realpath(root)
  const result = { directory }
  for (const [name, filename, digest] of originals) {
    const path = await realpath(join(directory, filename))
    assert.equal(dirname(path), directory, 'Owner input must stay in the supplied directory.')
    const bytes = await readFile(path)
    assert.ok(
      createHash('sha256').update(bytes).digest('hex') === digest,
      'Unexpected SHA-256 for ' + filename,
    )
    result[name] = bytes
    result[name + 'Path'] = path
    result[name + 'Sha256'] = digest
  }
  assert.equal(result.logo.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(result.logo.readUInt32BE(16), 1024)
  assert.equal(result.logo.readUInt32BE(20), 1024)
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  for (const [bytes, count, page, identifier] of [
    [result.source, 1, 1, /\bE104\b/i],
    [result.target, 18, 5, /\bFA-5\b/i],
  ]) {
    const loading = getDocument({ data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false })
    try {
      const pdf = await loading.promise
      assert.equal(pdf.numPages, count)
      const content = await (await pdf.getPage(page)).getTextContent()
      assert.ok(
        identifier.test(content.items.map((item) => item.str).join(' ')),
        'Unexpected owner sheet identity.',
      )
    } finally {
      await loading.destroy()
    }
  }
  return result
}

export function assertProductionHasNoOwnerFixtures(files) {
  const spec = readFileSync(
    new URL('../../docs/superpowers/specs/2026-12-20-one-floor-plan-automation-design.md', import.meta.url),
    'utf8',
  )
  const customer = spec.match(/18-page (.+?) FA set;/)?.[1]
  assert.ok(customer, 'Missing source specification identity')
  for (const { path, text } of files) {
    assert.ok(!text.toLowerCase().includes(customer.toLowerCase()), path)
    assert.doesNotMatch(text, /E104|FA-5|first response|onguard/i, path)
    assert.doesNotMatch(
      text,
      /owner[-_]?plan|ownerSamples|synthetic-reference-index|reference-target-index|owner-samples|['"][^'"]*\/tests\//i,
      path,
    )
    for (const [, , digest] of originals) assert.ok(!text.toLowerCase().includes(digest), path)
  }
}
