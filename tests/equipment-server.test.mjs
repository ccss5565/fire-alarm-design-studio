import test from 'node:test'
import assert from 'node:assert/strict'
import { projectSchema } from '../shared/design.ts'
import { openCatalog } from '../server/catalog.ts'
import { validateEngineeringTransition, validateEquipmentAcceptance } from '../server/engineering.ts'
import {
  applyEquipmentCandidate, candidateDigest, equipmentCandidateSchema, equipmentIntentSchema,
} from '../shared/equipment.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'
import { makeProject } from '../shared/design.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  realIpaModel,
  realP2rledModel,
  syntheticCatalogPackage,
  syntheticPanel,
  syntheticHs15,
  syntheticHs30,
  syntheticP2rled15,
  splitSyntheticWizardPackages,
} from './fixtures/m7-catalog.mjs'
import { sealedSyntheticCalculationRun } from './fixtures/saved-run.mjs'
import { sealSnapshot } from '../shared/engineering.ts'
import {
  buildPlacementIntermediate,
  finalizePlacementAcceptance,
  placementStaleness,
} from '../shared/placementDecisions.ts'
import { prepareV2AcceptanceFixture } from './fixtures/placement-decision.mjs'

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

test('re-applying supersedes only the applied targets and reports them', async () => {
  const { catalog, cleanup, after, intent } = await prepared()
  try {
    const pkg = await equipmentCatalog()
    const reapplied = await applyEquipmentCandidate({
      project: after, candidate: intent.candidate, packages: [pkg], actor: 'admin',
    })
    assert.equal(reapplied.project.engineering.selections.length, 6)
    const superseded = await validateEquipmentAcceptance(after, reapplied.project, intent, catalog, 'admin', 1)
    const previousIds = after.engineering.selections.map((s) => s.content.selectionId)
    assert.deepEqual([...superseded].sort(), [...previousIds].sort())
    // Removing an unrelated selection is still rejected.
    const forged = structuredClone(reapplied.project)
    forged.engineering.selections = forged.engineering.selections.slice(1)
    await assert.rejects(
      validateEquipmentAcceptance(after, forged, intent, catalog, 'admin', 1),
      /selection/i,
    )
  } finally {
    cleanup()
  }
})

test('the full engineering transition accepts a superseding re-apply', async () => {
  const { catalog, cleanup, after, intent } = await prepared()
  try {
    const pkg = await equipmentCatalog()
    const reapplied = await applyEquipmentCandidate({
      project: after, candidate: intent.candidate, packages: [pkg], actor: 'admin',
    })
    const superseded = await validateEquipmentAcceptance(after, reapplied.project, intent, catalog, 'admin', 1)
    const changed = await validateEngineeringTransition(
      after.engineering, reapplied.project.engineering, catalog,
      { project: reapplied.project, actor: 'admin', replacementSelections: superseded },
    )
    assert.equal(changed, true)
    assert.equal(reapplied.project.engineering.selections.length, 6)
    // An unlisted removal still fails instead of throwing on a missing selection.
    const forged = structuredClone(reapplied.project)
    forged.engineering.selections = forged.engineering.selections.slice(1)
    await assert.rejects(
      validateEngineeringTransition(
        after.engineering, forged.engineering, catalog,
        { project: forged, actor: 'admin', replacementSelections: [] },
      ),
      /cannot be edited or removed/,
    )
  } finally {
    cleanup()
  }
})


// --- Task 6: independent wizard reconstruction -----------------------------

const serverWizardIds = {
  project: '11111111-1111-4111-8111-111111111111',
  floor: '22222222-2222-4222-8222-222222222222',
  route: '33333333-3333-4333-8333-333333333333',
  devices: [
    '44444444-4444-4444-8444-000000000001',
    '44444444-4444-4444-8444-000000000002',
    '44444444-4444-4444-8444-000000000003',
  ],
  selections: [
    '55555555-5555-4555-8555-000000000001',
    '55555555-5555-4555-8555-000000000002',
    '55555555-5555-4555-8555-000000000003',
  ],
  acceptance: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
}
const serverWizardTimestamp = '2026-12-19T12:30:00.000Z'
const serverWizardPin = (pkg) => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest })

