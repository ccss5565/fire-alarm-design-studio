import { createHash } from 'node:crypto'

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
  const text = (page.text ?? []).map(item =>
    `BT /F1 ${item.size} Tf 1 0 0 1 ${item.x} ${item.y} Tm (${pdfText(item.value)}) Tj ET`,
  ).join('\n')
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
