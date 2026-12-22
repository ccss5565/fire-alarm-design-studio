import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { structuralDigest } from '../shared/planGeneration.ts'
import { acceptanceIntentDigest } from '../shared/acceptance.ts'
import { projectSchema } from '../shared/design.ts'
import { syntheticGenerationCandidateInput } from './fixtures/generation-acceptance.mjs'

test('generation digest seals fractional candidate structure without changing legacy intent behavior', async () => {
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  const fixture = await syntheticGenerationCandidateInput()
  setGenerationEvidenceProvider(() => fixture.evidence)
  const built = await buildGenerationCandidate(fixture.input)
  setGenerationEvidenceProvider(undefined)
  assert.equal(built.intent.kind, 'generation')
  assert.equal(built.intent.baseRevision, 1)
  assert.equal(built.intent.candidateStructuralDigest, await structuralDigest(built.candidate))
  const first = await acceptanceIntentDigest(built.intent)
  assert.equal(await acceptanceIntentDigest(JSON.parse(JSON.stringify(built.intent))), first)
  const changed = structuredClone(built.intent)
  changed.candidate.floors[0].devices[0].at.x += 0.125
  changed.candidateStructuralDigest = await structuralDigest(changed.candidate)
  assert.notEqual(await acceptanceIntentDigest(changed), first)
  assert.equal((await import('../shared/engineering.ts')).engineeringSchema.safeParse(built.candidate.engineering).success, true)
  assert.equal(projectSchema.safeParse(built.candidate).success, true)
})

test('strict generation command rejects unknown fields and candidate or record identity drift before reconstruction', async () => {
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  const { generationIntentSchema, generationSaveCommandSchema } = await import('../shared/generationAcceptance.ts')
  const fixture = await syntheticGenerationCandidateInput()
  setGenerationEvidenceProvider(() => fixture.evidence)
  const built = await buildGenerationCandidate(fixture.input)
  setGenerationEvidenceProvider(undefined)
  assert.equal((await generationSaveCommandSchema.safeParseAsync({ generation: built.intent })).success, true)
  for (const candidate of [
    { ...built.intent, unexpected: true },
    { ...built.intent, generationId: randomUUID() },
    { ...built.intent, candidateStructuralDigest: '0'.repeat(64) },
    { ...built.intent, candidate: { ...built.intent.candidate, id: randomUUID() } },
  ]) assert.equal((await generationIntentSchema.safeParseAsync(candidate)).success, false)
  assert.equal((await generationSaveCommandSchema.safeParseAsync({ generation: built.intent, equipment: {} })).success, false)
})

test('explicitly skipped rooms commit only a conspicuous incomplete result with no independent electrical blocker', async () => {
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  const fixture = await syntheticGenerationCandidateInput()
  setGenerationEvidenceProvider(() => fixture.evidence)
  try {
    const built = await buildGenerationCandidate(fixture.input)
    const skipped = built.record.request.review.rooms.filter(room => room.state === 'skipped')
    assert.equal(skipped.length, 1)
    assert.equal(built.record.complete, false)
    assert.deepEqual(built.record.findings.map(finding => finding.code), ['room-review-unresolved'])
    assert.ok(built.record.findings.every(finding => finding.blocking))
    assert.ok(built.record.placements.every(placement => !skipped.some(room => room.detectionId === placement.proposal.detectionId)))
    assert.equal(built.record.electrical.findings.length, 0)
    assert.ok(Object.values(built.record.electrical.routes).every(route => route.perNac.state === 'Pass' && route.sharedSupply.state === 'Pass'))
  } finally {
    setGenerationEvidenceProvider(undefined)
  }
})

test('acceptGeneration is exactly one direct acceptWizard delegate with no fallback save', async () => {
  const source = await readFile(new URL('../src/useProject.ts', import.meta.url), 'utf8')
  assert.match(source, /async function acceptGeneration\([\s\S]*?\)\s*:\s*Promise<boolean>\s*\{\s*return acceptWizard\(next, intent, onAccepted\)\s*\}/)
})
