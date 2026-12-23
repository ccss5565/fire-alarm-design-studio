import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { canonicalize, contentDigest } from '../../shared/canonical.ts'
import { createRoomReview, reviewRoom } from '../../shared/roomInference.ts'
import {
  realCatalogContent,
  realHsModel,
  realIpaModel,
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticM7Source,
  syntheticPanel,
} from './m7-catalog.mjs'
import { createCompanyTemplate } from '../../shared/companyTemplate.ts'
import { generateRequirementPlacements, materializeGenerationPlacements } from '../../shared/generationPlacement.ts'
import { allocateGenerationIdentities } from '../../shared/generationIdentity.ts'
import { syntheticFact } from './catalog.mjs'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './placement-rules.mjs'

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


// Task 9: independent, conspicuously synthetic version-3 placement evidence.
// These helpers do not mutate or reuse the historical v1/v2 fixture objects.
const v3Families = ['S', 'H', 'F', 'HS', 'V', 'M', 'P']
const v3FamilyOrder = new Map(v3Families.map((family, index) => [family, index]))
const v3FloorId = '30000000-0000-4000-8000-000000000002'
const v3RoomRouteId = '30000000-0000-4000-8000-000000000020'
const v3GeneratedBy = 'SYNTHETIC generation administrator'
const v3GeneratedAt = '2026-12-20T03:00:00.000Z'

function v3ConfigurationConditions(configuration) {
  return {
    ...configuration.settings,
    ...Object.fromEntries(Object.entries(configuration.supplementalConditions)
      .filter(([key]) => key !== 'switchPositions')),
    ...Object.fromEntries(Object.entries(configuration.supplementalConditions.switchPositions ?? {})
      .map(([key, value]) => [`switch.${key}`, value])),
  }
}

function syntheticManual(bytes, id) {
  if (!bytes) return {}
  return {
    originalSha256: createHash('sha256').update(bytes).digest('hex'),
    byteCount: bytes.length, mediaType: 'application/pdf', attachmentId: id,
  }
}

