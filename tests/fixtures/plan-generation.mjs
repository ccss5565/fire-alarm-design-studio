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
