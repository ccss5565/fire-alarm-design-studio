import { createHash } from 'node:crypto'

// This fixture is invented synthetic content. It is deliberately independent of
// owner plans, production generation, catalogs, rules and PDF/raster code.
export const syntheticReferenceSourceSha256 = createHash('sha256')
  .update('invented synthetic reference source; no owner drawing content', 'utf8')
  .digest('hex')

function canonicalize(value) {
  if (value === null || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw Error('Fixture integers must be safe.')
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']'
  if (typeof value === 'object' && value) {
    return '{' + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ':' + canonicalize(value[key]),
    ).join(',') + '}'
  }
  throw Error('Unsupported fixture value.')
}

function seal(target) {
  const { digest: _ignored, ...content } = target
  return {
    ...structuredClone(content),
    digest: createHash('sha256').update(canonicalize(content), 'utf8').digest('hex'),
  }
}

export function syntheticReferenceTarget() {
  return seal({
    algorithm: 'independent-reference-index@1',
    sourceSha256: syntheticReferenceSourceSha256,
    page: 1,
    sheet: {
      widthPt: '1000',
      heightPt: '800',
      identifier: 'SYN-FA-1',
      title: 'Invented fire alarm plan',
      keyplan: 'INVENTED AREA A',
      graphicScale: '1/8 in = 1 ft',
    },
    landmarks: [
      { id: 'corner-a', sourcePlanAt: { x: '0', y: '0' }, referenceAt: { x: '0', y: '0' }, sourceRegion: 'synthetic:landmark:a' },
      { id: 'corner-b', sourcePlanAt: { x: '40', y: '0' }, referenceAt: { x: '20', y: '0' }, sourceRegion: 'synthetic:landmark:b' },
      { id: 'corner-c', sourcePlanAt: { x: '40', y: '20' }, referenceAt: { x: '20', y: '10' }, sourceRegion: 'synthetic:landmark:c' },
      { id: 'corner-d', sourcePlanAt: { x: '0', y: '20' }, referenceAt: { x: '0', y: '10' }, sourceRegion: 'synthetic:landmark:d' },
    ],
    devices: [
      {
        observationId: 'observation-alpha',
        semantic: 'notification.horn-strobe',
        manufacturer: 'Invented Devices',
        model: 'SYN-HS',
        mounting: 'wall',
        settings: { candela: '15', tone: 'code-3' },
        planAt: { x: '10', y: '20' },
        rotationDegrees: '0',
        idLabel: 'D-001',
        address: 'A001',
        circuitId: 'NAC-1',
        symbolId: 'syn-hs-wall',
        sourceRegion: 'synthetic:device:alpha',
      },
      {
        observationId: 'observation-beta',
        semantic: 'detector.smoke',
        manufacturer: 'Invented Devices',
        model: 'SYN-DET',
        mounting: 'ceiling',
        settings: { sensitivity: 'obscuration' },
        planAt: { x: '50', y: '60' },
        rotationDegrees: '90',
        idLabel: 'D-002',
        address: 'A002',
        circuitId: 'SLC-1',
        symbolId: 'syn-smoke',
        sourceRegion: 'synthetic:device:beta',
      },
      {
        observationId: 'observation-eol',
        semantic: 'end-of-line.resistor',
        manufacturer: 'Invented Devices',
        model: 'SYN-EOL',
        mounting: null,
        settings: { resistance: '4.7k' },
        planAt: { x: '30', y: '40' },
        rotationDegrees: '0',
        idLabel: 'EOL-1',
        address: null,
        circuitId: 'NAC-1',
        symbolId: 'syn-eol',
        sourceRegion: 'synthetic:device:eol',
      },
    ],
    routes: [
      {
        observationId: 'route-alpha',
        circuitId: 'NAC-1',
        kind: 'NAC',
        sourceDeviceObservationIds: ['observation-alpha', 'observation-eol'],
        vertices: [{ x: '10', y: '20' }, { x: '30', y: '40' }],
        eolObservationId: 'observation-eol',
        continuationLabels: ['TO SYN-FA-2'],
        sourceRegion: 'synthetic:route:alpha',
      },
    ],
    text: [
      { id: 'note-general', value: 'INVENTED GENERAL NOTE', region: 'notes' },
      { id: 'company-name', value: 'INVENTED COMPANY', region: 'title.company.name' },
      { id: 'logo-label', value: 'INVENTED LOGO', region: 'title.logo' },
      { id: 'border-revision', value: 'REV 0', region: 'border.revision' },
    ],
  })
}

