import { contentDigest } from '../../shared/canonical.ts'

const doc = (overrides = {}) => ({
  id: 'test-doc', packageId: 'test.equipment', publisher: 'Synthetic Publisher',
  title: 'Synthetic Equipment Ratings', documentNumber: 'TEST-DOC', revision: 'A',
  publishedAt: null, effectiveAt: null, ecn: null,
  landingUrl: 'https://example.invalid/equipment', downloadUrl: null, region: 'Test',
  applicability: ['Synthetic test panel and devices'],
  originalSha256: 'd'.repeat(64), mediaType: 'application/pdf', byteCount: 100,
  attachmentId: null, retrievedAt: '2026-12-16T00:00:00.000Z',
  retrievalMethod: 'synthetic-fixture', lawfulCacheBasis: 'Synthetic test data only',
  currentnessCheckedAt: '2026-12-16', currentness: 'current',
  verification: 'source-checked', reviewer: 'Reviewer A', reviewReference: 'Synthetic review 1',
  ...overrides,
})

const locator = {
  pageLabel: '1', pdfPageIndex: 1, section: null, table: 'Ratings',
  figure: null, row: null, column: null, note: null,
}

const fact = (subjectId, id, fieldPath, value, unit, conditions, sourceDigest, overrides = {}) => ({
  id, revision: 1, subjectId, fieldPath, value, unit, conditions,
  source: { documentId: 'test-doc', revision: 'A', digest: sourceDigest },
  locator, excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [],
  extraction: 'manual-transcription', verification: 'source-checked',
  verifier: 'Reviewer A', verifiedAt: '2026-12-16T00:00:00.000Z',
  reviewNote: 'Compared synthetic row', supersedes: null, supersededBy: null,
  ...overrides,
})

const model = (id, modelName, deviceClass, facts, overrides = {}) => ({
  id, revision: 1, manufacturer: 'Synthetic', family: 'Test Family', model: modelName,
  deviceClass, lifecycle: 'unknown', region: 'Test',
  hardwareRevisions: [], firmwareRevisions: [], manualRevisions: ['TEST-DOC A'],
  listingFactIds: [], factIds: facts.map((f) => f.id), facts,
  customOrigin: null, verification: 'source-checked', ...overrides,
})

const six = {
  waveform: 'filtered-dc', candela: '15', tone: 'continuous',
  mode: 'audible-visual', sync: 'off', voltage: '24',
}

