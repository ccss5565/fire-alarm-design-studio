import Decimal from 'decimal.js'
import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import { sha256Schema } from './catalog.ts'
import { decimalTextSchema, sourcePointSchema, type PlanPoint } from './planGeneration.ts'

export type SymbolPathCommand =
  | { op: 'move' | 'line'; to: PlanPoint }
  | { op: 'curve'; c1: PlanPoint; c2: PlanPoint; to: PlanPoint }
  | { op: 'close' }
export type SheetSymbolDefinition = {
  id: string
  revision: number
  semantic: string
  mounting: 'wall' | 'ceiling' | 'floor' | 'not-applicable'
  exactModels: { manufacturer: string; model: string }[]
  provenance: {
    reference: 'owner-supplied-fa-symbol-review'
    pages: string[]
    regions: string[]
    method: 'vector-extracted' | 'manually-reconstructed'
    reviewedBy: string
  }
  commands: SymbolPathCommand[]
  strokes: { widthPt: string; dashPt: string[] }[]
  fills: string[]
  labels: { text: string; at: PlanPoint; sizePt: string }[]
  anchor: PlanPoint
  bounds: { min: PlanPoint; max: PlanPoint }
  rotation: 'plan-angle' | 'upright'
  labelClearancePt: string
  connections: { id: string; at: PlanPoint; circuit: 'NAC' | 'SLC' | 'P-Link' | 'other' }[]
  eol: boolean
  digest: string
}
export type SheetSymbolRegistry = {
  id: 'reference-fa-vector-symbols'
  revision: 1
  circuitStyles: Record<'NAC' | 'SLC' | 'P-Link' | 'other', {
    colorRgb: [string, string, string]
    widthPt: string
    dashPt: string[]
    label: string
  }>
  symbols: SheetSymbolDefinition[]
  digest: string
}

type UnsignedSymbol = Omit<SheetSymbolDefinition, 'digest'>
const point = (x: string, y: string): PlanPoint => ({ x, y })
const move = (x: string, y: string): SymbolPathCommand => ({ op: 'move', to: point(x, y) })
const line = (x: string, y: string): SymbolPathCommand => ({ op: 'line', to: point(x, y) })
const curve = (c1x: string, c1y: string, c2x: string, c2y: string, x: string, y: string): SymbolPathCommand => ({
  op: 'curve', c1: point(c1x, c1y), c2: point(c2x, c2y), to: point(x, y),
})
const close = (): SymbolPathCommand => ({ op: 'close' })
const model = (model: string) => [{ manufacturer: 'Potter', model }]
const provenance = (
  region: string,
  method: SheetSymbolDefinition['provenance']['method'] = 'vector-extracted',
  pages = ['FA-1'],
): SheetSymbolDefinition['provenance'] => ({
  reference: 'owner-supplied-fa-symbol-review', pages, regions: [region], method,
  reviewedBy: 'Studio Task 6 reference review',
})
const outline = (commands: SymbolPathCommand[], bounds: [string, string, string, string]) => ({
  commands,
  strokes: [{ widthPt: '0', dashPt: [] }],
  fills: [],
  anchor: point('0', '0'),
  bounds: { min: point(bounds[0], bounds[1]), max: point(bounds[2], bounds[3]) },
  labelClearancePt: '4',
})
const labels = (text: string, x: string, y: string, sizePt: string) => [{ text, at: point(x, y), sizePt }]
const connection = (circuit: SheetSymbolDefinition['connections'][number]['circuit'], x: string, y: string, id = circuit.toLowerCase()) => ({
  id, at: point(x, y), circuit,
})