async function syntheticV3Model(family, options) {
  const modelId = options.powerSupply ? 'syn-v3-remote-supply' : `syn-v3-${family.toLowerCase()}`
  const source = {
    ...structuredClone(syntheticM7Source), ...syntheticManual(options.manual, modelId), id: `${modelId}-source`,
    packageId: 'synthetic.v3.catalog', title: `SYNTHETIC v3 ${family} evidence`,
  }
  const sourceDigest = await contentDigest(source)
  const lowFrequency = options.lowFrequency !== false
  const settings = {
    waveform: 'synthetic-regulated-dc', candela: '15',
    tone: family === 'HS' && lowFrequency ? 'synthetic-low-frequency-520hz' : 'synthetic-temporal-3-high',
    mode: `synthetic-${family.toLowerCase()}`, sync: 'synchronous', voltage: 'synthetic-24-vdc',
  }
  const supplementalConditions = { mounting: options.mounting ?? (family === 'HS' ? 'ceiling' : 'wall') }
  const conditionBase = { ...settings, ...supplementalConditions }
  const facts = []
  const fact = (id, fieldPath, value, unit, conditions = {}) => {
    const row = {
      id: `${modelId}-${id}`, revision: 1, subjectId: modelId, fieldPath, value, unit,
      conditions: { ...conditionBase, ...conditions },
      source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
      locator: {
        pageLabel: '1', pdfPageIndex: 1, section: 'SYNTHETIC v3 evidence', table: family,
        figure: null, row: id, column: 'Synthetic value', note: null,
      },
      excerpt: null, applicability: ['SYNTHETIC Task 9 software verification only'], exceptions: [],
      unresolvedQuestions: [], extraction: 'manual-transcription', verification: 'source-checked',
      verifier: 'SYNTHETIC v3 reviewer', verifiedAt: '2026-12-20T00:00:00.000Z',
      reviewNote: 'Synthetic evidence only; not a manufacturer or engineering claim',
      supersedes: null, supersededBy: null,
    }
    facts.push(row)
    return row
  }
  const referenceSymbols = {
    S: ['smoke-detector', 'ceiling', 'PAD300-PD'],
    H: ['heat-detector', 'ceiling', 'PAD300-HD'],
    F: ['pull-station', 'wall', 'PAD100-PSDA'],
    HS: [options.ceilingHornStrobe === false ? 'wall-horn-strobe' : 'ceiling-horn-strobe',
      options.ceilingHornStrobe === false ? 'wall' : 'ceiling', 'PE-HSW'],
    V: ['wall-strobe', 'wall', 'PE-STW'],
    M: ['relay-module', 'wall', 'PAD100-RM'],
    P: [options.powerSupply ? 'remote-nac-power-supply' : 'fire-alarm-control-panel', 'wall',
      options.powerSupply ? 'PSN-1000(E)' : 'AFC-1000'],
  }
  const reference = options.referenceSymbolModels ? referenceSymbols[family] : null
  const semantic = options.semantic ?? reference?.[0] ?? `synthetic-${family.toLowerCase()}-device`
  const mounting = reference?.[1] ?? supplementalConditions.mounting
  supplementalConditions.mounting = mounting
  fact('requirement', 'placement.requirement', '1', semantic, { family, mounting })
  const currentPath = family === 'V' || family === 'HS' ? 'nacCurrent' : 'slcCurrent'
  const current = fact('published-current', currentPath, family === 'V' || family === 'HS' ? '61' : '5',
    family === 'V' || family === 'HS' ? 'mA' : 'mA')
  if (options.includeRoutingInputs && (family === 'V' || family === 'HS')) {
    fact('circuit-wire', 'circuit.wire', '1', 'SYNTHETIC 18 AWG pair')
    fact('circuit-ohms', 'circuit.ohmsPer1000Ft', '8', 'ohm/1000 ft')
    fact('circuit-volts', 'circuit.sourceVolts', '24', 'V')
    fact('circuit-minimum', 'circuit.minimumVolts', '16', 'V')
    fact('circuit-ampacity', 'circuit.ampacity', '3', 'A')
    fact('circuit-radial', 'circuit.radial', '1', 'true')
    if (options.includeEolEvidence) fact('circuit-eol', 'endOfLine.device', '1', 'reference-nac-end-of-line')
  }
  if (options.includePreparedLoads) {
    fact('standby', 'standbyCurrent', '11', 'mA')
    fact('alarm', 'alarmCurrent', '12', 'mA')
    fact('aux', 'auxiliaryCurrent', '13', 'mA')
    fact('other', 'otherCurrent', '14', 'mA')
  }
  if (family === 'V' || family === 'HS') {
    fact('coverage', 'coverage.visibleAreaSqFt', options.coverage ?? '800', 'sq ft')
    fact('mounting', 'mounting', '1', 'synthetic-mounting')
    if (options.toneEvidence !== false) fact('tone', 'tone', '1', 'synthetic-tone')
  }
  const nonAddressable = family === 'V' || family === 'HS' || options.powerSupply === true
  const addressMode = options.addressMode ?? (nonAddressable ? 'non-addressable' : 'addressable')
  if (options.addressEvidence !== 'missing') {
    fact('protocol', 'addressing.protocol', '1', options.powerSupply ? 'synthetic-p-link-v1' : 'synthetic-slc-v1')
    fact('mode', 'addressing.mode', '1', addressMode)
    if (addressMode === 'addressable') {
      fact('addresses', 'addresses', String(family === 'M' ? 2 : 1), 'addresses')
    }
  }
  const configurationUnsigned = {
    id: `${modelId}-complete`, revision: 1,
    label: `SYNTHETIC v3 ${family} exact configuration`, completeness: 'complete',
    settings, supplementalConditions,
    facts: facts.map((item) => ({ id: item.id, revision: item.revision })),
    evidence: facts.map((item) => ({
      factId: item.id, factRevision: item.revision, source: item.source,
      locator: item.locator, verification: item.verification,
    })),
  }
  const configuration = { ...configurationUnsigned, digest: await contentDigest(configurationUnsigned) }
  const model = {
    id: modelId, revision: 1, manufacturer: reference ? 'Potter' : 'SYNTHETIC ONLY', family: `SYNTHETIC ${family}`,
    model: reference?.[2] ?? `SYNTHETIC V3 ${family}`, deviceClass: family === 'P' ? 'panel'
      : family === 'M' ? 'module'
        : family === 'V' || family === 'HS' ? 'notification-appliance' : 'initiating-device',
    lifecycle: 'synthetic-only', region: 'SYNTHETIC TEST ONLY', hardwareRevisions: [], firmwareRevisions: [],
    manualRevisions: [`${source.documentNumber} ${source.revision}`], listingFactIds: [],
    factIds: facts.map((item) => item.id), facts, configurations: [configuration], customOrigin: null,
    verification: 'source-checked',
  }
  return { model, source, current, configuration, semantic, mounting }
}

