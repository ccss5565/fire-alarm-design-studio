import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { contentDigest } from '../../shared/canonical.ts'
import { createRoomReview, reviewRoom } from '../../shared/roomInference.ts'
import {
  realCatalogContent,
  realHsModel,
  realIpaModel,
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticPanel,
} from './m7-catalog.mjs'

// Independently authored, conspicuously synthetic schema-1 projects.
// Fixed identities and coordinates make structural comparisons repeatable.

export const syntheticPlanSourceAlpha = {
  sourceId: '10000000-0000-4000-8000-000000000003',
  filename: 'synthetic-alpha.pdf',
  sha256: '11'.repeat(32),
  page: 1,
  widthPt: '720',
  heightPt: '540',
  transform: ['1', '0', '0', '-1', '0', '540'],
}

export const syntheticPlanSourceBeta = {
  sourceId: '20000000-0000-4000-8000-000000000003',
  filename: 'synthetic-beta.pdf',
  sha256: '22'.repeat(32),
  page: 2,
  widthPt: '800',
  heightPt: '600',
  transform: ['1', '0', '0', '-1', '0', '600'],
}

export const syntheticProjectAlpha = {
  schema: 1,
  id: '10000000-0000-4000-8000-000000000001',
  name: 'Synthetic Plan Alpha',
  address: '',
  jurisdiction: 'Synthetic jurisdiction A',
  occupancy: 'Residential',
  work: 'New construction',
  sources: [{
    id: syntheticPlanSourceAlpha.sourceId,
    name: syntheticPlanSourceAlpha.filename,
    type: 'pdf',
    base64: 'JVBERi0xLjQK',
  }],
  floors: [{
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Alpha Floor',
    base: 'blank',
    source: syntheticPlanSourceAlpha.sourceId,
    page: syntheticPlanSourceAlpha.page,
    width: 1000,
    height: 800,
    scale: {
      a: { x: 40, y: 40 },
      b: { x: 140, y: 40 },
      feet: 10,
      confirmed: true,
      reference: 'Synthetic Alpha dimension',
    },
    devices: [
      {
        id: '10000000-0000-4000-8000-000000000005',
        label: 'Alpha smoke north',
        kind: 'S',
        at: { x: 120, y: 100 },
        angle: 0,
        locked: false,
      },
      {
        id: '10000000-0000-4000-8000-000000000006',
        label: 'Alpha notification east',
        kind: 'HS',
        at: { x: 280, y: 180 },
        angle: 90,
        locked: false,
      },
    ],
    routes: [{
      id: '10000000-0000-4000-8000-000000000004',
      label: 'Alpha review room',
      kind: 'Room',
      points: [
        { x: 80, y: 60 },
        { x: 320, y: 60 },
        { x: 320, y: 240 },
        { x: 80, y: 240 },
      ],
      locked: false,
    }],
  }],
}

export const syntheticProjectBeta = {
  schema: 1,
  id: '20000000-0000-4000-8000-000000000001',
  name: 'Synthetic Plan Beta',
  address: '',
  jurisdiction: 'Synthetic jurisdiction B',
  occupancy: 'Commercial',
  work: 'New construction',
  sources: [{
    id: syntheticPlanSourceBeta.sourceId,
    name: syntheticPlanSourceBeta.filename,
    type: 'pdf',
    base64: 'JVBERi0xLjQK',
  }],
  floors: [{
    id: '20000000-0000-4000-8000-000000000002',
    name: 'Beta Floor',
    base: 'blank',
    source: syntheticPlanSourceBeta.sourceId,
    page: syntheticPlanSourceBeta.page,
    width: 1000,
    height: 800,
    scale: {
      a: { x: 90, y: 110 },
      b: { x: 190, y: 110 },
      feet: 10,
      confirmed: true,
      reference: 'Synthetic Beta dimension',
    },
    devices: [
      {
        id: '20000000-0000-4000-8000-000000000005',
        label: 'Beta detector north',
        kind: 'S',
        at: { x: 220, y: 160 },
        angle: 0,
        locked: false,
      },
      {
        id: '20000000-0000-4000-8000-000000000006',
        label: 'Beta appliance east',
        kind: 'HS',
        at: { x: 380, y: 240 },
        angle: 90,
        locked: false,
      },
    ],
    routes: [{
      id: '20000000-0000-4000-8000-000000000004',
      label: 'Beta review room',
      kind: 'Room',
      points: [
        { x: 180, y: 120 },
        { x: 420, y: 120 },
        { x: 420, y: 300 },
        { x: 180, y: 300 },
      ],
      locked: false,
    }],
  }],
}