// Local symbol coordinates are translated from reviewed legend paths. Entries
// reconstructed from multi-path or notification regions explicitly say so;
// their visual comparison remains a separate Task 15 acceptance activity.
const unsignedSymbols: UnsignedSymbol[] = [
  {
    id: 'potter-pe-hsw-wall', revision: 1, semantic: 'wall-horn-strobe', mounting: 'wall',
    exactModels: model('PE-HSW'),
    provenance: provenance('legend.horn-strobe-wall.multi-path-review', 'manually-reconstructed'),
    ...outline([
      move('-10', '10'), line('10', '10'), line('10', '-10'), line('-10', '-10'), line('-10', '10'), close(),
      move('-10', '-10'), line('10', '10'), move('-10', '10'), line('0', '16'), line('10', '10'),
    ], ['-10', '-10', '10', '16']),
    labels: labels('HS', '-6', '3', '8'), rotation: 'plan-angle', connections: [connection('NAC', '-10', '0')], eol: false,
  },
  {
    id: 'potter-pe-hsw-ceiling', revision: 1, semantic: 'ceiling-horn-strobe', mounting: 'ceiling',
    exactModels: model('PE-HSW'),
    provenance: provenance('legend.horn-strobe-wall.ceiling-installation-review', 'manually-reconstructed'),
    ...outline([
      move('-10', '10'), line('10', '10'), line('10', '-10'), line('-10', '-10'), line('-10', '10'), close(),
      move('-12', '0'), line('12', '0'), move('-10', '-10'), line('0', '-16'), line('10', '-10'),
    ], ['-12', '-16', '12', '10']),
    labels: labels('HS', '-6', '3', '8'), rotation: 'plan-angle', connections: [connection('NAC', '-12', '0')], eol: false,
  },
  {
    id: 'potter-pe-4xhs-fr-wall', revision: 1, semantic: 'wall-weatherproof-horn-strobe', mounting: 'wall',
    exactModels: model('PE-4XHS-FR'),
    provenance: provenance('legend.horn-strobe-wall-weatherproof.multi-path-review', 'manually-reconstructed'),
    ...outline([
      move('-8.61', '8.61'), line('8.61', '8.61'), line('8.61', '-8.61'), line('-8.61', '-8.61'), close(),
      move('-8.61', '-8.61'), line('8.61', '8.61'), move('-8.61', '8.61'), line('0', '14'), line('8.61', '8.61'),
      curve('4', '14', '6', '12', '6', '10'),
    ], ['-8.61', '-8.61', '8.61', '14']),
    labels: labels('WP', '-6', '3', '8'), rotation: 'plan-angle', connections: [connection('NAC', '-8.61', '0')], eol: false,
  },
  {
    id: 'potter-pe-stw-wall', revision: 1, semantic: 'wall-strobe', mounting: 'wall',
    exactModels: model('PE-STW'),
    provenance: provenance('legend.strobe-wall.multi-path-review', 'manually-reconstructed'),
    ...outline([
      move('4.29', '0'), curve('4.29', '2.37', '2.37', '4.29', '0', '4.29'),
      curve('-2.37', '4.29', '-4.29', '2.37', '-4.29', '0'),
      curve('-4.29', '-2.37', '-2.37', '-4.29', '0', '-4.29'),
      curve('2.37', '-4.29', '4.29', '-2.37', '4.29', '0'),
      move('-10', '10'), line('-4', '4'), move('10', '10'), line('4', '4'),
      move('-10', '-10'), line('-4', '-4'), move('10', '-10'), line('4', '-4'),
      move('-12', '0'), line('-4.29', '0'), move('12', '0'), line('4.29', '0'),
    ], ['-12', '-10', '12', '10']),
    labels: labels('C', '-1', '2', '8'), rotation: 'plan-angle', connections: [connection('NAC', '-12', '0')], eol: false,
  },
  {
    id: 'potter-pe-stw-ceiling', revision: 1, semantic: 'ceiling-strobe', mounting: 'ceiling',
    exactModels: model('PE-STW'),
    provenance: provenance('legend.strobe-wall.ceiling-installation-review', 'manually-reconstructed'),
    ...outline([
      move('4.29', '0'), curve('4.29', '2.37', '2.37', '4.29', '0', '4.29'),
      curve('-2.37', '4.29', '-4.29', '2.37', '-4.29', '0'),
      curve('-4.29', '-2.37', '-2.37', '-4.29', '0', '-4.29'),
      curve('2.37', '-4.29', '4.29', '-2.37', '4.29', '0'),
      move('-12', '-8'), line('12', '-8'), move('-8', '-12'), line('-4', '-4'), move('8', '-12'), line('4', '-4'),
      move('-12', '0'), line('-4.29', '0'), move('12', '0'), line('4.29', '0'),
    ], ['-12', '-12', '12', '4.29']),
    labels: labels('C', '-1', '2', '8'), rotation: 'upright', connections: [connection('NAC', '-12', '0')], eol: false,
  },
  {
    id: 'potter-pe-lfhnw-wall', revision: 1, semantic: 'low-frequency-sounder', mounting: 'wall',
    exactModels: model('PE-LFHNW'),
    provenance: provenance('legend.low-frequency-sounder.multi-path-review', 'manually-reconstructed'),
    ...outline([
      move('-8.61', '-8.64'), line('8.61', '-8.64'), line('8.61', '8.64'), line('-8.61', '8.64'), close(),
      move('-8.61', '-8.64'), line('8.61', '8.64'), move('-6.9', '8.64'), line('0', '15.54'), line('6.9', '8.64'), close(),
    ], ['-8.61', '-8.64', '8.61', '15.54']),
    labels: labels('LF', '-6', '3', '8'), rotation: 'plan-angle', connections: [connection('NAC', '-8.61', '0')], eol: false,
  },
  {
    id: 'potter-pad300-pd-ceiling', revision: 1, semantic: 'smoke-detector', mounting: 'ceiling',
    exactModels: model('PAD300-PD'), provenance: provenance('legend.addressable-smoke-detector.outline'),
    ...outline([
      move('-5.37', '9.36'), line('5.43', '9.36'), line('10.77', '0'), line('5.43', '-9.36'),
      line('-5.37', '-9.36'), line('-10.77', '0'), line('-5.37', '9.36'),
    ], ['-10.77', '-9.36', '10.77', '9.36']),
    labels: labels('S', '-4.29', '4.56', '13.05864'), rotation: 'upright',
    connections: [connection('SLC', '-10.77', '0', 'slc')], eol: false,
  },
  {
    id: 'potter-pad300-hd-ceiling', revision: 1, semantic: 'heat-detector', mounting: 'ceiling',
    exactModels: model('PAD300-HD'), provenance: provenance('legend.addressable-heat-detector.outline'),
    ...outline([
      move('-5.37', '9.36'), line('5.37', '9.36'), line('10.77', '0'), line('5.37', '-9.36'),
      line('-5.37', '-9.36'), line('-10.77', '0'), line('-5.37', '9.36'),
    ], ['-10.77', '-9.36', '10.77', '9.36']),
    labels: labels('H', '-4.71', '4.68', '13.05864'), rotation: 'upright',
    connections: [connection('SLC', '-10.77', '0', 'slc')], eol: false,
  },
  {
    id: 'potter-pad100-psda-wall', revision: 1, semantic: 'pull-station', mounting: 'wall',
    exactModels: model('PAD100-PSDA'), provenance: provenance('legend.addressable-pull-station.outline'),
    ...outline([
      move('-8.64', '8.64'), line('8.64', '8.64'), line('8.64', '-8.64'), line('-8.64', '-8.64'), line('-8.64', '8.64'),
    ], ['-8.64', '-8.64', '8.64', '8.64']),
    labels: labels('F', '-3.96', '4.68', '13.02384'), rotation: 'plan-angle',
    connections: [connection('SLC', '-8.64', '0', 'slc')], eol: false,
  },
  {
    id: 'potter-pad100-rm-wall', revision: 1, semantic: 'relay-module', mounting: 'wall',
    exactModels: model('PAD100-RM'), provenance: provenance('legend.addressable-relay-module.outline'),
    ...outline([
      move('-8.61', '8.64'), line('8.61', '8.64'), line('8.61', '-8.64'), line('-8.61', '-8.64'), line('-8.61', '8.64'),
    ], ['-8.61', '-8.64', '8.61', '8.64']),
    labels: labels('RM', '-7.05', '3.6', '9.21966'), rotation: 'plan-angle',
    connections: [connection('SLC', '-8.61', '0', 'slc')], eol: false,
  },
  {
    id: 'potter-pad100-sim-wall', revision: 1, semantic: 'monitor-module', mounting: 'wall',
    exactModels: model('PAD100-SIM'), provenance: provenance('legend.addressable-monitor-module.outline'),
    ...outline([
      move('-5.37', '-9.36'), line('-10.77', '0'), line('-5.37', '9.36'), line('5.37', '9.36'),
      line('10.77', '0'), line('5.37', '-9.36'), line('-5.37', '-9.36'),
    ], ['-10.77', '-9.36', '10.77', '9.36']),
    labels: labels('AIM', '-7.89', '3.36', '8.92284'), rotation: 'plan-angle',
    connections: [connection('SLC', '-10.77', '0', 'slc')], eol: false,
  },
  {
    id: 'potter-afc-1000-wall', revision: 1, semantic: 'fire-alarm-control-panel', mounting: 'wall',
    exactModels: model('AFC-1000'), provenance: provenance('legend.fire-alarm-control-panel.outline'),
    ...outline([
      move('18.69', '-8.64'), line('-18.69', '-8.64'), line('-18.69', '8.64'), line('18.69', '8.64'), line('18.69', '-8.64'),
    ], ['-18.69', '-8.64', '18.69', '8.64']),
    labels: labels('FACP', '-15.27', '4.08', '11.46192'), rotation: 'upright',
    connections: [connection('NAC', '18.69', '0'), connection('SLC', '-18.69', '0', 'slc'), connection('P-Link', '0', '-8.64', 'p-link')], eol: false,
  },
  {
    id: 'potter-psn-1000e-wall', revision: 1, semantic: 'remote-nac-power-supply', mounting: 'wall',
    exactModels: model('PSN-1000(E)'), provenance: provenance('legend.remote-nac-power-supply.outline'),
    ...outline([
      move('18.69', '-8.64'), line('-18.69', '-8.64'), line('-18.69', '8.64'), line('18.69', '8.64'), line('18.69', '-8.64'),
    ], ['-18.69', '-8.64', '18.69', '8.64']),
    labels: labels('RPSX', '-15.63', '3.81', '11.46192'), rotation: 'upright',
    connections: [connection('NAC', '18.69', '0'), connection('P-Link', '-18.69', '0', 'p-link')], eol: false,
  },
  {
    id: 'reference-nac-end-of-line', revision: 1, semantic: 'end-of-line', mounting: 'not-applicable',
    exactModels: [], provenance: provenance('notification-and-riser.eol-treatment-review', 'manually-reconstructed', ['PDF page 5', 'PDF page 18']),
    ...outline([
      move('-6', '-4'), line('6', '-4'), line('6', '4'), line('-6', '4'), close(),
      move('-6', '-4'), line('6', '4'), move('-6', '4'), line('6', '-4'),
    ], ['-6', '-4', '6', '4']),
    labels: labels('EOL', '-4.5', '1.5', '5'), rotation: 'upright', connections: [connection('NAC', '-6', '0')], eol: true,
  },
]