async function syntheticV3Panel(options) {
  const panel = structuredClone(syntheticPanel)
  panel.id = 'syn-v3-panel'
  panel.model = 'SYNTHETIC V3 PANEL'
  const source = {
    ...structuredClone(syntheticM7Source), ...syntheticManual(options.manual, panel.id), id: 'syn-v3-panel-source', packageId: 'synthetic.v3.catalog',
    title: 'SYNTHETIC v3 panel protocol and capacity evidence',
  }
  const sourceDigest = await contentDigest(source)
  const panelFact = (id, fieldPath, value, unit, conditions) => ({
    id, revision: 1, subjectId: panel.id, fieldPath, value, unit, conditions,
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    locator: {
      pageLabel: '1', pdfPageIndex: 1, section: 'SYNTHETIC panel', table: 'Addressing',
      figure: null, row: id, column: 'Synthetic value', note: null,
    },
    excerpt: null, applicability: ['SYNTHETIC Task 9 only'], exceptions: [], unresolvedQuestions: [],
    extraction: 'manual-transcription', verification: 'source-checked', verifier: 'SYNTHETIC v3 reviewer',
    verifiedAt: '2026-12-20T00:00:00.000Z', reviewNote: 'Synthetic evidence only',
    supersedes: null, supersededBy: null,
  })
  panel.facts = [
    ...panel.facts.map((fact) => ({
      ...fact, subjectId: panel.id,
      source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    })),
  ]
  if (options.addressEvidence !== 'missing') {
    panel.facts.push(
      panelFact('syn-v3-panel-protocol', 'addressing.protocol', '1', 'synthetic-slc-v1', { protocol: 'synthetic-slc-v1' }),
      panelFact('syn-v3-panel-capacity', 'addressCapacity', String(options.addressCapacity ?? 20), 'addresses', { protocol: 'synthetic-slc-v1' }),
    )
  }
  if (options.includePowerSupply) {
    panel.facts.push(panelFact('syn-v3-panel-plink-protocol', 'addressing.protocol', '1', 'synthetic-p-link-v1', { protocol: 'synthetic-p-link-v1' }))
  }
  if (options.nacCircuitCount !== undefined) {
    panel.facts.push(panelFact('syn-v3-panel-nac-circuits', 'circuitCapacity.nac', String(options.nacCircuitCount), 'circuits', {}))
  }
  panel.factIds = panel.facts.map((fact) => fact.id)
  return { panel, source }
}

function syntheticV3Polygon(shape) {
  if (shape === 'cardinal-90') {
    return [{ x: '200', y: '0' }, { x: '200', y: '400' }, { x: '0', y: '400' }, { x: '0', y: '0' }]
  }
  if (shape === 'cardinal-180') {
    return [{ x: '400', y: '200' }, { x: '0', y: '200' }, { x: '0', y: '0' }, { x: '400', y: '0' }]
  }
  if (shape === 'cardinal-270') {
    return [{ x: '0', y: '400' }, { x: '0', y: '0' }, { x: '200', y: '0' }, { x: '200', y: '400' }]
  }
  if (shape === 'l-shaped') {
    return [{ x: '0', y: '0' }, { x: '400', y: '0' }, { x: '400', y: '100' },
      { x: '200', y: '100' }, { x: '200', y: '200' }, { x: '0', y: '200' }]
  }
  if (shape === 'rotated') {
    return [{ x: '100', y: '0' }, { x: '400', y: '100' }, { x: '300', y: '400' }, { x: '0', y: '300' }]
  }
  const points = [{ x: '0', y: '0' }, { x: '400', y: '0' }, { x: '400', y: '200' }, { x: '0', y: '200' }]
  return shape === 'closed' ? [...points, points[0]] : points
}

