import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'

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