export function transformSyntheticPointForMatch(point) {
  return {
    x: String(Number(point.x) * 2 + 100),
    y: String(Number(point.y) * 3 + 200),
  }
}

export function syntheticReferenceMatch() {
  return {
    sourceSha256: syntheticReferenceSourceSha256,
    page: 1,
    sheet: {
      widthPt: '1000',
      heightPt: '800',
      identifier: 'SYN-FA-1',
      title: 'Invented fire alarm plan',
      keyplan: 'INVENTED AREA A',
      graphicScale: '1/8 in = 1 ft',
    },
    landmarks: [
      { id: 'corner-a', sourcePlanAt: { x: '0', y: '0' }, referenceAt: { x: '100', y: '200' }, sourceRegion: 'synthetic:landmark:a' },
      { id: 'corner-b', sourcePlanAt: { x: '40', y: '0' }, referenceAt: { x: '140', y: '200' }, sourceRegion: 'synthetic:landmark:b' },
      { id: 'corner-c', sourcePlanAt: { x: '40', y: '20' }, referenceAt: { x: '140', y: '230' }, sourceRegion: 'synthetic:landmark:c' },
      { id: 'corner-d', sourcePlanAt: { x: '0', y: '20' }, referenceAt: { x: '100', y: '230' }, sourceRegion: 'synthetic:landmark:d' },
    ],
    devices: [
      {
        observationId: 'observation-alpha',
        semantic: 'notification.horn-strobe',
        manufacturer: 'Invented Devices',
        model: 'SYN-HS',
        mounting: 'wall',
        settings: { tone: 'code-3', candela: '15' },
        planAt: { x: '120', y: '260' },
        rotationDegrees: '0',
        idLabel: 'D-001',
        address: 'A001',
        circuitId: 'NAC-1',
        symbolId: 'syn-hs-wall',
        sourceRegion: 'synthetic:device:alpha',
      },
      {
        observationId: 'observation-beta',
        semantic: 'detector.smoke',
        manufacturer: 'Invented Devices',
        model: 'SYN-DET',
        mounting: 'ceiling',
        settings: { sensitivity: 'obscuration' },
        planAt: { x: '200', y: '380' },
        rotationDegrees: '90',
        idLabel: 'D-002',
        address: 'A002',
        circuitId: 'SLC-1',
        symbolId: 'syn-smoke',
        sourceRegion: 'synthetic:device:beta',
      },
      {
        observationId: 'observation-eol',
        semantic: 'end-of-line.resistor',
        manufacturer: 'Invented Devices',
        model: 'SYN-EOL',
        mounting: null,
        settings: { resistance: '4.7k' },
        planAt: { x: '160', y: '320' },
        rotationDegrees: '0',
        idLabel: 'EOL-1',
        address: null,
        circuitId: 'NAC-1',
        symbolId: 'syn-eol',
        sourceRegion: 'synthetic:device:eol',
      },
    ],
    routes: [
      {
        observationId: 'route-alpha',
        circuitId: 'NAC-1',
        kind: 'NAC',
        sourceDeviceObservationIds: ['observation-eol', 'observation-alpha'],
        vertices: [{ x: '120', y: '260' }, { x: '160', y: '320' }],
        eolObservationId: 'observation-eol',
        continuationLabels: ['TO SYN-FA-2'],
        sourceRegion: 'synthetic:route:alpha',
      },
    ],
    text: [
      { id: 'note-general', value: 'INVENTED GENERAL NOTE', region: 'notes' },
      { id: 'company-name', value: 'INVENTED COMPANY', region: 'title.company.name' },
      { id: 'logo-label', value: 'INVENTED LOGO', region: 'title.logo' },
      { id: 'border-revision', value: 'REV 0', region: 'border.revision' },
    ],
  }
}

export function sealSyntheticReferenceTarget(target) {
  return seal(target)
}