// Development-time sealed identities. Tests independently canonicalize every
// record with Node SHA-256; verification repeats this check before later use.
const symbolDigests: Record<string, string> = {
  'potter-pe-hsw-wall': '9ef1e9b823812d306a7f35b09aa5cb0267465bf318eb166b2c8ab8a6d33732c9',
  'potter-pe-hsw-ceiling': '87414eb2064b3e77eea73fc29b500fafdee7dfeb5b715cea0c02ea350db2c7a4',
  'potter-pe-4xhs-fr-wall': '0eb488f40d161ddc7bd058890918d416a8db436b51520baf92db32ae61891574',
  'potter-pe-stw-wall': '55299a3a6dc404e2bf9e86ab08cf788b5f85e9ed056463e6f76fbb899d51d437',
  'potter-pe-stw-ceiling': '698e94f900dfe21c2630b55d5d008a4f3f37f224694c18849e599bb5c6befe25',
  'potter-pe-lfhnw-wall': '9f2abbbf0caf46f65ca7b61b93203375c02c5f618759ca50f7a5fad2e064725c',
  'potter-pad300-pd-ceiling': '2d5398b5f9596a41d50c3313dc528f03cf9b339b46f1bbaf293da78600d144fb',
  'potter-pad300-hd-ceiling': '4b1ba7a203e48845cfb98e8e2edf478891ff0836f12efc86d4972d18ca2650c8',
  'potter-pad100-psda-wall': 'b61d26a6a5ed096b14965a4b5c688b416eb7153dbf1419876e1b9eded71d963a',
  'potter-pad100-rm-wall': 'e11f5bc68665b85c4c35186ab256e5f951e84966b717c6db09da68cf3209193d',
  'potter-pad100-sim-wall': '6873df87b4294a704e30eeb00c58bdc7c895c0f40d5e905b40c08789a5de0b38',
  'potter-afc-1000-wall': '82e5ba2d1dd9e2499052d2c04885c44a847e88137e9ed1564b5a1bf190f76953',
  'potter-psn-1000e-wall': 'ede39b4534c39db880a4659cc735b0867a3a16fd7dfbd1cb346b0cf620b56454',
  'reference-nac-end-of-line': 'd594015840f5c45282d04ae7aea71a64638c96b776aecb350e183298f3460580',
}