export async function syntheticGenerationPlacementInput(options = {}) {
  const modelKeys = [...(options.families ?? [...v3Families])]
  if (options.includePowerSupply) modelKeys.push('PS')
  const families = modelKeys.map(key => key === 'PS' ? 'P' : key)
  const shape = options.roomShape ?? 'rectangle'
  const roomOffset = options.roomOffset ?? [0, 0]
  const offsetPoint = (point) => ({
    x: String(Number(point.x) + Number(roomOffset[0])),
    y: String(Number(point.y) + Number(roomOffset[1])),
  })
  const polygon = syntheticV3Polygon(shape).map(offsetPoint)
  const detectionId = options.detectionId ?? 'room-v3-synthetic'
  const roomUnsigned = {
    detectionId, algorithm: 'planar-wall-faces@1', sourceSha256: options.sourceSha256 ?? '41'.repeat(32), page: 1,
    sourcePathIds: ['syn-v3-room'], labelTextIds: ['syn-v3-label'],
    labelEvidence: [{ textId: 'syn-v3-label', label: options.sleepingArea ? 'Bedroom' : 'Office' }],
    polygon,
    openings: options.routingOpenings ? options.routingOpenings.map((opening, index) => ({
      kind: 'door', sourcePathIds: opening.sourcePathIds ?? [opening.sourcePathId ?? `syn-v3-door-${index + 1}`], sourceTextIds: [],
      at: offsetPoint({ x: opening.x, y: opening.y }),
      evidence: ['SYNTHETIC detected door opening point'],
    })) : families.includes('F') ? [{
      kind: 'door', sourcePathIds: ['syn-v3-door'], sourceTextIds: [],
      at: shape === 'rectangle' || shape === 'closed' ? offsetPoint({ x: '400', y: '100' }) : { ...polygon[1] },
      evidence: ['SYNTHETIC detected door opening point'],
    }] : [],
    features: [], confidence: 'SYNTHETIC confirmed closed room', alternatives: [], unresolved: [],
  }
  const detectedRoom = await seal(roomUnsigned)
  const detection = await seal({
    policy: {
      algorithm: 'planar-wall-faces@1', maxEndpointGapPt: '0.75', maxCollinearOffsetPt: '0.5',
      minSegmentLengthPt: '0.25', maxFaces: 1000, maxRoomVertices: 200,
    },
    rooms: [detectedRoom], findings: [],
  })
  let review = await createRoomReview([detectedRoom])
  review = await reviewRoom(review, {
    type: 'next', roomType: options.sleepingArea ? 'bedroom' : 'office', displayLabel: 'SYNTHETIC v3 Room',
  })
  const scale = await seal({
    proposalDigest: '42'.repeat(32), selectedDimensionId: 'syn-v3-exterior-dimension', correctedText: null,
    conflictResolution: null, confirmedBy: v3GeneratedBy, confirmedAt: '2026-12-20T02:00:00.000Z',
    checks: [], findings: [], planFeetPerPdfPoint: { numerator: options.sheetScale ?? '0.9', denominator: '9' },
    paperInchesPerPlanFoot: { numerator: '1', denominator: '8' },
    ratioDenominator: { numerator: '96', denominator: '1' },
  })
  const identityTemplate = await syntheticIdentityTemplate()
  const seed = {
    algorithm: 'studio-plan-generation@1', baseRevision: options.baseRevision ?? 7, floorId: v3FloorId,
    sourceSha256: detectedRoom.sourceSha256, extractionDigest: '43'.repeat(32), scaleDigest: scale.digest,
    roomReviewDigest: review.digest, equipmentDigest: '44'.repeat(32), templateDigest: identityTemplate.digest,
    symbolRegistryDigest: '46'.repeat(32),
  }
  const codeProfile = syntheticPlacementCodeProfile()
  const project = {
    schema: 1, id: '30000000-0000-4000-8000-000000000001', name: 'SYNTHETIC v3 placement',
    address: '', jurisdiction: codeProfile.jurisdiction, occupancy: 'Commercial', work: 'New construction', sources: [],
    floors: [{
      id: v3FloorId, name: 'SYNTHETIC Floor A', base: 'blank', width: 10000, height: 10000,
      scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true, reference: 'SYNTHETIC confirmed scale' },
      devices: structuredClone(options.existingDevices ?? []), routes: structuredClone(options.existingRoutes ?? []),
    }],
    engineering: { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [], codeProfile },
  }
  if (options.otherFloorAddress !== undefined) {
    project.floors.push({
      id: '30000000-0000-4000-8000-000000000003', name: 'SYNTHETIC other floor', base: 'blank',
      width: 1000, height: 1000, scale: null, routes: [], devices: [{
        id: '30000000-0000-4000-8000-000000000099', label: 'SYNTHETIC existing addressed device', kind: 'S',
        at: { x: 1, y: 1 }, angle: 0, locked: false,
        load: { slcMa: 1, addresses: 1, address: options.otherFloorAddress },
      }],
    })
  }

  const builtModels = new Map()
  for (const key of modelKeys) {
    const family = key === 'PS' ? 'P' : key
    builtModels.set(key, await syntheticV3Model(family, {
      ...options,
      powerSupply: key === 'PS',
      mounting: family === 'HS' && options.ceilingHornStrobe !== false ? 'ceiling'
        : family === 'S' || family === 'H' ? 'ceiling' : 'wall',
      semantic: options.semanticByFamily?.[key],
    }))
  }
  const builtPanel = await syntheticV3Panel(options)
  const packageModels = [builtPanel.panel, ...[...builtModels.values()].map((built) => built.model)]
  const pkg = await seal({
    kind: 'catalog', id: 'synthetic.v3.catalog', revision: 1,
    sources: [builtPanel.source, ...[...builtModels.values()].map((built) => built.source)],
    models: packageModels, compatibility: [], createdAt: '2026-12-20T00:00:00.000Z',
    createdBy: 'SYNTHETIC v3 fixture', reason: 'SYNTHETIC Task 9 placement only', rollbackOf: null,
  })
  const packagePin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
  project.engineering.catalogPackages = [packagePin]

  const groups = []
  const groupsByFamily = {}
  for (const key of modelKeys) {
    const family = key === 'PS' ? 'P' : key
    const built = builtModels.get(key)
    const mappings = built.model.facts.filter((fact) => [
      'nacCurrent', 'slcCurrent', 'standbyCurrent', 'alarmCurrent', 'auxiliaryCurrent', 'otherCurrent',
      'nacMa', 'slcMa', 'addresses', 'coverage.visibleAreaSqFt', 'coverage.squareSideMax',
      'mounting', 'mounting.lensMin', 'mounting.lensMax', 'tone',
    ].includes(fact.fieldPath)).map((fact) => ({
      fact, path: ({
        nacCurrent: 'nacMa', slcCurrent: 'slcMa', standbyCurrent: 'standby',
        alarmCurrent: 'alarm', auxiliaryCurrent: 'aux', otherCurrent: 'other',
      })[fact.fieldPath] ?? fact.fieldPath,
    })).sort((left, right) => [
      'standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses',
      'coverage.visibleAreaSqFt', 'coverage.squareSideMax', 'mounting',
      'mounting.lensMin', 'mounting.lensMax', 'tone',
    ].indexOf(left.path) - [
      'standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses',
      'coverage.visibleAreaSqFt', 'coverage.squareSideMax', 'mounting',
      'mounting.lensMin', 'mounting.lensMax', 'tone',
    ].indexOf(right.path))
    const assertions = (family === 'V' || family === 'HS') &&
      (options.nacCountLimit !== undefined || options.nacCurrentLimit !== undefined) ? [{
      id: `syn-v3-${key.toLowerCase()}-nac-limit`, revision: 1, circuitType: 'NAC', settings: { ...built.configuration.settings }, prohibition: false,
      participants: [
        { role: 'panel', manufacturer: builtPanel.panel.manufacturer, model: builtPanel.panel.model, modelRevision: builtPanel.panel.revision },
        { role: 'device', manufacturer: built.model.manufacturer, model: built.model.model, modelRevision: built.model.revision },
      ],
      requiredModules: [], endOfLineConditions: [],
      countLimit: options.nacCountLimit ?? null,
      currentLimit: options.nacCurrentLimit === undefined ? null : { value: String(options.nacCurrentLimit), unit: 'mA' },
      factIds: [built.current.id], verification: 'source-checked', conflicts: [],
    }] : []
    const unsigned = {
      package: packagePin, model: built.model, configuration: built.configuration, mappings,
      compatibility: { state: 'compatible', assertionIds: assertions.length ? assertions.map(row => row.id) : ['syn-v3-exact-compatibility'] },
      assertions,
      derivedCurrent: options.includeDerivedAllowance ? {
        operation: 'decimal-sum@1', componentFacts: [
          { id: built.current.id, revision: 1 }, { id: built.current.id, revision: 1 },
        ], value: '999', unit: 'mA',
      } : null,
      allowance: options.includeDerivedAllowance ? {
        id: 'studio.hs-24wr.15cd.70ma', value: '999', unit: 'mA', scope: {
          manufacturer: 'Potter', model: 'HS-24WR', waveform: 'regulated DC', voltage: '24 VDC',
          candela: '15', pattern: 'Temporal 3', volume: 'high', tones: ['mechanical', '2400 Hz'],
        }, reason: 'SYNTHETIC allowance separation test', provenance: 'SYNTHETIC only',
      } : null,
      findings: [],
    }
    const group = { ...unsigned, digest: await contentDigest(unsigned) }
    groups.push(group)
    groupsByFamily[key] = group
  }
  const panel = {
    package: packagePin, model: builtPanel.panel, perNacRatingA: '3', sharedSupplyRatingA: '10',
    capabilityEvidence: 'SYNTHETIC protocol and capacity evidence only', findings: [],
  }
  const equipment = { panel, groups, findings: [] }
  equipment.digest = await contentDigest(equipment)
  seed.equipmentDigest = await contentDigest({
    ...equipment, groups: [...groups].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right))),
  })

  const requirements = []
  const requirementsByFamily = {}
  for (const [modelIndex, key] of modelKeys.entries()) {
    const family = key === 'PS' ? 'P' : key
    const built = builtModels.get(key)
    const anchored = family === 'M' || family === 'P'
    const anchorX = options.anchorByFamily?.[key]?.x ?? (key === 'PS' ? '600' : family === 'P' ? '75' : '50')
    const anchorY = options.anchorByFamily?.[key]?.y ?? (family === 'P' ? '125' : '75')
    const anchorInputs = anchored && options.anchors !== 'missing' ? {
      generationAnchorX: { value: anchorX, unit: 'pt', verification: 'source-checked', factId: `syn-v3-${key.toLowerCase()}-anchor-x` },
      generationAnchorY: { value: anchorY, unit: 'pt', verification: 'source-checked', factId: `syn-v3-${key.toLowerCase()}-anchor-y` },
      ...(options.anchorAssociation === 'missing' ? {} : {
        generationAnchorAssociation: {
          value: Object.hasOwn(options, 'anchorAssociation') ? options.anchorAssociation : true,
          unit: null, verification: 'source-checked', factId: `syn-v3-${key.toLowerCase()}-association`,
        },
      }),
    } : {}
    if (options.sharedCircuitResolved !== undefined) {
      anchorInputs.sharedCircuitResolved = {
        value: options.sharedCircuitResolved, unit: null, verification: 'source-checked',
      }
    }
    const builtDefinition = await syntheticRequirementDefinition({
      packageId: 'synthetic.v3.requirements',
      id: `synthetic.v3.${String(modelIndex + 1).padStart(2, '0')}.${key.toLowerCase()}`,
      kind: 'studio-policy', applicability: { op: 'always' },
      inputs: Object.fromEntries(Object.keys(anchorInputs).map((key) => [key, {
        type: key.endsWith('X') || key.endsWith('Y') ? 'decimal' : 'boolean',
        unit: key.endsWith('X') || key.endsWith('Y') ? 'pt' : null, sourceRequired: true,
      }])),
      requirement: {
        scope: family === 'P' ? 'system' : 'room', family, semantic: built.semantic, mounting: built.mounting,
        quantity: family === 'S' || family === 'H' || family === 'V' || family === 'HS' ? 'coverage-derived'
          : family === 'F' ? 'one-per-marked-exit' : family === 'P' ? 'one-per-system' : 'one-per-room',
        configurationConstraints: family === 'HS' && options.sleepingArea
          ? { tone: 'synthetic-low-frequency-520hz', mounting: built.mounting } : { mounting: built.mounting },
      },
      jurisdiction: null, adoptedEdition: null, amendments: [], effectiveApplicability: null,
    })
    const definition = builtDefinition.definition
    const sourceReference = `${definition.sources[0].id}@${definition.sources[0].revision};digest=${await contentDigest(definition.sources[0])}`
    const unsigned = {
      requirementId: `90000000-0000-4000-8000-${String(modelIndex + 1).padStart(12, '0')}`,
      detectionId: family === 'P' ? null : detectionId,
      roomType: family === 'P' ? null : options.sleepingArea ? 'bedroom' : 'office', definition,
      inputs: anchorInputs, applicabilityBasis: true, outcome: 'Pass',
      finding: {
        ruleId: definition.id, outcome: 'Pass', outputs: {}, missing: [], conflicts: [], applicabilityBasis: true,
        explanation: 'SYNTHETIC resolved requirement only', sourceReferences: [sourceReference], reviewReferences: [],
      },
      placementEligible: true,
    }
    const requirement = { ...unsigned, digest: await contentDigest(unsigned) }
    requirements.push(requirement)
    requirementsByFamily[key] = requirement
  }
  const operationForFamily = (key) => {
    const family = key === 'PS' ? 'P' : key
    return family === 'S' ? 'rectangular-smoke-grid'
      : family === 'H' ? 'rectangular-heat-grid'
        : family === 'F' ? 'exit-adjacent-pull-station'
          : family === 'HS' ? options.ceilingHornStrobe === false ? 'wall-strobe-coverage' : 'ceiling-strobe-coverage'
            : family === 'V' ? 'wall-strobe-coverage' : 'documented-device-anchor'
  }
  const placementEvidence = []
  for (const operation of [...new Set(modelKeys.map(operationForFamily))]) {
    let definition
    if (operation === 'exit-adjacent-pull-station') {
      const base = await syntheticPlacementDefinition({ packageId: `synthetic.v3.${operation}`, operation, constraints: {} })
      const source = base.sources[0]
      const fact = syntheticFact({
        id: 'syn-v3-adjacency-radius', subjectId: 'synthetic.rectangular-room',
        fieldPath: 'adjacencyRadius', value: '5', unit: 'ft', conditions: { geometry: 'rectangle' },
        source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
        locator: {
          pageLabel: '1', pdfPageIndex: 1, section: 'SYNTHETIC pull', table: null, figure: null,
          row: 'adjacencyRadius', column: null, note: null,
        },
        applicability: ['SYNTHETIC pull-station geometry only'],
      })
      definition = await syntheticPlacementDefinition({
        packageId: `synthetic.v3.${operation}`, operation,
        constraints: { adjacencyRadius: { value: '5', unit: 'ft', fact } },
      })
    } else {
      definition = await syntheticPlacementDefinition({
        packageId: `synthetic.v3.${operation}`, operation,
        ...(operation === 'rectangular-smoke-grid' || operation === 'rectangular-heat-grid' ? {} : { constraints: {} }),
      })
    }
    const evidence = await syntheticPlacementEvidence({
      package: await syntheticPlacementPackage({
        id: `synthetic.v3.${operation}`, placementDefinitions: [definition], codeProfile,
      }),
    })
    for (const row of [...evidence.comparisons, ...evidence.reviews]) row.scope = `${operation}@1`
    placementEvidence.push(evidence)
  }
  return {
    input: {
      project, floorId: v3FloorId, detection, review, scale, requirements, equipment, placementEvidence,
      catalogPackages: [pkg], seed, generatedBy: v3GeneratedBy, generatedAt: v3GeneratedAt,
    },
    project, floorId: v3FloorId, detection, review, scale, requirements, requirementsByFamily,
    equipment, groupsByFamily, placementEvidence, catalogPackages: [pkg], seed,
    generatedBy: v3GeneratedBy, generatedAt: v3GeneratedAt, roomRouteId: v3RoomRouteId,
    detectedRoom, confirmedReview: review.rooms[0], pkg,
  }
}