// This matrix is authored from the reviewed FA-1 legend and FA-5/FA-18 EOL
// review, independently of the production registry declaration.
export const expectedReferenceSymbolSelections = [
  { id: 'potter-pe-hsw-wall', semantic: 'wall-horn-strobe', mounting: 'wall', manufacturer: 'Potter', model: 'PE-HSW' },
  { id: 'potter-pe-hsw-ceiling', semantic: 'ceiling-horn-strobe', mounting: 'ceiling', manufacturer: 'Potter', model: 'PE-HSW' },
  { id: 'potter-pe-4xhs-fr-wall', semantic: 'wall-weatherproof-horn-strobe', mounting: 'wall', manufacturer: 'Potter', model: 'PE-4XHS-FR' },
  { id: 'potter-pe-stw-wall', semantic: 'wall-strobe', mounting: 'wall', manufacturer: 'Potter', model: 'PE-STW' },
  { id: 'potter-pe-stw-ceiling', semantic: 'ceiling-strobe', mounting: 'ceiling', manufacturer: 'Potter', model: 'PE-STW' },
  { id: 'potter-pe-lfhnw-wall', semantic: 'low-frequency-sounder', mounting: 'wall', manufacturer: 'Potter', model: 'PE-LFHNW' },
  { id: 'potter-pad300-pd-ceiling', semantic: 'smoke-detector', mounting: 'ceiling', manufacturer: 'Potter', model: 'PAD300-PD' },
  { id: 'potter-pad300-hd-ceiling', semantic: 'heat-detector', mounting: 'ceiling', manufacturer: 'Potter', model: 'PAD300-HD' },
  { id: 'potter-pad100-psda-wall', semantic: 'pull-station', mounting: 'wall', manufacturer: 'Potter', model: 'PAD100-PSDA' },
  { id: 'potter-pad100-rm-wall', semantic: 'relay-module', mounting: 'wall', manufacturer: 'Potter', model: 'PAD100-RM' },
  { id: 'potter-pad100-sim-wall', semantic: 'monitor-module', mounting: 'wall', manufacturer: 'Potter', model: 'PAD100-SIM' },
  { id: 'potter-afc-1000-wall', semantic: 'fire-alarm-control-panel', mounting: 'wall', manufacturer: 'Potter', model: 'AFC-1000' },
  { id: 'potter-psn-1000e-wall', semantic: 'remote-nac-power-supply', mounting: 'wall', manufacturer: 'Potter', model: 'PSN-1000(E)' },
]

function pngCrc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii')
  const chunk = Buffer.alloc(12 + data.length)
  chunk.writeUInt32BE(data.length, 0)
  typeBytes.copy(chunk, 4)
  data.copy(chunk, 8)
  chunk.writeUInt32BE(pngCrc32(Buffer.concat([typeBytes, data])), 8 + data.length)
  return chunk
}

// Complete, tiny RGBA PNGs generated locally; no owner or third-party image
// bytes enter public fixtures. Non-square defaults exercise aspect retention.
export function syntheticPngBase64(width = 4, height = 2) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error('Synthetic PNG dimensions must be positive integers.')
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const scanlines = Buffer.alloc((width * 4 + 1) * height)
  for (let row = 0; row < height; row += 1) scanlines.fill(0x20 + row, row * (width * 4 + 1) + 1, (row + 1) * (width * 4 + 1))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]).toString('base64')
}

