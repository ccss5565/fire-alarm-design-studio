import { contentDigest } from '../../shared/canonical.ts'

export const syntheticSource = (overrides = {}) => ({
  id: 'synthetic-doc',
  packageId: 'synthetic.catalog',
  publisher: 'Synthetic Publisher',
  title: 'Synthetic Ratings',
  documentNumber: 'DOC-1',
  revision: 'A',
  publishedAt: null,
  effectiveAt: null,
  ecn: null,
  landingUrl: 'https://example.invalid/source',
  downloadUrl: null,
  region: 'Test',
  applicability: ['Synthetic Panel A'],
  originalSha256: 'c'.repeat(64),
  mediaType: 'application/pdf',
  byteCount: 100,
  attachmentId: null,
  retrievedAt: '2026-12-13T00:00:00.000Z',
  retrievalMethod: 'synthetic-fixture',
  lawfulCacheBasis: 'Synthetic test data only',
  currentnessCheckedAt: '2026-12-13',
  currentness: 'current',
  verification: 'source-checked',
  reviewer: 'Reviewer A',
  reviewReference: 'Synthetic review 1',
  ...overrides,
})

const sourceRevisionDigest = await contentDigest(syntheticSource())

export const syntheticFact = (overrides = {}) => ({
  id: 'synthetic-current',
  revision: 1,
  subjectId: 'synthetic-panel',
  fieldPath: 'alarmCurrent',
  value: '0.500',
  unit: 'A',
  conditions: { waveform: 'filtered-dc', candela: '15' },
  source: { documentId: 'synthetic-doc', revision: 'A', digest: sourceRevisionDigest },
  locator: {
    pageLabel: '2',
    pdfPageIndex: 2,
    section: null,
    table: 'Ratings',
    figure: null,
    row: 'Panel A',
    column: 'Alarm',
    note: null,
  },
  excerpt: null,
  applicability: [],
  exceptions: [],
  unresolvedQuestions: [],
  extraction: 'manual-transcription',
  verification: 'source-checked',
  verifier: 'Reviewer A',
  verifiedAt: '2026-12-13T00:00:00.000Z',
  reviewNote: 'Compared synthetic row',
  supersedes: null,
  supersededBy: null,
  ...overrides,
})

export const syntheticModel = (overrides = {}) => ({
  id: 'synthetic-panel',
  revision: 1,
  manufacturer: 'Synthetic',
  family: 'Test Family',
  model: 'Panel A',
  deviceClass: 'panel',
  lifecycle: 'unknown',
  region: 'Test',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['DOC-1 A'],
  listingFactIds: [],
  factIds: ['synthetic-current'],
  facts: [syntheticFact()],
  customOrigin: null,
  verification: 'source-checked',
  ...overrides,
})

export function syntheticCatalogContent() {
  return { sources: [syntheticSource()], models: [syntheticModel()], compatibility: [] }
}

const packageWithoutDigest = {
  kind: 'catalog',
  id: 'synthetic.catalog',
  revision: 1,
  ...syntheticCatalogContent(),
  createdAt: '2026-12-13T00:00:00.000Z',
  createdBy: 'Fixture',
  reason: 'Synthetic fixture',
  rollbackOf: null,
}

export const syntheticPackage = {
  ...packageWithoutDigest,
  digest: await contentDigest(packageWithoutDigest),
}

const applianceSource = syntheticSource({
  packageId: 'synthetic.appliance',
  applicability: ['Synthetic Appliance B'],
})
const applianceDigest = await contentDigest(applianceSource)
const applianceWithoutDigest = {
  ...packageWithoutDigest,
  id: 'synthetic.appliance',
  sources: [applianceSource],
  models: [
    syntheticModel({
      id: 'synthetic-hs',
      model: 'Appliance B',
      deviceClass: 'notification-appliance',
      factIds: ['synthetic-current'],
      facts: [
        syntheticFact({
          subjectId: 'synthetic-hs',
          source: {
            documentId: applianceSource.id,
            revision: applianceSource.revision,
            digest: applianceDigest,
          },
          fieldPath: 'nacCurrent',
          value: '500',
          unit: 'mA',
        }),
      ],
    }),
  ],
}

export const syntheticAppliancePackage = {
  ...applianceWithoutDigest,
  digest: await contentDigest(applianceWithoutDigest),
}

export const syntheticPin = () => ({
  packageId: syntheticPackage.id,
  revision: syntheticPackage.revision,
  digest: syntheticPackage.digest,
})

export const syntheticHornStrobe = () => ({
  id: crypto.randomUUID(),
  kind: 'HS',
  angle: 0,
  label: 'Synthetic HS',
  at: { x: 10, y: 10 },
  locked: false,
})

export async function publishSyntheticPackage(store) {
  const draft = store.createDraft({
    kind: 'catalog',
    packageId: 'synthetic.catalog',
    baseRevision: 0,
    actor: 'Fixture',
    reason: 'Synthetic fixture',
  })
  store.updateDraft(draft.id, 1, syntheticCatalogContent(), 'Fixture')
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared synthetic document and row')
  return store.publishDraft(draft.id, 3, 'Fixture', 'Publish synthetic fixture')
}

export const unavailableCatalog = {
  getPackage() {
    const error = Error('source-unavailable')
    error.code = 'source-unavailable'
    throw error
  },
}