export async function equipmentCatalog() {
  const source = doc()
  const sd = await contentDigest(source)
  const panel = model('test-panel-1', 'TEST-P1', 'panel', [
    fact('test-panel-1', 'p-standby', 'standbyCurrent', '120', 'mA', {}, sd),
    fact('test-panel-1', 'p-alarm', 'alarmCurrent', '180', 'mA', {}, sd),
    fact('test-panel-1', 'p-supply', 'supplyLimit', '2000', 'mA', {}, sd),
    fact('test-panel-1', 'p-aux', 'auxLimit', '500', 'mA', {}, sd),
  ])
  const panel2 = model('test-panel-2', 'TEST-P2', 'panel', [
    fact('test-panel-2', 'q-standby', 'standbyCurrent', '150', 'mA', {}, sd),
    fact('test-panel-2', 'q-alarm', 'alarmCurrent', '200', 'mA', {}, sd),
    fact('test-panel-2', 'q-supply', 'supplyLimit', '2000', 'mA', {}, sd),
    fact('test-panel-2', 'q-aux', 'auxLimit', '500', 'mA', {}, sd),
  ])
  const hsA = model('test-hs-a', 'TEST-HS-A', 'notification-appliance', [
    fact('test-hs-a', 'a-standby', 'standbyCurrent', '10', 'mA', {}, sd),
    fact('test-hs-a', 'a-alarm', 'alarmCurrent', '70', 'mA', six, sd, { verifier: 'Reviewer B' }),
    fact('test-hs-a', 'a-nac', 'nacCurrent', '70', 'mA', six, sd),
    fact('test-hs-a', 'a-slc', 'slcCurrent', '0', 'mA', {}, sd),
    fact('test-hs-a', 'a-aux', 'auxiliaryCurrent', '0', 'mA', {}, sd),
    fact('test-hs-a', 'a-other', 'otherCurrent', '0', 'mA', {}, sd),
  ])
  const hsB = model('test-hs-b', 'TEST-HS-B', 'notification-appliance', [
    fact('test-hs-b', 'b-standby', 'standbyCurrent', '12', 'mA', {}, sd, { verifier: 'Reviewer B' }),
    fact('test-hs-b', 'b-nac', 'nacCurrent', '95', 'mA', six, sd),
  ])
  // Partial-facts model: only standby is documented; every other supported field stays unavailable.
  const hsP = model('test-hs-p', 'TEST-HS-P', 'notification-appliance', [
    fact('test-hs-p', 'p2-standby', 'standbyCurrent', '9', 'mA', {}, sd, { verifier: 'Reviewer B' }),
  ])
  const slc = model('test-slc-1', 'TEST-SLC-1', 'initiating-device', [
    fact('test-slc-1', 's-standby', 'standbyCurrent', '2', 'mA', {}, sd, { verifier: 'Reviewer B' }),
    fact('test-slc-1', 's-alarm', 'alarmCurrent', '2', 'mA', {}, sd),
    fact('test-slc-1', 's-slc', 'slcCurrent', '2', 'mA', {}, sd),
    fact('test-slc-1', 's-addr', 'addresses', '1', 'count', {}, sd),
    fact('test-slc-1', 's-nac', 'nacCurrent', '0', 'mA', {}, sd),
    fact('test-slc-1', 's-aux', 'auxiliaryCurrent', '0', 'mA', {}, sd),
    fact('test-slc-1', 's-other', 'otherCurrent', '0', 'mA', {}, sd),
  ])
  const pair = (id, appliance, extras = {}) => ({
    id, revision: 1, circuitType: extras.circuitType ?? 'NAC', settings: { ...six },
    prohibition: extras.prohibition ?? false,
    participants: [
      { role: 'panel', manufacturer: 'Synthetic', model: 'TEST-P1', modelRevision: 1 },
      { role: 'appliance', manufacturer: 'Synthetic', model: appliance, modelRevision: 1 },
    ],
    requiredModules: [], endOfLineConditions: [],
    countLimit: extras.countLimit ?? 8,
    currentLimit: extras.currentLimit === undefined ? { value: '1000', unit: 'mA' } : extras.currentLimit,
    factIds: extras.factIds ?? ['a-alarm'],
    verification: 'source-checked', conflicts: [],
  })
  const compatibility = [
    pair('test-nac-hs-a', 'TEST-HS-A', { factIds: ['a-nac', 'a-alarm'] }),
    pair('test-nac-hs-b-prohibited', 'TEST-HS-B', { prohibition: true, factIds: ['b-nac', 'b-standby'] }),
    pair('test-slc-slc-1', 'TEST-SLC-1', {
      circuitType: 'SLC', countLimit: 16, currentLimit: { value: '500', unit: 'mA' }, factIds: ['s-slc', 's-standby'],
    }),
    pair('test-nac-hs-p', 'TEST-HS-P', { factIds: ['p2-standby', 'p-standby'], currentLimit: null }),
  ]
  const withoutDigest = {
    kind: 'catalog', id: 'test.equipment', revision: 1,
    sources: [source], models: [panel, panel2, hsA, hsB, hsP, slc], compatibility,
    createdAt: '2026-12-16T00:00:00.000Z', createdBy: 'Fixture',
    reason: 'Synthetic equipment fixture', rollbackOf: null,
  }
  return { ...withoutDigest, digest: await contentDigest(withoutDigest) }
}

export function equipmentProject() {
  const device = (kind, label, x) => ({
    id: crypto.randomUUID(), kind, label, at: { x, y: 10 }, angle: 0, locked: false,
  })
  return {
    id: crypto.randomUUID(), schema: 1, name: 'Equipment fixture', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{
      id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1100, height: 680,
      scale: null,
      devices: [
        device('HS', 'HS-01', 10), device('HS', 'HS-02', 20), device('HS', 'HS-03', 30),
        device('S', 'S-01', 40), device('S', 'S-02', 50),
      ],
      routes: [],
    }],
    worksheet: { hours: 24, minutes: 30, factor: 1.2, battery: 7, aux: 50, other: 0 },
  }
}