export async function syntheticIdentityTemplate(overrides = {}) {
  return createCompanyTemplate({
    ...syntheticCompanyTemplateInput(), ...overrides,
    identityConvention: {
      floorToken: 'A', areaToken: 'N',
      labelPrefixes: Object.fromEntries(v3Families.map((family) => [family, family])),
      circuitPrefixes: { NAC: 'NAC', SLC: 'SLC', 'P-Link': 'P-Link' },
      ...overrides.identityConvention,
    },
  })
}

export async function syntheticPlanWizardProject() {
  const template = await syntheticIdentityTemplate()
  return {
    schema: 1,
    id: '50000000-0000-4000-8000-000000000001',
    name: 'SYNTHETIC Task 12 setup facts',
    address: 'Synthetic address — not a real premises',
    jurisdiction: 'Synthetic jurisdiction — retained setup fact',
    occupancy: 'Commercial',
    work: 'New construction',
    sources: [],
    worksheet: {
      source: 'SYNTHETIC complete generation worksheet', hours: 24, minutes: 10, factor: 1.2,
      battery: 20, charger: 25, supplyLimit: 10, auxLimit: 1, standby: 0, alarm: 0, other: 0, aux: 0,
    },
    floors: [{
      id: '50000000-0000-4000-8000-000000000002', name: 'Synthetic untouched floor', base: 'blank',
      width: 1000, height: 800, scale: null, devices: [], routes: [],
    }],
    engineering: {
      catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
      codeProfile: syntheticPlacementCodeProfile(), companyTemplate: template,
    },
  }
}