function serverExistingWizardProject() {
  const project = makeProject('SYNTHETIC M7 server Equipment')
  project.id = serverWizardIds.project
  const floor = project.floors[0]
  floor.id = serverWizardIds.floor
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 100, confirmed: true }
  floor.routes = [{
    id: serverWizardIds.route, label: 'SYNTHETIC server N1', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
    circuit: {
      source: 'SYNTHETIC server route · Rev 1', wire: 'SYNTHETIC pair',
      ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  }]
  floor.devices = serverWizardIds.devices.map((id, index) => ({
    id, label: `Server existing HS ${index + 1}`, kind: 'HS',
    at: { x: 0.1 + index, y: 0.2 + index }, angle: 30, locked: index === 0,
    load: {
      standby: 1 + index, alarm: 2 + index, aux: 0, other: 0,
      nacMa: 30, slcMa: 0, addresses: 0, nac: serverWizardIds.route,
      source: 'Server existing load · Rev 1',
    },
  }))
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'Server existing worksheet · Rev 1',
  }
  project.engineering = { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }
  return project
}

async function serverConfiguredWizardCandidate(project) {
  const configuration = syntheticHs15.configurations[0]
  return {
    baseRevision: 8,
    panel: { package: serverWizardPin(syntheticCatalogPackage), modelId: syntheticPanel.id, modelRevision: 1 },
    route: {
      floorId: serverWizardIds.floor, routeId: serverWizardIds.route, kind: 'NAC',
      membershipDigest: await routeMembershipDigest(project, serverWizardIds.floor, serverWizardIds.route),
    },
    groups: [{
      id: 'server-configured-hs-15', package: serverWizardPin(syntheticCatalogPackage),
      modelId: syntheticHs15.id, modelRevision: 1, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: serverWizardIds.devices.slice(0, 2),
    }],
  }
}

function serverConfiguredWizardIdentities(project) {
  return [
    { target: { kind: 'worksheet', id: project.id }, selectionId: serverWizardIds.selections[0] },
    ...serverWizardIds.devices.slice(0, 2).map((id, index) => ({
      target: { kind: 'device', id }, selectionId: serverWizardIds.selections[index + 1],
    })),
  ]
}

function installedWizardCatalog(packages) {
  return {
    catalog: {
      getPackage(kind, id, revision) {
        const pkg = packages.find((candidate) => kind === 'catalog' && candidate.id === id && candidate.revision === revision)
        if (!pkg) throw new Error('Exact synthetic package is not installed')
        return pkg
      },
      listAttestations() { return [] },
    },
    cleanup: () => {},
  }
}

async function preparedWizard() {
  const { catalog, cleanup } = installedWizardCatalog([syntheticCatalogPackage])
  const before = projectSchema.parse(serverExistingWizardProject())
  const candidate = await serverConfiguredWizardCandidate(before)
  const selectionIdentities = serverConfiguredWizardIdentities(before)
  const applied = await applyEquipmentCandidate({
    project: before, candidate, packages: [syntheticCatalogPackage], actor: 'admin',
    identities: { selectionIdentities, candidateTimestamp: serverWizardTimestamp },
  })
  const intent = {
    kind: 'equipment', acceptanceId: serverWizardIds.acceptance, baseRevision: 8,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities,
    candidateTimestamp: serverWizardTimestamp,
  }
  return { catalog, cleanup, before, after: applied.project, selections: applied.selections, intent }
}

test('wizard acceptance independently rebuilds exact selections, engineering and fractional coordinates', async () => {
  const { catalog, cleanup, before, after, intent } = await preparedWizard()
  try {
    assert.deepEqual(await validateEquipmentAcceptance(before, after, intent, catalog, 'admin', 8), [])
    assert.equal(after.engineering.selections.length, 3)
    assert.equal(after.floors[0].devices.length, before.floors[0].devices.length)
    assert.equal(after.engineering.placementDecisions, undefined)
    assert.deepEqual(after.engineering.calculationRuns, [])
    assert.equal(after.floors[0].devices[0].at.x, 0.1)
    assert.equal(after.worksheet.factor, 1.2)
    for (const selection of after.engineering.selections.filter((item) => item.content.target.kind === 'device')) {
      assert.deepEqual(selection.content.configuration, syntheticHs15.configurations[0])
      assert.equal(selection.content.appliedAt, serverWizardTimestamp)
    }
  } finally {
    cleanup()
  }
})

