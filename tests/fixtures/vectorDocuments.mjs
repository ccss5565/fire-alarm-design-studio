import { createHash } from 'node:crypto'
import { extractVectorPage } from '../../server/vectorPlanSource.ts'

const PDF_PASSWORD_PADDING = Uint8Array.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])
const DOCUMENT_ID = Uint8Array.from([
  0x10, 0x32, 0x54, 0x76, 0x98, 0xba, 0xdc, 0xfe,
  0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef,
])

function pdfText(value) {
  let result = ''
  for (const character of String(value)) {
    const code = character.codePointAt(0)
    if (character === '\\' || character === '(' || character === ')') result += '\\' + character
    else if (character === '\n') result += '\\n'
    else if (character === '\r') result += '\\r'
    else if (code >= 32 && code <= 126) result += character
    else {
      for (const byte of new TextEncoder().encode(character)) {
        result += '\\' + byte.toString(8).padStart(3, '0')
      }
    }
  }
  return result
}

function pageContent(page) {
  const rotations = {
    0: [1, 0, 0, 1],
    90: [0, 1, -1, 0],
    180: [-1, 0, 0, -1],
    270: [0, -1, 1, 0],
  }
  const text = (page.text ?? []).map(item => {
    const rotation = rotations[item.rotationDegrees ?? 0]
    if (!rotation) throw new Error('Fixture text rotation must be a right angle.')
    const [a, b, c, d] = rotation
    return `BT /F1 ${item.size} Tf ${a} ${b} ${c} ${d} ${item.x} ${item.y} Tm (${pdfText(item.value)}) Tj ET`
  }).join('\n')
  return [page.operators, text].filter(Boolean).join('\n') + '\n'
}

function rc4(key, input) {
  const state = Uint8Array.from({ length: 256 }, (_, index) => index)
  let j = 0
  for (let i = 0; i < 256; i += 1) {
    j = (j + state[i] + key[i % key.length]) & 255
    ;[state[i], state[j]] = [state[j], state[i]]
  }
  const output = new Uint8Array(input.length)
  let i = 0
  j = 0
  for (let offset = 0; offset < input.length; offset += 1) {
    i = (i + 1) & 255
    j = (j + state[i]) & 255
    ;[state[i], state[j]] = [state[j], state[i]]
    output[offset] = input[offset] ^ state[(state[i] + state[j]) & 255]
  }
  return output
}

function hex(bytes) {
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
}

function encryptionDictionary() {
  const userPassword = new TextEncoder().encode('synthetic-password')
  const paddedUser = new Uint8Array(32)
  paddedUser.set(userPassword)
  paddedUser.set(PDF_PASSWORD_PADDING.subarray(0, 32 - userPassword.length), userPassword.length)
  const ownerKey = createHash('md5').update(PDF_PASSWORD_PADDING).digest().subarray(0, 5)
  const owner = rc4(ownerKey, PDF_PASSWORD_PADDING)
  const permissions = Buffer.alloc(4)
  permissions.writeInt32LE(-4)
  const fileKey = createHash('md5')
    .update(paddedUser)
    .update(owner)
    .update(permissions)
    .update(DOCUMENT_ID)
    .digest()
    .subarray(0, 5)
  const user = rc4(fileKey, PDF_PASSWORD_PADDING)
  return { owner: hex(owner), user: hex(user) }
}