// Task 10 routing starts from the exact Task 8 placements, identities, and
// materialized in-memory project. Reference symbol names select only reviewed
// connection geometry; all currents and limits remain conspicuously synthetic.
export async function syntheticGenerationRoutingInput(options = {}) {
  const roomOffset = options.roomOffset ?? [0, 0]
  const offsetAnchor = (x, y) => ({
    x: String(x + Number(roomOffset[0])), y: String(y + Number(roomOffset[1])),
  })
  const fixture = await syntheticGenerationPlacementInput({
    families: ['HS', 'S', 'P'],
    includePowerSupply: true,
    referenceSymbolModels: true,
    includeRoutingInputs: true,
    includeEolEvidence: true,
    nacCircuitCount: 8,
    routingOpenings: [{ x: 400, y: 100, sourcePathId: 'door-alpha' }],
    ...options,
    anchorByFamily: {
      P: offsetAnchor(75, 125), PS: offsetAnchor(300, 125),
      ...options.anchorByFamily,
    },
  })
  const generated = await generateRequirementPlacements(fixture.input)
  if (generated.findings.length) throw new Error(`Synthetic routing placement failed: ${JSON.stringify(generated.findings)}`)
  const template = await syntheticIdentityTemplate()
  const identities = await allocateGenerationIdentities({
    project: fixture.project, floorId: fixture.floorId, placements: generated.placements,
    template, panel: fixture.equipment.panel, seed: fixture.seed,
  })
  if (identities.findings.length) throw new Error(`Synthetic routing identity failed: ${JSON.stringify(identities.findings)}`)
  const materialized = await materializeGenerationPlacements({
    project: fixture.project, baseRevision: fixture.seed.baseRevision, placements: generated.placements,
    generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
    catalogPackages: fixture.catalogPackages, identities,
  })
  // Keep Task 8 generation on its valid single-room input, then relocate only
  // the two source devices so routing must cross the recorded room opening.
  for (const placement of generated.placements) {
    const semantic = placement.proposal.generation.requirements[0].definition.requirement.semantic
    const relocated = semantic === 'fire-alarm-control-panel' ? offsetAnchor(500, 100)
      : semantic === 'remote-nac-power-supply' ? offsetAnchor(600, 100) : null
    const at = relocated ? { x: Number(relocated.x), y: Number(relocated.y) } : null
    if (!at) continue
    for (const deviceId of placement.deviceIds) {
      const device = materialized.project.floors.flatMap(floor => floor.devices).find(candidate => candidate.id === deviceId)
      if (!device) throw new Error(`Synthetic routing source is missing: ${deviceId}`)
      device.at = at
    }
  }
  return {
    project: materialized.project,
    floorId: fixture.floorId,
    detection: fixture.detection,
    review: fixture.review,
    scale: fixture.scale,
    placements: generated.placements,
    identities,
    equipment: fixture.equipment,
    template,
    seed: fixture.seed,
    generatedBy: fixture.generatedBy,
    generatedAt: fixture.generatedAt,
    baseProject: fixture.project,
    catalogPackages: fixture.catalogPackages,
    placementEvidence: fixture.placementEvidence,
  }
}

