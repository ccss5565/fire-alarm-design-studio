import { randomUUID } from 'node:crypto'

export const surveyFloorId = randomUUID()

export function surveyProject() {
  return {
    id: randomUUID(), schema: 1, name: 'Survey fixture', address: '', jurisdiction: '',
    occupancy: '', work: 'Existing system', sources: [],
    floors: [{
      id: surveyFloorId, name: 'Floor 1', base: 'blank', width: 1100, height: 680,
      scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 25, confirmed: true },
      devices: [], routes: [],
    }],
  }
}

export function surveyDeviceRecord(overrides = {}) {
  return {
    recordId: randomUUID(),
    floorId: surveyFloorId,
    at: { x: '220', y: '180' },
    kind: 'HS',
    model: 'Old Horn Strobe',
    address: 'D-101',
    circuitId: 'NAC-1',
    confidence: 'inferred',
    status: 'existing',
    capturedAt: '2026-12-17T00:00:00.000Z',
    capturedBy: 'fixture-actor',
    baseRevision: 1,
    supersedes: null,
    ...overrides,
  }
}

export function surveyPathwayRecord(overrides = {}) {
  return {
    recordId: randomUUID(),
    floorId: surveyFloorId,
    points: [{ x: '150', y: '400' }, { x: '450', y: '400' }],
    label: 'Corridor conduit',
    confidence: 'verified',
    status: 'existing',
    capturedAt: '2026-12-17T00:00:00.000Z',
    capturedBy: 'fixture-actor',
    baseRevision: 1,
    supersedes: null,
    ...overrides,
  }
}