test('wizard server rejects wrong family, duplicate, deleted and route/floor/kind targets despite valid-looking sealed output', async (t) => {
  const preparedWizardBase = await preparedWizard()
  const { catalog, cleanup, after } = preparedWizardBase
  try {
    const variants = [
      ['wrong use family', ({ candidate }) => { candidate.groups[0].intendedUse = 'SLC' }, /NAC|family|use/i],
      ['duplicate target', ({ candidate }) => {
        candidate.groups[0].deviceIds = [serverWizardIds.devices[0], serverWizardIds.devices[0], serverWizardIds.devices[1]]
      }, /unique|duplicate|already|one group/i],
      ['deleted target', ({ candidate }) => {
        candidate.groups[0].deviceIds[0] = '44444444-4444-4444-8444-00000000ffff'
      }, /found|missing|deleted/i],
      ['missing route', ({ before }) => { before.floors[0].routes = [] }, /route|NAC/i],
      ['missing membership', ({ before }) => { delete before.floors[0].devices[0].load.nac }, /route|NAC/i],
      ['mixed routes', ({ before }) => {
        const other = structuredClone(before.floors[0].routes[0])
        other.id = '33333333-3333-4333-8333-333333333334'
        other.label = 'SYNTHETIC server N2'
        before.floors[0].routes.push(other)
        before.floors[0].devices[1].load.nac = other.id
      }, /route|NAC/i],
      ['wrong floor', ({ before }) => {
        const other = structuredClone(before.floors[0])
        other.id = '22222222-2222-4222-8222-222222222223'
        other.name = 'Server other floor'
        other.routes = []
        other.devices = [before.floors[0].devices[0]]
        before.floors[0].devices.shift()
        before.floors.push(other)
      }, /floor|route|NAC/i],
      ['wrong kind', ({ before }) => { before.floors[0].devices[0].kind = 'S' }, /kind|eligible|NAC/i],
    ]
    for (const [name, mutate, expected] of variants) {
      await t.test(name, async () => {
        const before = structuredClone(preparedWizardBase.before)
        const candidate = structuredClone(preparedWizardBase.intent.candidate)
        mutate({ before, candidate })
        const intent = {
          ...preparedWizardBase.intent, candidate, candidateDigest: await candidateDigest(candidate),
        }
        await assert.rejects(
          validateEquipmentAcceptance(before, structuredClone(after), intent, catalog, 'admin', 8),
          expected,
        )
      })
    }
  } finally {
    cleanup()
  }
})

test('wizard full-project comparison rejects unrelated diffs, history rewrites and selection reorder', async () => {
  const { catalog, cleanup, before, after, intent } = await preparedWizard()
  try {
    const unrelated = structuredClone(after)
    unrelated.name = 'Forged wizard rename'
    await assert.rejects(validateEquipmentAcceptance(before, unrelated, intent, catalog, 'admin', 8), /differs|expected/i)
    const reordered = structuredClone(after)
    reordered.engineering.selections.reverse()
    await assert.rejects(validateEquipmentAcceptance(before, reordered, intent, catalog, 'admin', 8), /differs|order|selection/i)

    const { run } = await sealedSyntheticCalculationRun()
    const historicalBefore = structuredClone(before)
    historicalBefore.engineering.calculationRuns = [run]
    const historical = await applyEquipmentCandidate({
      project: historicalBefore, candidate: intent.candidate, packages: [syntheticCatalogPackage], actor: 'admin',
      identities: {
        selectionIdentities: intent.selectionIdentities, candidateTimestamp: intent.candidateTimestamp,
      },
    })
    await validateEquipmentAcceptance(historicalBefore, historical.project, intent, catalog, 'admin', 8)
    const rewritten = structuredClone(historical.project)
    rewritten.engineering.calculationRuns = []
    await assert.rejects(
      validateEquipmentAcceptance(historicalBefore, rewritten, intent, catalog, 'admin', 8),
      /differs|histor|run/i,
    )
  } finally {
    cleanup()
  }
})

test('wizard acceptance rejects an appended calculation run with the exact contract error', async () => {
  const { catalog, cleanup, before, after, intent } = await preparedWizard()
  try {
    const { run } = await sealedSyntheticCalculationRun()
    const forged = structuredClone(after)
    forged.engineering.calculationRuns = [run]
    await assert.rejects(
      validateEquipmentAcceptance(before, forged, intent, catalog, 'admin', 8),
      /Wizard acceptance cannot create calculation runs/,
    )
  } finally {
    cleanup()
  }
})