const requiredText = (maximum: number) => z.string().min(1).max(maximum)
  .refine(value => value.trim() === value, 'Expected text without surrounding whitespace.')
const nonNegativeDecimal = decimalTextSchema.refine(value => new Decimal(value).gte(0))
const positiveDecimal = decimalTextSchema.refine(value => new Decimal(value).gt(0))
const mountingSchema = z.enum(['wall', 'ceiling', 'floor', 'not-applicable'])
const circuitSchema = z.enum(['NAC', 'SLC', 'P-Link', 'other'])
const pathCommandSchema: z.ZodType<SymbolPathCommand> = z.discriminatedUnion('op', [
  z.strictObject({ op: z.enum(['move', 'line']), to: sourcePointSchema }),
  z.strictObject({ op: z.literal('curve'), c1: sourcePointSchema, c2: sourcePointSchema, to: sourcePointSchema }),
  z.strictObject({ op: z.literal('close') }),
])
const symbolSchema: z.ZodType<SheetSymbolDefinition> = z.strictObject({
  id: requiredText(160), revision: z.int().positive(), semantic: requiredText(160), mounting: mountingSchema,
  exactModels: z.array(z.strictObject({ manufacturer: requiredText(160), model: requiredText(160) })).max(20),
  provenance: z.strictObject({
    reference: z.literal('owner-supplied-fa-symbol-review'), pages: z.array(requiredText(80)).min(1).max(10),
    regions: z.array(requiredText(240)).min(1).max(20), method: z.enum(['vector-extracted', 'manually-reconstructed']),
    reviewedBy: requiredText(240),
  }),
  commands: z.array(pathCommandSchema).min(1).max(256),
  strokes: z.array(z.strictObject({ widthPt: nonNegativeDecimal, dashPt: z.array(nonNegativeDecimal).max(32) })).min(1).max(32),
  fills: z.array(z.string().regex(/^#[a-f0-9]{6}$/)).max(32),
  labels: z.array(z.strictObject({ text: requiredText(80), at: sourcePointSchema, sizePt: positiveDecimal })).max(32),
  anchor: sourcePointSchema,
  bounds: z.strictObject({ min: sourcePointSchema, max: sourcePointSchema }),
  rotation: z.enum(['plan-angle', 'upright']), labelClearancePt: nonNegativeDecimal,
  connections: z.array(z.strictObject({ id: requiredText(80), at: sourcePointSchema, circuit: circuitSchema })).min(1).max(32),
  eol: z.boolean(), digest: sha256Schema,
})
const circuitStyleSchema = z.strictObject({
  colorRgb: z.tuple([decimalTextSchema, decimalTextSchema, decimalTextSchema]),
  widthPt: positiveDecimal, dashPt: z.array(nonNegativeDecimal).max(32), label: requiredText(80),
})
export const sheetSymbolRegistrySchema: z.ZodType<SheetSymbolRegistry> = z.strictObject({
  id: z.literal('reference-fa-vector-symbols'), revision: z.literal(1),
  circuitStyles: z.strictObject({ NAC: circuitStyleSchema, SLC: circuitStyleSchema, 'P-Link': circuitStyleSchema, other: circuitStyleSchema }),
  symbols: z.array(symbolSchema).min(1).max(500), digest: sha256Schema,
})

function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value
  for (const child of Object.values(value)) deepFreeze(child)
  return Object.freeze(value)
}

export const REFERENCE_SYMBOL_REGISTRY: SheetSymbolRegistry = deepFreeze({
  id: 'reference-fa-vector-symbols', revision: 1,
  circuitStyles: {
    NAC: { colorRgb: ['1', '0', '0'], widthPt: '1.5', dashPt: [], label: 'NAC' },
    SLC: { colorRgb: ['0', '0', '1'], widthPt: '1.25', dashPt: ['6', '3'], label: 'SLC' },
    'P-Link': { colorRgb: ['0', '0.5', '0'], widthPt: '1.25', dashPt: ['12', '3', '2', '3'], label: 'P-Link' },
    other: { colorRgb: ['0', '0', '0'], widthPt: '1', dashPt: ['2', '2'], label: 'Other' },
  },
  symbols: unsignedSymbols.map(symbol => ({ ...symbol, digest: symbolDigests[symbol.id] })),
  digest: '5337604e9e712121fd49d7b440f00b9ea8e04520ef5f81a86edd74f59058ec0b',
})

function commandPoints(command: SymbolPathCommand): PlanPoint[] {
  if (command.op === 'move' || command.op === 'line') return [command.to]
  if (command.op === 'curve') return [command.c1, command.c2, command.to]
  return []
}

function geometryIsValid(symbol: SheetSymbolDefinition): boolean {
  if (symbol.commands[0]?.op !== 'move' || !symbol.commands.some(command => command.op === 'line' || command.op === 'curve')) return false
  let open = false
  const points: PlanPoint[] = []
  for (const command of symbol.commands) {
    if (command.op === 'move') open = true
    else if (command.op === 'close') {
      if (!open) return false
      open = false
    } else if (!open) return false
    points.push(...commandPoints(command))
  }
  if (points.length < 2) return false
  const xs = points.map(item => new Decimal(item.x))
  const ys = points.map(item => new Decimal(item.y))
  const expected = {
    min: { x: Decimal.min(...xs), y: Decimal.min(...ys) },
    max: { x: Decimal.max(...xs), y: Decimal.max(...ys) },
  }
  for (const side of ['min', 'max'] as const) {
    for (const axis of ['x', 'y'] as const) {
      if (!expected[side][axis].eq(symbol.bounds[side][axis])) return false
    }
  }
  if (expected.min.x.eq(expected.max.x) && expected.min.y.eq(expected.max.y)) return false
  const inside = (at: PlanPoint) =>
    new Decimal(at.x).gte(expected.min.x) && new Decimal(at.x).lte(expected.max.x) &&
    new Decimal(at.y).gte(expected.min.y) && new Decimal(at.y).lte(expected.max.y)
  return inside(symbol.anchor) && symbol.labels.every(label => inside(label.at)) && symbol.connections.every(item => inside(item.at))
}

export async function verifySymbolRegistry(registry: SheetSymbolRegistry): Promise<string[]> {
  const parsed = sheetSymbolRegistrySchema.safeParse(registry)
  if (!parsed.success) return ['symbol-registry-schema-invalid']
  const findings = new Set<string>()
  const ids = new Set<string>()
  const exactMappings = new Set<string>()
  for (const symbol of parsed.data.symbols) {
    if (ids.has(symbol.id)) findings.add('symbol-duplicate-id')
    ids.add(symbol.id)
    if (!geometryIsValid(symbol)) findings.add('symbol-geometry-invalid')
    const connectionIds = new Set<string>()
    for (const item of symbol.connections) {
      if (connectionIds.has(item.id)) findings.add('symbol-duplicate-connection-id')
      connectionIds.add(item.id)
    }
    for (const exact of symbol.exactModels) {
      const key = JSON.stringify([symbol.semantic, symbol.mounting, exact.manufacturer, exact.model])
      if (exactMappings.has(key)) findings.add('symbol-duplicate-model')
      exactMappings.add(key)
    }
    try {
      if (await contentDigest(symbol) !== symbol.digest) findings.add('symbol-digest-mismatch')
    } catch {
      findings.add('symbol-digest-mismatch')
    }
  }
  try {
    if (await contentDigest(parsed.data) !== parsed.data.digest) findings.add('symbol-registry-digest-mismatch')
  } catch {
    findings.add('symbol-registry-digest-mismatch')
  }
  return [...findings].sort()
}

export function resolveSheetSymbol(input: {
  registry: SheetSymbolRegistry
  semantic: string
  mounting: SheetSymbolDefinition['mounting']
  manufacturer: string
  model: string
}): SheetSymbolDefinition | { finding: 'symbol-exact-match-unavailable' } {
  const matches = input.registry.symbols.filter(symbol =>
    symbol.semantic === input.semantic && symbol.mounting === input.mounting &&
    symbol.exactModels.some(exact => exact.manufacturer === input.manufacturer && exact.model === input.model))
  return matches.length === 1 ? matches[0] : { finding: 'symbol-exact-match-unavailable' }
}