export function syntheticCompanyTemplateInput() {
  const base64 = syntheticPngBase64()
  return {
    id: 'synthetic-company-template-fixture',
    revision: 1,
    companyName: 'SYNTHETIC FIXTURE COMPANY — NOT A REAL BUSINESS',
    contactLines: ['Synthetic contact line only', 'No real contact details'],
    logo: {
      mediaType: 'image/png',
      base64,
      sha256: createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex'),
      widthPx: 4,
      heightPx: 2,
    },
    sheet: { widthPt: '2160', heightPt: '3024', borderInsetPt: '36' },
    titleBlock: { x: '1440', y: '36', width: '684', height: '432' },
    revisionBlock: { x: '1440', y: '468', width: '684', height: '216' },
    notes: ['SYNTHETIC TEST NOTE — NOT FOR CONSTRUCTION'],
    statusWording: 'Synthetic unresolved test status',
    identityConvention: {
      floorToken: 'TEST-FLOOR',
      areaToken: 'TEST-AREA',
      labelPrefixes: { S: 'TEST-S', H: 'TEST-H', HS: 'TEST-HS', V: 'TEST-V', F: 'TEST-F', M: 'TEST-M', P: 'TEST-P' },
      circuitPrefixes: { NAC: 'TEST-NAC', SLC: 'TEST-SLC', 'P-Link': 'TEST-PLINK' },
    },
    layoutVersion: 'fa-floor-sheet@1',
  }
}


const requirementCodeProfile = () => ({
  jurisdiction: 'Synthetic jurisdiction',
  projectDate: '2026-12-20',
  adoptedEdition: 'Synthetic adopted edition 1',
  amendments: ['Synthetic amendment A'],
  effectiveDates: ['2026-01-01'],
  evidence: ['Synthetic adoption evidence; not a real code requirement'],
  verification: 'engineering-reviewed',
})