test('unresolved unselected route members and real Unknown equipment remain blocked', async (t) => {
  await t.test('unselected route member lacks current', async () => {
    const { catalog, cleanup, before, after, intent } = await preparedWizard()
    try {
      const unresolved = structuredClone(before)
      delete unresolved.floors[0].devices[2].load.nacMa
      await assert.rejects(
        validateEquipmentAcceptance(unresolved, after, intent, catalog, 'admin', 8),
        /current|unresolved|route|NAC/i,
      )
    } finally {
      cleanup()
    }
  })

  await t.test('real nullable preview fails strict wizard schema before package resolution', async () => {
    const { catalog, cleanup, before, after, intent } = await preparedWizard()
    try {
      const configuration = realP2rledModel.configurations[0]
      const candidate = {
        ...structuredClone(intent.candidate),
        panel: {
          package: { packageId: 'm7.real.inspection', revision: 1, digest: 'a'.repeat(64) },
          modelId: realIpaModel.id, modelRevision: realIpaModel.revision,
        },
        groups: [{
          ...structuredClone(intent.candidate.groups[0]),
          package: { packageId: 'm7.real.inspection', revision: 1, digest: 'a'.repeat(64) },
          modelId: realP2rledModel.id, modelRevision: realP2rledModel.revision,
          settings: { ...configuration.settings },
          configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
        }],
      }
      const realIntent = { ...intent, candidate, candidateDigest: await contentDigest(candidate) }
      const parsed = equipmentIntentSchema.safeParse(realIntent)
      assert.equal(parsed.success, false)
      const issues = JSON.stringify(parsed.error.issues)
      assert.ok(issues.includes('"path":["candidate","groups",0,"settings","sync"]'))
      assert.ok(issues.includes('"expected":"string"'))
      await assert.rejects(
        validateEquipmentAcceptance(before, after, realIntent, catalog, 'admin', 8),
        {
          name: 'CatalogError',
          message: 'validation-failed: Equipment acceptance requires strict valid intent and projects',
        },
      )
    } finally {
      cleanup()
    }
  })

  await t.test('complete synthetic Unknown pairing reaches final compatibility rejection', async () => {
    const { catalog, cleanup, before, after, intent } = await preparedWizard()
    try {
      const configuration = syntheticP2rled15.configurations[0]
      const candidate = {
        ...structuredClone(intent.candidate),
        groups: [{
          ...structuredClone(intent.candidate.groups[0]),
          modelId: syntheticP2rled15.id, modelRevision: syntheticP2rled15.revision,
          settings: { ...configuration.settings },
          configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
        }],
      }
      const unknownIntent = { ...intent, candidate, candidateDigest: await candidateDigest(candidate) }
      assert.equal(equipmentIntentSchema.safeParse(unknownIntent).success, true)
      await assert.rejects(
        validateEquipmentAcceptance(before, after, unknownIntent, catalog, 'admin', 8),
        { name: 'CatalogError', message: 'validation-failed: Unknown — exact model evidence missing' },
      )
    } finally {
      cleanup()
    }
  })
})

