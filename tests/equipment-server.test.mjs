import test from 'node:test'
import assert from 'node:assert/strict'
import { projectSchema } from '../shared/design.ts'
import { openCatalog } from '../server/catalog.ts'
import { validateEquipmentAcceptance } from '../server/engineering.ts'
import {
  applyEquipmentCandidate, candidateDigest, equipmentCandidateSchema,
} from '../shared/equipment.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'

function store() {
  // In-memory catalog store, matching the pattern used by tests/engineering.test.mjs.
  const catalog = openCatalog(':memory:')
  return { catalog, cleanup: () => { catalog.close() } }
}

async function prepared() {
  const { catalog, cleanup } = store()
  const pkg = await equipmentCatalog()
  await catalog.importPackage(pkg) // same import entry the catalog store exposes for published packages
  const before = projectSchema.parse({ ...equipmentProject(), engineering: undefined })
  const candidateBase = {
    baseRevision: 1,
    panel: { package: { packageId: pkg.id, revision: 1, digest: pkg.digest }, modelId: 'test-panel-1', modelRevision: 1 },
    groups: [
      {
        id: 'group-hs', package: { packageId: pkg.id, revision: 1, digest: pkg.digest },
        modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
        settings: {
          waveform: 'filtered-dc', candela: '15', tone: 'continuous',
          mode: 'audible-visual', sync: 'off', voltage: '24',
        },
        modules: [], endOfLineConditions: [],
        deviceIds: before.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id),
      },
      {
        id: 'group-slc', package: { packageId: pkg.id, revision: 1, digest: pkg.digest },
        modelId: 'test-slc-1', modelRevision: 1, intendedUse: 'SLC',
        settings: {
          waveform: 'filtered-dc', candela: '15', tone: 'continuous',
          mode: 'audible-visual', sync: 'off', voltage: '24',
        },
        modules: [], endOfLineConditions: [],
        deviceIds: before.floors[0].devices.filter((d) => d.kind === 'S').map((d) => d.id),
      },
    ],
  }
  const candidate = equipmentCandidateSchema.parse(candidateBase)
  const applied = await applyEquipmentCandidate({ project: before, candidate, packages: [pkg], actor: 'admin' })
  const intent = { baseRevision: 1, candidateDigest: await candidateDigest(candidate), candidate }
  return { catalog, cleanup, before, after: applied.project, intent }
}

test('a well-formed equipment acceptance passes server validation', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    await validateEquipmentAcceptance(before, after, intent, catalog, 'admin', 1)
  } finally {
    cleanup()
  }
})

test('stale base revision, digest mismatch, forged loads and unauthorized edits are rejected', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    await assert.rejects(
      validateEquipmentAcceptance(before, after, { ...intent, baseRevision: 2 }, catalog, 'admin', 1),
      /revision/,
    )
    await assert.rejects(
      validateEquipmentAcceptance(before, after, { ...intent, candidateDigest: 'e'.repeat(64) }, catalog, 'admin', 1),
      /digest/,
    )
    const forged = structuredClone(after)
    forged.floors[0].devices[0].load.nacMa = 1
    await assert.rejects(
      validateEquipmentAcceptance(before, forged, intent, catalog, 'admin', 1),
      /differs|mismatch|expected/i,
    )
    const unrelated = structuredClone(after)
    unrelated.name = 'Forged rename'
    await assert.rejects(
      validateEquipmentAcceptance(before, unrelated, intent, catalog, 'admin', 1),
      /differs|unrelated/i,
    )
    const dropped = structuredClone(after)
    dropped.engineering.selections = dropped.engineering.selections.slice(1)
    await assert.rejects(
      validateEquipmentAcceptance(before, dropped, intent, catalog, 'admin', 1),
      /selection/i,
    )
  } finally {
    cleanup()
  }
})

test('a group failing final compatibility cannot be smuggled past the server', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    const smuggled = structuredClone(intent)
    smuggled.candidate = {
      ...smuggled.candidate,
      groups: smuggled.candidate.groups.map((group, index) =>
        index === 0 ? { ...group, modelId: 'test-hs-b' } : group),
    }
    smuggled.candidateDigest = await candidateDigest(smuggled.candidate)
    await assert.rejects(
      validateEquipmentAcceptance(before, after, smuggled, catalog, 'admin', 1),
      /compatible|prohibited|selection/i,
    )
  } finally {
    cleanup()
  }
})