async function seal(value) {
  const unsigned = structuredClone(value)
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

export async function syntheticRequirementDefinition(overrides = {}) {
  const packageId = overrides.packageId ?? 'synthetic.generation.requirements'
  const source = {
    id: 'synthetic-bedroom-requirement-source',
    packageId,
    publisher: 'SYNTHETIC ONLY — not an AHJ or manufacturer',
    title: 'Synthetic bedroom requirement evidence',
    documentNumber: 'SYNTHETIC-BEDROOM-1',
    revision: 'SYN-2026-1',
    publishedAt: null,
    effectiveAt: null,
    ecn: null,
    landingUrl: 'https://example.invalid/synthetic-bedroom-requirements',
    downloadUrl: null,
    region: 'SYNTHETIC TEST ONLY',
    applicability: ['Synthetic confirmed bedrooms only; no real code requirement'],
    originalSha256: null,
    mediaType: null,
    byteCount: null,
    attachmentId: null,
    retrievedAt: '2026-12-20T00:00:00.000Z',
    retrievalMethod: 'synthetic-fixture',
    lawfulCacheBasis: 'Synthetic original; no third-party source bytes',
    currentnessCheckedAt: null,
    currentness: 'unknown',
    verification: 'source-checked',
    reviewer: 'Synthetic Source Reviewer',
    reviewReference: 'Synthetic G3 comparison only',
  }
  const sourceDigest = await contentDigest(source)
  const locator = {
    pageLabel: '7', pdfPageIndex: 7, section: 'Synthetic sleeping rooms',
    table: 'Synthetic room inputs', figure: null, row: 'Confirmed bedroom',
    column: 'Synthetic requirement', note: 'Synthetic pinpoint only',
  }
  const ceilingFact = {
    id: 'synthetic-bedroom-ceiling-height', revision: 1,
    subjectId: 'room-bedroom', fieldPath: 'ceilingHeightFt',
    value: '10', unit: 'ft',
    conditions: { scope: 'room', detectionId: 'room-bedroom', roomType: 'bedroom' },
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    locator, excerpt: null,
    applicability: ['Synthetic confirmed bedrooms only'],
    exceptions: [], unresolvedQuestions: [], extraction: 'manual-transcription',
    verification: 'source-checked', verifier: 'Synthetic Source Reviewer',
    verifiedAt: '2026-12-20T00:00:00.000Z', reviewNote: 'Synthetic source comparison only',
    supersedes: null, supersededBy: null,
  }
  const definition = {
    id: 'synthetic.bedroom.low-frequency-hs', packageId, revision: 1,
    title: 'Synthetic bedroom low-frequency audible and visible requirement',
    kind: 'adopted-code', operation: 'room-device-requirement', operationVersion: 1,
    applicability: { op: 'eq', path: 'room.type', value: 'bedroom' },
    inputs: {
      ceilingHeightFt: { type: 'decimal', unit: 'ft', sourceRequired: true },
      obstructions: { type: 'boolean', unit: null, sourceRequired: true },
      sharedCircuitResolved: { type: 'boolean', unit: null, sourceRequired: true },
    },
    requirement: {
      scope: 'room', family: 'HS', semantic: 'synthetic-low-frequency-horn-strobe',
      mounting: 'wall', quantity: 'one-per-room',
      configurationConstraints: { tone: 'low-frequency-520hz', sharedCircuit: 'resolved-exactly' },
    },
    exceptions: [], unresolvedConditions: [],
    explanation: 'Conspicuously synthetic room requirement for software verification only; never an adopted requirement.',
    sources: [source], sourceLocators: [locator], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: 'Synthetic jurisdiction',
    adoptedEdition: 'Synthetic adopted edition 1', amendments: ['Synthetic amendment A'],
    effectiveApplicability: 'Synthetic project dated 2026-12-20 with confirmed bedroom review',
    ...overrides,
    sources: overrides.sources ?? [source],
    sourceLocators: overrides.sourceLocators ?? [locator],
  }
  return { definition: await seal(definition), source, ceilingFact }
}

export async function syntheticBedroomRequirementFixture(options = {}) {
  const packageId = options.packageId ?? 'synthetic.generation.requirements'
  const built = await syntheticRequirementDefinition({
    ...options.definitionOverrides,
    packageId,
  })
  const definition = built.definition
  const systemBuilt = await syntheticRequirementDefinition({
    packageId,
    id: 'synthetic.system.panel', kind: 'studio-policy',
    title: 'Synthetic system panel requirement',
    applicability: { op: 'always' },
    inputs: { sharedCircuitResolved: { type: 'boolean', unit: null, sourceRequired: true } },
    requirement: {
      scope: 'system', family: 'P', semantic: 'synthetic-fire-alarm-control-panel',
      mounting: 'wall', quantity: 'one-per-system', configurationConstraints: {},
    },
    jurisdiction: null, adoptedEdition: null, amendments: [], effectiveApplicability: null,
    sources: [{ ...built.source, id: 'synthetic-system-source' }],
    sourceLocators: [{ ...built.ceilingFact.locator, row: 'Synthetic system scope' }],
  })
  const codeProfile = requirementCodeProfile()
  const pkg = await seal({
    kind: 'rules', id: packageId, revision: 1, definitions: [],
    requirementDefinitions: [definition, systemBuilt.definition], codeProfile,
    createdAt: '2026-12-20T00:00:00.000Z', createdBy: 'Synthetic fixture',
    reason: 'Synthetic generation requirements only', rollbackOf: null,
    ...options.packageOverrides,
  })
  const roomUnsigned = {
    detectionId: 'room-bedroom', algorithm: 'planar-wall-faces@1',
    sourceSha256: '31'.repeat(32), page: 1, sourcePathIds: ['synthetic-wall'],
    labelTextIds: ['synthetic-label'], labelEvidence: [{ textId: 'synthetic-label', label: 'Bedroom' }],
    polygon: [{ x: '0', y: '0' }, { x: '120', y: '0' }, { x: '120', y: '120' }, { x: '0', y: '120' }],
    openings: [], features: [], confidence: 'Synthetic closed room', alternatives: [], unresolved: [],
  }
  const room = { ...roomUnsigned, digest: await contentDigest(roomUnsigned) }
  const detectionUnsigned = {
    policy: {
      algorithm: 'planar-wall-faces@1', maxEndpointGapPt: '0.75', maxCollinearOffsetPt: '0.5',
      minSegmentLengthPt: '0.25', maxFaces: 1000, maxRoomVertices: 200,
    },
    rooms: [room], findings: [],
  }
  const detection = { ...detectionUnsigned, digest: await contentDigest(detectionUnsigned) }
  const pending = await createRoomReview([room])
  const reviewState = await reviewRoom(pending, { type: 'next', roomType: 'bedroom', displayLabel: 'Synthetic Bedroom' })
  const attestation = (gate, decision, overrides = {}) => ({
    id: `synthetic-requirement-${gate.toLowerCase()}-${decision}`, kind: 'rules',
    packageId: pkg.id, revision: pkg.revision, digest: pkg.digest,
    reviewer: gate === 'G3' ? 'Synthetic Source Reviewer' : 'Synthetic Professional Reviewer',
    gate, subjectDigest: pkg.digest, decision, scope: 'room-device-requirement@1',
    at: '2026-12-20T01:00:00.000Z',
    note: 'Synthetic software review only; no engineering approval.', ...overrides,
  })
  const checked = (value, unit = null, factId) => ({
    value, unit, verification: 'source-checked', ...(factId ? { factId } : {}),
  })
  const fixture = {
    pkg,
    seed: {
      algorithm: 'studio-plan-generation@1', baseRevision: 1,
      floorId: '30000000-0000-4000-8000-000000000002', sourceSha256: '31'.repeat(32),
      extractionDigest: '32'.repeat(32), scaleDigest: '33'.repeat(32),
      roomReviewDigest: reviewState.digest, equipmentDigest: '34'.repeat(32),
      templateDigest: '35'.repeat(32), symbolRegistryDigest: '36'.repeat(32),
    },
    codeProfile,
    review: { comparisons: [attestation('G3', 'reconciled')], reviews: [attestation('G4', 'reviewed')] },
    detection, reviewState, projectFacts: { project: { sharedCircuitResolved: true } },
    inputsByRoom: {
      'room-bedroom': {
        ceilingHeightFt: checked('10', 'ft', built.ceilingFact.id),
        obstructions: checked(false), sharedCircuitResolved: checked(true),
      },
    },
    systemInputs: { sharedCircuitResolved: checked(true) },
    sourceFacts: [built.ceilingFact],
  }
  return { ...fixture, ...options.overrides }
}

const catalogPin = (pkg) => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest })

export function syntheticGenerationEquipmentSelection(model = syntheticHs15, pkg = syntheticCatalogPackage, overrides = {}) {
  const configuration = model.configurations[0]
  return {
    panel: { package: catalogPin(pkg), modelId: syntheticPanel.id, modelRevision: syntheticPanel.revision },
    groups: [{
      id: `synthetic-generation-${model.id}`, package: catalogPin(pkg),
      modelId: model.id, modelRevision: model.revision, intendedUse: 'NAC',
      settings: structuredClone(configuration.settings),
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [],
      deviceIds: ['30000000-0000-4000-8000-000000000010'],
    }],
    ...overrides,
  }
}

export async function realInspectionEquipmentFixture() {
  const unsigned = {
    kind: 'catalog', id: 'm7.real.inspection', revision: 1, ...realCatalogContent(),
    createdAt: '2026-12-20T00:00:00.000Z', createdBy: 'Synthetic orchestration around real inspection records',
    reason: 'Real incomplete evidence remains inspectable and blocked', rollbackOf: null,
  }
  const pkg = await seal(unsigned)
  const configuration = realHsModel.configurations[0]
  return {
    packages: [pkg],
    selection: {
      panel: { package: catalogPin(pkg), modelId: realIpaModel.id, modelRevision: realIpaModel.revision },
      groups: [{
        id: 'real-inspection-must-block', package: catalogPin(pkg), modelId: realHsModel.id,
        modelRevision: realHsModel.revision, intendedUse: 'NAC',
        settings: Object.fromEntries(Object.entries(configuration.settings).map(([key, value]) => [key, value ?? 'unverified-not-selectable'])),
        configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
        modules: [], endOfLineConditions: [], deviceIds: ['30000000-0000-4000-8000-000000000011'],
      }],
    },
  }
}