function writePdf(pages, encrypted = false) {
  if (!Array.isArray(pages) || pages.length === 0) throw new Error('At least one page is required.')
  const objects = []
  const put = (id, body) => { objects[id] = `${id} 0 obj\n${body}\nendobj\n` }
  const pageIds = pages.map((_, index) => 5 + index * 2)
  const encryption = encrypted ? encryptionDictionary() : null
  const encryptId = 5 + pages.length * 2

  put(1, `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [4 0 R] /D << /Order [4 0 R] /ON [4 0 R] >> >> >>`)
  put(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`)
  put(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  put(4, '<< /Type /OCG /Name (Synthetic layer) >>')

  pages.forEach((page, index) => {
    const pageId = pageIds[index]
    const contentId = pageId + 1
    const content = pageContent(page)
    const rotation = page.rotate === undefined ? '' : ` /Rotate ${page.rotate}`
    put(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.widthPt} ${page.heightPt}]${rotation} /Resources << /Font << /F1 3 0 R >> /Properties << /MC0 4 0 R >> >> /Contents ${contentId} 0 R >>`)
    put(contentId, `<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}endstream`)
  })
  if (encryption) {
    put(encryptId, `<< /Filter /Standard /V 1 /R 2 /Length 40 /O <${encryption.owner}> /U <${encryption.user}> /P -4 >>`)
  }

  let output = '%PDF-1.4\n% Synthetic uncompressed fixture\n'
  const offsets = [0]
  for (let id = 1; id <= (encrypted ? encryptId : encryptId - 1); id += 1) {
    if (!objects[id]) throw new Error(`Missing PDF object ${id}.`)
    offsets[id] = Buffer.byteLength(output, 'ascii')
    output += objects[id]
  }
  const xrefOffset = Buffer.byteLength(output, 'ascii')
  const count = (encrypted ? encryptId : encryptId - 1) + 1
  output += `xref\n0 ${count}\n0000000000 65535 f \n`
  for (let id = 1; id < count; id += 1) {
    output += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  }
  const encryptionReference = encrypted ? ` /Encrypt ${encryptId} 0 R` : ''
  const id = hex(DOCUMENT_ID)
  output += `trailer\n<< /Size ${count} /Root 1 0 R${encryptionReference} /ID [<${id}> <${id}>] >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return new TextEncoder().encode(output)
}

export function onePageVectorPdf({ widthPt, heightPt, operators, text = [], rotate }) {
  return writePdf([{ widthPt, heightPt, operators, text, rotate }])
}

export function multiPageVectorPdf(pages) {
  return writePdf(pages.map(page => ({ text: [], ...page })))
}

// Task 12 source art is drawn independently in PDF coordinates. Two labelled
// closed rooms share a wall; the exterior dimension terminates on the left
// room's lower architectural edge and never reuses production scale geometry.
function syntheticTwoRoomPage({ dimensionText = "12'-0\"", titleHint = null, pageLabel = '' } = {}) {
  const operators = [
    rectangleOperators(40, 360, 120, 120),
    '40 360 m 40 240 l 160 240 l 160 360 l S',
    '40 240 m 160 240 l S',
    '40 240 m 40 360 l S',
    '160 240 m 160 360 l S',
  ].join('\n')
  const text = [
    { x: 100, y: 230, size: 8, value: dimensionText },
    { x: 100, y: 420, size: 8, value: `BEDROOM 101${pageLabel}` },
    { x: 100, y: 300, size: 8, value: `BATH 102${pageLabel}` },
  ]
  if (titleHint) text.push({ x: 40, y: 500, size: 8, value: titleHint })
  return { widthPt: 720, heightPt: 540, operators, text }
}

export function syntheticTwoRoomPdf(options = {}) {
  return onePageVectorPdf(syntheticTwoRoomPage(options))
}

export function syntheticTwoRoomConflictPdf() {
  return syntheticTwoRoomPdf({ titleHint: '1/4" = 1\'-0"' })
}

export function syntheticTwoRoomMultipagePdf() {
  return multiPageVectorPdf([
    syntheticTwoRoomPage({ pageLabel: ' — PAGE ONE' }),
    syntheticTwoRoomPage({ pageLabel: ' — PAGE TWO' }),
  ])
}

// The document has a real Standard-security dictionary and identity. Extraction
// without a password must stop before any encrypted page content is consumed.
export function encryptedVectorPdf() {
  return writePdf([{
    widthPt: 100,
    heightPt: 100,
    operators: '10 10 m 20 20 l S',
    text: [],
  }], true)
}

export function rectangleOperators(x, y, width, height) {
  return `${x} ${y} ${width} ${height} re S`
}

export function dimensionOperators(x1, y1, x2, y2, extension = 4) {
  return [
    `${x1} ${y1} m ${x2} ${y2} l S`,
    `${x1} ${y1 - extension} m ${x1} ${y1 + extension} l S`,
    `${x2} ${y2 - extension} m ${x2} ${y2 + extension} l S`,
  ].join('\n')
}

export function openingOperators(x, y, width) {
  return `${x} ${y} m ${x + width / 2} ${y} l ${x + width / 2} ${y + width / 2} ${x + width / 2} ${y + width} ${x} ${y + width} c S`
}

function fixtureCoordinate(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error('Fixture coordinates must be finite.')
  return String(number)
}

// These helpers draw every source mark independently. No production geometry
// writer or scale calculator supplies the dimension line, extensions or text.
export async function scaleDrawingExtraction({
  dimensions,
  envelope = true,
  notes = [],
  sheetBorder = false,
  additionalRectangles = [],
}) {
  if (!Array.isArray(dimensions) || dimensions.length === 0) {
    throw new Error('At least one synthetic dimension is required.')
  }
  const prepared = dimensions.map((dimension, index) => {
    const measuredPt = fixtureCoordinate(dimension.measuredPt)
    if (!/^\d+(?:\.\d+)?$/.test(measuredPt) || Number(measuredPt) <= 0) {
      throw new Error('Fixture measured length must be a positive decimal.')
    }
    const angle = dimension.angle ?? 0
    if (angle !== 0 && angle !== 90) throw new Error('Fixture dimensions support horizontal or vertical geometry.')
    return {
      text: dimension.text,
      measuredPt: Number(measuredPt),
      angle,
      exterior: dimension.exterior !== false,
      slot: dimension.slot ?? index,
    }
  })
  const horizontal = Math.max(0, ...prepared.filter(item => item.angle === 0).map(item => item.measuredPt))
  const vertical = Math.max(0, ...prepared.filter(item => item.angle === 90).map(item => item.measuredPt))
  const envelopeWidth = Math.max(300, horizontal + 80)
  const envelopeHeight = Math.max(240, vertical + 80)
  const operators = []
  const text = []
  const border = sheetBorder
    ? { x: 40, y: 60, width: envelopeWidth + 140, height: envelopeHeight + 160 }
    : null
  if (border) operators.push(rectangleOperators(border.x, border.y, border.width, border.height))
  if (envelope) operators.push(rectangleOperators(100, 150, envelopeWidth, envelopeHeight))
  for (const rectangle of additionalRectangles) {
    for (const key of ['x', 'y', 'width', 'height']) fixtureCoordinate(rectangle[key])
    if (rectangle.width <= 0 || rectangle.height <= 0) throw new Error('Fixture rectangles require positive dimensions.')
    operators.push(rectangleOperators(rectangle.x, rectangle.y, rectangle.width, rectangle.height))
  }

  for (const item of prepared) {
    if (item.angle === 0) {
      const y = item.exterior ? 110 - item.slot * 50 : 250 + item.slot * 50
      const x = item.exterior ? 100 : 140
      const extensionY = item.exterior ? 150 : y - 40
      operators.push(
        `${x} ${y} m ${fixtureCoordinate(x + item.measuredPt)} ${y} l S`,
        `${x} ${y} m ${x} ${extensionY} l S`,
        `${fixtureCoordinate(x + item.measuredPt)} ${y} m ${fixtureCoordinate(x + item.measuredPt)} ${extensionY} l S`,
      )
      text.push({
        x: fixtureCoordinate(x + item.measuredPt / 2),
        y: y - 10,
        size: 8,
        value: item.text,
        rotationDegrees: 0,
      })
    } else {
      const x = item.exterior ? 70 - item.slot * 50 : 200 + item.slot * 50
      const y = 150
      const extensionX = item.exterior ? 100 : x - 40
      operators.push(
        `${x} ${y} m ${x} ${fixtureCoordinate(y + item.measuredPt)} l S`,
        `${x} ${y} m ${extensionX} ${y} l S`,
        `${x} ${fixtureCoordinate(y + item.measuredPt)} m ${extensionX} ${fixtureCoordinate(y + item.measuredPt)} l S`,
      )
      text.push({
        x: x - 10,
        y: fixtureCoordinate(y + item.measuredPt / 2),
        size: 8,
        value: item.text,
        rotationDegrees: 90,
      })
    }
  }
  notes.forEach((value, index) => text.push({ x: 20, y: 40 + index * 12, size: 6, value }))
  const rectangles = [...(border ? [border] : []), ...additionalRectangles]
  const bytes = onePageVectorPdf({
    widthPt: Math.max(720, 160 + envelopeWidth, ...rectangles.map(rectangle => rectangle.x + rectangle.width + 40)),
    heightPt: Math.max(600, 200 + envelopeHeight, ...rectangles.map(rectangle => rectangle.y + rectangle.height + 40)),
    operators: operators.join('\n'),
    text,
  })
  return extractVectorPage({
    bytes,
    sourceId: '33333333-3333-4333-8333-333333333333',
    filename: 'synthetic-scale.pdf',
    page: 1,
  })
}

export async function exteriorDimensionExtraction(options = {}) {
  return scaleDrawingExtraction({
    dimensions: [{ text: "38'-0\"", measuredPt: '342', ...options }],
    envelope: options.envelope,
    notes: options.notes,
  })
}

// Room fixtures are drawn independently in top-left plan coordinates. The
// helper performs only the requested affine transform and PDF y inversion;
// expected room coordinates are authored by the tests from these commands.
function transformedRoomPoint(point, transform = {}) {
  const scale = transform.scale ?? 1
  const rotation = transform.rotateDegrees ?? 0
  if (![0, 90, 180, 270].includes(rotation)) throw new Error('Room fixture rotation must be a right angle.')
  const x = Number(point[0]) * scale
  const y = Number(point[1]) * scale
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(scale)) {
    throw new Error('Room fixture coordinates must be finite.')
  }
  const rotated = rotation === 0 ? [x, y]
    : rotation === 90 ? [-y, x]
      : rotation === 180 ? [-x, -y]
        : [y, -x]
  return [
    fixtureCoordinate(rotated[0] + (transform.translate?.[0] ?? 0)),
    fixtureCoordinate(rotated[1] + (transform.translate?.[1] ?? 0)),
  ]
}

function roomPathOperators(path, heightPt, transform) {
  const point = value => {
    const [x, y] = transformedRoomPoint(value, transform)
    return `${x} ${fixtureCoordinate(heightPt - Number(y))}`
  }
  const commands = path.commands ?? [
    ...path.points.slice(1).map(to => ({ op: 'line', to })),
    ...(path.close ? [{ op: 'close' }] : []),
  ]
  const initial = path.commands ? path.commands[0]?.to : path.points[0]
  if (!initial) throw new Error('Room fixture paths require an initial point.')
  const body = commands.map(command => {
    if (command.op === 'move') return ''
    if (command.op === 'line') return `${point(command.to)} l`
    if (command.op === 'curve') return `${point(command.c1)} ${point(command.c2)} ${point(command.to)} c`
    if (command.op === 'close') return 'h'
    throw new Error('Unsupported independent room fixture command.')
  })
  return `${point(initial)} m ${body.join(' ')} S`
}

export async function roomDrawingExtraction({
  paths,
  text = [],
  widthPt = 240,
  heightPt = 180,
  transform,
  reverseSource = false,
}) {
  const orderedPaths = reverseSource ? [...paths].reverse() : paths
  const orderedText = reverseSource ? [...text].reverse() : text
  const operators = orderedPaths.map(path => roomPathOperators(path, heightPt, transform))
  const texts = orderedText.map(item => {
    const [x, y] = transformedRoomPoint([item.x, item.y], transform)
    return {
      x,
      y: fixtureCoordinate(heightPt - Number(y)),
      size: item.size ?? 6,
      value: item.value,
      rotationDegrees: transform?.rotateDegrees ?? 0,
    }
  })
  return extractVectorPage({
    bytes: onePageVectorPdf({ widthPt, heightPt, operators: operators.join('\n'), text: texts }),
    sourceId: '44444444-4444-4444-8444-444444444444',
    filename: 'synthetic-rooms.pdf',
    page: 1,
  })
}

export async function twoRoomPlanExtraction({
  leftLabel = 'BEDROOM 101',
  rightLabel = 'BATH 102',
  sharedWallDoor = true,
  leftWindow = true,
  transform,
  reverseSource = false,
  widthPt = 240,
  heightPt = 180,
} = {}) {
  const paths = [
    { points: [[20, 20], [100, 20], [100, 80], [20, 80]], close: true },
    { points: [[100, 20], [180, 20], [180, 80], [100, 80]], close: true },
  ]
  const text = [
    { x: 55, y: 50, value: leftLabel },
    { x: 140, y: 50, value: rightLabel },
  ]
  if (sharedWallDoor) {
    paths.push({ commands: [
      { op: 'move', to: [100, 45] },
      { op: 'line', to: [100, 55] },
      { op: 'curve', c1: [100, 65], c2: [90, 65], to: [90, 55] },
    ], points: [[100, 45]] })
    text.push({ x: 108, y: 53, value: 'DOOR D1' })
  }
  if (leftWindow) {
    paths.push(
      { points: [[20, 35], [20, 45]] },
      { points: [[22, 35], [22, 45]] },
    )
    text.push({ x: 35, y: 40, value: 'WINDOW W1' })
  }
  return roomDrawingExtraction({ paths, text, transform, reverseSource, widthPt, heightPt })
}

export async function bedroomBathPlanExtraction({
  leftLabel = 'BEDROOM 101',
  rightLabel = 'BATH 102',
  leftWindow = true,
  closet = true,
  transform,
  reverseSource = false,
  widthPt = 240,
  heightPt = 180,
} = {}) {
  const paths = [
    { points: [[20, 20], [100, 20], [100, 80], [20, 80]], close: true },
    { points: [[100, 20], [180, 20], [180, 80], [100, 80]], close: true },
    { commands: [
      { op: 'move', to: [100, 45] },
      { op: 'line', to: [100, 55] },
      { op: 'curve', c1: [100, 65], c2: [90, 65], to: [90, 55] },
    ], points: [[100, 45]] },
  ]
  const text = [
    ...(leftLabel === null ? [] : [{ x: 45, y: 35, value: leftLabel }]),
    ...(rightLabel === null ? [] : [{ x: 140, y: 50, value: rightLabel }]),
    { x: 108, y: 53, value: 'DOOR D1' },
  ]
  if (leftWindow) {
    paths.push(
      { points: [[20, 35], [20, 45]] },
      { points: [[22, 35], [22, 45]] },
    )
    text.push({ x: 35, y: 40, value: 'WINDOW W1' })
  }
  if (closet) {
    paths.push({ points: [[65, 55], [85, 55], [85, 75], [65, 75]], close: true })
    text.push({ x: 75, y: 65, value: 'CLOSET C1' })
  }
  return roomDrawingExtraction({
    paths, text, transform, reverseSource, widthPt, heightPt,
  })
}

export function syntheticVectorDocument() {
  const operators = Array.from({ length: 500 }, (_, i) =>
    rectangleOperators(10 + (i % 25) * 35, 10 + Math.floor(i / 25) * 32, 20, 16),
  ).join('\n')
  const text = Array.from({ length: 150 }, (_, i) => ({
    x: 10 + Math.floor(i / 15) * 90,
    y: 660 + (i % 15) * 16,
    size: 7,
    value: 'Label ' + i,
  }))
  return {
    bytes: onePageVectorPdf({ widthPt: 960, heightPt: 960, operators, text }),
    sourceId: '11111111-2222-4333-8444-555555555555',
    filename: 'public-grid.pdf',
    page: 1,
  }
}

// All dimensions, anchor offsets and physical spans are input data. Rotation
// changes the PDF coordinate system, retaining the same displayed plan.
export function independentPlans() {
  return [
    { label: 'Gamma', x: 120, y: 180, w: 1440, h: 620, feet: 36, px: 90, py: 40 },
    { label: 'Delta', x: 160, y: 200, w: 1320, h: 540, feet: 33, px: 130, py: 70 },
  ].map((plan) => ({
    label: plan.label,
    variants: ['original', 'translated', 'scaled', 'rotated', 'relabeled'].map((name) => {
      const k = name === 'scaled' ? 0.8 : 1
      const left = plan.x + (name === 'translated' ? 45 : 0),
        top = plan.y + (name === 'translated' ? 35 : 0)
      const right = left + plan.w * k,
        bottom = top + plan.h * k,
        dim = bottom + 90
      const rotated = name === 'rotated'
      const point = (x, y) => (rotated ? [y, x] : [x, 1200 - y])
      const path = (...points) =>
        points.map(([x, y], i) => point(x, y).join(' ') + (i ? ' l' : ' m')).join(' ')
      const label = name === 'relabeled' ? 'Renamed work area' : plan.label
      const text = (x, y, value) => {
        const [a, b] = point(x, y)
        return { x: a, y: b, value, size: 7, rotationDegrees: rotated ? 90 : 0 }
      }
      const bytes = onePageVectorPdf({
        widthPt: rotated ? 1200 : 1800,
        heightPt: rotated ? 1800 : 1200,
        rotate: rotated ? 90 : 0,
        operators: [
          path([left, top], [right, top], [right, bottom], [left, bottom]) + ' h S',
          path([left, dim], [right, dim]) + ' S',
          path([left, dim], [left, bottom]) + ' S',
          path([right, dim], [right, bottom]) + ' S',
        ].join('\n'),
        text: [text(left + 40, top - 10, label), text((left + right) / 2, dim + 10, plan.feet + '\'-0"')],
      })
      return {
        name,
        label,
        bytes,
        left,
        top,
        right,
        bottom,
        panel: { x: left + plan.px * k, y: top + plan.py * k },
      }
    }),
  }))
}