async function preparedLinkedWizardServer() {
  const fixture = await prepareV2AcceptanceFixture()
  const prepared = await buildPlacementIntermediate({
    currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
    actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
    identities: fixture.identities, route: fixture.route,
  })
  const accepted = await finalizePlacementAcceptance(prepared, fixture.equipmentSelections)
  const before = accepted.project
  before.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'SYNTHETIC linked server worksheet · Rev 1',
  }
  const route = before.floors[0].routes.find((item) => item.id === fixture.route.routeId)
  route.circuit = {
    source: 'SYNTHETIC linked server route · Rev 1', wire: 'SYNTHETIC pair',
    ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
  }
  for (const device of before.floors[0].devices) {
    device.load = {
      ...device.load, standby: 1, alarm: 2, aux: 0, other: 0,
      nacMa: 61, slcMa: 0, addresses: 0, source: 'Linked server existing load · Rev 1',
    }
  }
  const panelPackage = structuredClone(syntheticCatalogPackage)
  panelPackage.id = 'synthetic.m7.server-panel-evidence'
  const { digest: _oldPanelDigest, ...unsignedPanelPackage } = panelPackage
  panelPackage.digest = await contentDigest(unsignedPanelPackage)
  const configuration = fixture.model.configurations[0]
  const candidate = {
    baseRevision: 8,
    panel: {
      package: serverWizardPin(panelPackage), modelId: syntheticPanel.id, modelRevision: 1,
    },
    route: {
      ...fixture.route,
      membershipDigest: await routeMembershipDigest(before, fixture.route.floorId, fixture.route.routeId),
    },
    groups: [{
      id: 'server-linked-refresh', package: fixture.packagePin,
      modelId: fixture.model.id, modelRevision: fixture.model.revision, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: [...fixture.identities.deviceIds],
    }],
  }
  const selectionIdentities = [
    { target: { kind: 'worksheet', id: before.id }, selectionId: serverWizardIds.selections[0] },
    ...fixture.equipmentSelections.map((selection) => ({
      target: structuredClone(selection.target), selectionId: selection.selectionId,
    })),
  ]
  const applied = await applyEquipmentCandidate({
    project: before, candidate, packages: [fixture.pkg, panelPackage], actor: 'admin',
    identities: { selectionIdentities, candidateTimestamp: serverWizardTimestamp },
  })
  const { catalog, cleanup } = installedWizardCatalog([fixture.pkg, panelPackage])
  const intent = {
    kind: 'equipment', acceptanceId: serverWizardIds.acceptance, baseRevision: 8,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities,
    candidateTimestamp: serverWizardTimestamp,
  }
  return { catalog, cleanup, fixture, before, after: applied.project, candidate, intent, decision: accepted.decision }
}

test('server permits only byte-preserving identical refresh of placement-linked selections', async () => {
  const { catalog, cleanup, before, after, intent, fixture, decision } = await preparedLinkedWizardServer()
  try {
    assert.deepEqual(await validateEquipmentAcceptance(before, after, intent, catalog, 'admin', 8), [])
    assert.deepEqual(after.engineering.placementDecisions, before.engineering.placementDecisions)
    assert.deepEqual(placementStaleness(after, decision.content), [])
    for (const bound of fixture.equipmentSelections) {
      const previous = before.engineering.selections.find((selection) => selection.content.selectionId === bound.selectionId)
      const retained = after.engineering.selections.find((selection) => selection.content.selectionId === bound.selectionId)
      assert.deepEqual(retained, previous)
    }
  } finally {
    cleanup()
  }
})

test('server blocks placement-linked model, candela, mounting and external selection mismatches', async (t) => {
  for (const variant of ['model', 'candela', 'mounting', 'external-selection']) {
    await t.test(variant, async () => {
      const context = await preparedLinkedWizardServer()
      const { catalog, cleanup, before, after } = context
      try {
        const candidate = structuredClone(context.candidate)
        let storedBefore = before
        if (variant === 'model') {
          candidate.groups[0].modelId = syntheticHs30.id
          candidate.groups[0].configuration = {
            id: syntheticHs30.configurations[0].id,
            revision: syntheticHs30.configurations[0].revision,
            digest: syntheticHs30.configurations[0].digest,
          }
          candidate.groups[0].settings = { ...syntheticHs30.configurations[0].settings }
        } else if (variant === 'candela') {
          candidate.groups[0].configuration = {
            id: syntheticHs30.configurations[0].id,
            revision: syntheticHs30.configurations[0].revision,
            digest: syntheticHs30.configurations[0].digest,
          }
          candidate.groups[0].settings = { ...syntheticHs30.configurations[0].settings }
        } else if (variant === 'mounting') {
          const changed = structuredClone(syntheticHs15.configurations[0])
          changed.supplementalConditions.mounting = 'synthetic-ceiling'
          const { digest: _oldDigest, ...unsigned } = changed
          changed.digest = await contentDigest(unsigned)
          candidate.groups[0].configuration = {
            id: changed.id, revision: changed.revision, digest: changed.digest,
          }
        } else {
          storedBefore = structuredClone(before)
          const replacementContent = structuredClone(storedBefore.engineering.selections[0].content)
          replacementContent.appliedBy = 'External server replacement'
          storedBefore.engineering.selections[0] = await sealSnapshot(replacementContent)
          assert.ok(placementStaleness(storedBefore, context.decision.content).some((finding) =>
            finding.code === 'placement-selection-stale'))
        }
        const intent = {
          ...context.intent, candidate, candidateDigest: await candidateDigest(candidate),
        }
        await assert.rejects(
          validateEquipmentAcceptance(storedBefore, after, intent, catalog, 'admin', 8),
          /placement|linked|selection|configuration|model|stale|differs/i,
        )
      } finally {
        cleanup()
      }
    })
  }
})