// Task 11: independently drawn Task 2 source geometry joined to the actual
// sealed Task 8–10 generation chain. No reference target or owner bytes enter
// this fixture; the configurable FA-5 strings exercise the design's first-case
// presentation without becoming production defaults.
export async function syntheticCompletedSheetInput(options = {}) {
  const { roomDrawingExtraction } = await import('./vectorDocuments.mjs')
  const { routeGenerationCircuits } = await import('../../shared/generationRouting.ts')
  const { evaluateGenerationElectrical } = await import('../../shared/generationElectrical.ts')
  const { REFERENCE_SYMBOL_REGISTRY } = await import('../../shared/sheetSymbols.ts')
  const extraction = await roomDrawingExtraction({
    paths: [{ points: [[0, 0], [400, 0], [400, 200], [0, 200]], close: true }],
    text: [{ x: 40, y: 40, value: 'SYNTHETIC SOURCE ARCHITECTURE' }],
    widthPt: options.sheetWidthPt ?? 720,
    heightPt: options.sheetHeightPt ?? 540,
    transform: options.sourceTransform ?? { translate: options.roomOffset ?? [100, 100] },
  })
  const routing = await syntheticGenerationRoutingInput({
    ceilingHornStrobe: false,
    ...options,
    roomOffset: options.roomOffset ?? [100, 100],
    sourceSha256: extraction.source.sha256,
  })
  // Match the established Task 10 complete-evidence setup: the panel placement
  // retains the panel's own protocol/capacity facts and every device/worksheet
  // load is explicitly present, including known zero values.
  const panelPlacement = routing.placements.find(placement =>
    placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')
  const sourceGroup = panelPlacement.proposal.generation.equipment[0]
  const previousDigest = sourceGroup.digest
  const existingFactIds = new Set(sourceGroup.model.facts.map(fact => fact.id))
  sourceGroup.model.facts.push(...routing.equipment.panel.model.facts
    .filter(fact => !existingFactIds.has(fact.id)).map(fact => structuredClone(fact)))
  sourceGroup.model.factIds = sourceGroup.model.facts.map(fact => fact.id)
  sourceGroup.digest = await contentDigest(sourceGroup)
  Object.assign(routing.equipment.groups.find(group => group.digest === previousDigest), structuredClone(sourceGroup))
  routing.equipment.panel = { ...routing.equipment.panel, model: structuredClone(sourceGroup.model) }
  for (const placement of routing.placements) placement.proposal.generation.panel = structuredClone(routing.equipment.panel)
  for (const binding of panelPlacement.bindings) binding.resolverDigest = sourceGroup.digest
  routing.equipment.digest = await contentDigest(routing.equipment)
  const routed = await routeGenerationCircuits(routing)
  for (const device of routed.project.floors[0].devices) {
    device.load = {
      source: 'SYNTHETIC complete routed load', standby: 0, alarm: 0, aux: 0, other: 0,
      nacMa: 0, slcMa: 0, addresses: 0, ...device.load,
    }
  }
  routed.project.worksheet = {
    source: 'SYNTHETIC complete routed worksheet', hours: 24, minutes: 10, factor: 1.2,
    battery: 20, charger: 25, supplyLimit: 10, auxLimit: 1, standby: 0, alarm: 0, other: 0, aux: 0,
  }
  const electrical = await evaluateGenerationElectrical({
    ...routing,
    project: routed.project,
    routeEvidence: routed.routes,
    panel: routing.equipment.panel,
    routingFindings: routed.findings,
  })
  const retainedPlacements = routed.project.engineering.placementDecisions
    .find(envelope => envelope.content.algorithmVersion === 3)?.content.generationIdentity.evidence.placements
  if (!retainedPlacements) throw new Error('Synthetic sheet fixture has no retained generation placements.')
  return {
    ...routing,
    placements: structuredClone(retainedPlacements),
    project: routed.project,
    routes: routed.routes,
    routingFindings: routed.findings,
    electrical,
    extraction,
    symbols: structuredClone(REFERENCE_SYMBOL_REGISTRY),
    sheet: options.sheet ?? {
      identifier: 'FA-5',
      title: '1st Floor Area-N Fire Alarm System Plan',
    },
  }
}