// --- Task 6 independent-review regressions ---------------------------------

test('wizard candidate base revision must equal outer intent and current revision', async () => {
  const { catalog, cleanup, before, after, intent } = await preparedWizard()
  try {
    const candidate = { ...structuredClone(intent.candidate), baseRevision: 7 }
    const mismatched = { ...intent, candidate, candidateDigest: await candidateDigest(candidate) }
    await assert.rejects(
      validateEquipmentAcceptance(before, after, mismatched, catalog, 'admin', 8),
      {
        name: 'CatalogError',
        message: 'revision-conflict: Equipment base revision changed',
      },
    )
  } finally {
    cleanup()
  }
})

test('unrelated incomplete SLC route preserves valid existing-device wizard Accept', async () => {
  const preparedBase = await preparedWizard()
  const { catalog, cleanup, intent } = preparedBase
  try {
    const before = structuredClone(preparedBase.before)
    before.floors[0].routes.push({
      id: '33333333-3333-4333-8333-3333333333f1',
      label: 'SYNTHETIC unrelated incomplete SLC', locked: false, kind: 'SLC',
      points: [{ x: 0, y: 200 }, { x: 100, y: 200 }], circuit: {},
    })
    const applied = await applyEquipmentCandidate({
      project: before, candidate: intent.candidate, packages: [syntheticCatalogPackage], actor: 'admin',
      identities: {
        selectionIdentities: intent.selectionIdentities, candidateTimestamp: intent.candidateTimestamp,
      },
    })
    assert.deepEqual(
      await validateEquipmentAcceptance(before, applied.project, intent, catalog, 'admin', 8),
      [],
    )
    assert.equal(applied.project.floors[0].devices.length, before.floors[0].devices.length)
    assert.deepEqual(applied.project.engineering.calculationRuns, [])
    assert.equal(applied.project.engineering.placementDecisions, undefined)
  } finally {
    cleanup()
  }
})

test('split-package wizard server and transition retain and verify exact assertion package identity', async () => {
  const { appliancePackage, panelPackage } = await splitSyntheticWizardPackages()
  const before = projectSchema.parse(serverExistingWizardProject())
  const candidate = await serverConfiguredWizardCandidate(before)
  candidate.panel.package = serverWizardPin(panelPackage)
  candidate.groups[0].package = serverWizardPin(appliancePackage)
  const selectionIdentities = serverConfiguredWizardIdentities(before)
  const packages = [appliancePackage, panelPackage]
  const applied = await applyEquipmentCandidate({
    project: before, candidate, packages, actor: 'admin',
    identities: { selectionIdentities, candidateTimestamp: serverWizardTimestamp },
  })
  const selection = applied.selections.find((item) => item.content.target.kind === 'device')
  assert.deepEqual(selection.content.compatibility, [panelPackage.compatibility[0]])
  assert.deepEqual(selection.content.compatibilitySources, [{
    package: serverWizardPin(panelPackage),
    assertionId: panelPackage.compatibility[0].id,
    assertionRevision: panelPackage.compatibility[0].revision,
  }])
  const { catalog, cleanup } = installedWizardCatalog(packages)
  const intent = {
    kind: 'equipment', acceptanceId: serverWizardIds.acceptance, baseRevision: 8,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities,
    candidateTimestamp: serverWizardTimestamp,
  }
  try {
    assert.deepEqual(await validateEquipmentAcceptance(before, applied.project, intent, catalog, 'admin', 8), [])
    assert.equal(await validateEngineeringTransition(
      before.engineering, applied.project.engineering, catalog,
      { project: applied.project, actor: 'admin', replacementSelections: [] },
    ), true)

    const forged = structuredClone(applied.project)
    const index = forged.engineering.selections.findIndex((item) =>
      item.content.selectionId === selection.content.selectionId)
    const changed = structuredClone(forged.engineering.selections[index].content)
    changed.compatibilitySources[0].package = serverWizardPin(appliancePackage)
    forged.engineering.selections[index] = await sealSnapshot(changed)
    await assert.rejects(validateEngineeringTransition(
      before.engineering, forged.engineering, catalog,
      { project: forged, actor: 'admin', replacementSelections: [] },
    ), /compatibility assertion|pinned package/i)
  } finally {
    cleanup()
  }
})
