import pdfLibrary from 'pdf-lib/package.json' with { type: 'json' }
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { canonicalize, contentDigest } from './canonical.ts'
import { verifyCompanyTemplate, type CompanyTemplate } from './companyTemplate.ts'
import type { PlacementFinding } from './placement.ts'
import {
  sceneToReferenceObservations,
  sheetSceneSchema,
  type SheetElement,
  type SheetScene,
} from './sheetScene.ts'

export type GeneratedVectorPdf = {
  bytes: Uint8Array
  sha256: string
  sceneDigest: string
  outputDigest: string
  generatorVersion: 'studio-vector-pdf@1'
  pdfLibVersion: '1.17.1'
}

const GENERATOR = 'studio-vector-pdf@1' as const
const PDF_LIB_VERSION = '1.17.1' as const
const MAX_SCENE_BYTES = 2 * 1024 * 1024
const MAX_PDF_BYTES = 4 * 1024 * 1024

function color(value: string) {
  return rgb(Number.parseInt(value.slice(1, 3), 16) / 255,
    Number.parseInt(value.slice(3, 5), 16) / 255,
    Number.parseInt(value.slice(5, 7), 16) / 255)
}
function pdfY(y: string, height = 0): number {
  return 3024 - Number(y) - height
}
function pathData(element: Extract<SheetElement, { kind: 'path' }>): string {
  const point = (point: { x: string; y: string }) => `${Number(point.x)} ${pdfY(point.y)}`
  return element.commands.map(command => {
    if (command.op === 'move') return `M ${point(command.to)}`
    if (command.op === 'line') return `L ${point(command.to)}`
    if (command.op === 'curve') return `C ${point(command.c1)} ${point(command.c2)} ${point(command.to)}`
    return 'Z'
  }).join(' ')
}
function bytesFromBase64(value: string): Uint8Array {
  const decoded = atob(value)
  const bytes = new Uint8Array(decoded.length)
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index)
  return bytes
}
async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes.slice())
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyVectorPdfIntegrity(scene: SheetScene, pdf: GeneratedVectorPdf): Promise<PlacementFinding[]> {
  const findings: PlacementFinding[] = []
  const add = (code: string, message: string) => findings.push({ code, message })
  const parsed = sheetSceneSchema.safeParse(scene)
  if (!parsed.success) {
    add('sheet-scene-invalid', 'The supplied sheet scene failed strict validation; regenerate the sheet before download.')
    return findings
  }
  const checkedScene = parsed.data
  let sceneDigest: string
  try {
    sceneDigest = await contentDigest(checkedScene)
  } catch {
    add('sheet-scene-digest-mismatch', 'The supplied sheet scene seal could not be recomputed; regenerate the sheet before download.')
    return findings
  }
  if (sceneDigest !== checkedScene.digest) {
    add('sheet-scene-digest-mismatch', 'The sheet scene changed without a matching scene seal; regenerate the PDF before download.')
  }
  if (pdf?.sceneDigest !== checkedScene.digest) {
    add('sheet-pdf-scene-mismatch', 'The PDF was not written from this exact scene; download is blocked.')
  }
  let actualSha256: string | null = null
  try {
    if (!(pdf?.bytes instanceof Uint8Array)) throw new Error('PDF bytes are unavailable')
    actualSha256 = await sha256(pdf.bytes)
  } catch {
    add('sheet-pdf-integrity-unresolved', 'The actual PDF bytes could not be hashed; regenerate the PDF before download.')
  }
  if (actualSha256 !== null && pdf.sha256 !== actualSha256) {
    add('sheet-pdf-sha256-mismatch', 'The actual PDF byte hash differs from its declared SHA-256; regenerate the PDF before download.')
  }
  if (pdf?.generatorVersion !== GENERATOR) {
    add('sheet-pdf-generator-version-mismatch', `The PDF generator version must be exactly ${GENERATOR}; download is blocked.`)
  }
  if (pdf?.pdfLibVersion !== PDF_LIB_VERSION) {
    add('sheet-pdf-lib-version-mismatch', `The PDF library version must be exactly ${PDF_LIB_VERSION}; download is blocked.`)
  }
  if (actualSha256 !== null) {
    try {
      const outputDigest = await contentDigest({
        algorithm: 'studio-vector-pdf-output@1', sceneDigest: checkedScene.digest, sha256: actualSha256,
        generatorVersion: GENERATOR, pdfLibVersion: PDF_LIB_VERSION,
      })
      if (pdf.outputDigest !== outputDigest) {
        add('sheet-pdf-output-digest-mismatch', 'The PDF output seal does not match its actual bytes, scene and exact generator versions; regenerate it before download.')
      }
    } catch {
      add('sheet-pdf-integrity-unresolved', 'The PDF output seal could not be recomputed; regenerate the PDF before download.')
    }
  }
  return findings
}

export async function writeVectorPdf(
  scene: SheetScene,
  template: CompanyTemplate,
  generatedAt: string,
): Promise<GeneratedVectorPdf> {
  if (pdfLibrary.version !== PDF_LIB_VERSION) throw new Error('Unsupported installed PDF writer version.')
  const checkedScene = sheetSceneSchema.parse(scene)
  if (await contentDigest(checkedScene) !== checkedScene.digest) {
    throw new Error('The sheet scene digest does not match its sealed content.')
  }
  sceneToReferenceObservations(checkedScene)
  if (new TextEncoder().encode(canonicalize(checkedScene)).byteLength > MAX_SCENE_BYTES) {
    throw new Error('Serialized sheet scene exceeds the 2 MiB limit.')
  }
  const templateFindings = await verifyCompanyTemplate(template)
  if (templateFindings.length) throw new Error(`The PDF company template is invalid: ${templateFindings.join(',')}`)
  if (!template.logo) throw new Error('sheet-logo-unavailable: a validated PNG logo is required for PDF output.')
  const date = new Date(generatedAt)
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== generatedAt) {
    throw new Error('PDF generatedAt must be an exact ISO timestamp with milliseconds.')
  }
  const expectedLayers = ['architecture', 'rooms-labels', 'circuits', 'devices', 'keyplan-scale', 'title-branding', 'notes']
  if (JSON.stringify(checkedScene.layers.map(layer => layer.id)) !== JSON.stringify(expectedLayers)) {
    throw new Error('PDF output requires the seven ordered sheet scene layers.')
  }
  const logos = checkedScene.layers.flatMap(layer => layer.elements)
    .filter((element): element is Extract<SheetElement, { kind: 'logo' }> => element.kind === 'logo')
  if (logos.length !== 1 || logos[0].sha256 !== template.logo.sha256 || logos[0].base64 !== template.logo.base64) {
    throw new Error('The scene must contain exactly the active validated template logo.')
  }

  const document = await PDFDocument.create({ updateMetadata: false })
  const page = document.addPage([2160, 3024])
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)
  const logo = await document.embedPng(bytesFromBase64(template.logo.base64))
  document.setProducer(`Fire Alarm Design Studio ${GENERATOR}`)
  document.setCreator('Fire Alarm Design Studio')
  document.setTitle(checkedScene.observations.sheet.title)
  document.setSubject(`Generated sheet ${checkedScene.observations.sheet.identifier}`)
  document.setCreationDate(date)
  document.setModificationDate(date)
  document.setLanguage('en-US')

  try {
    for (const layer of checkedScene.layers) {
      for (const element of layer.elements) {
        if (element.kind === 'path') {
          const options = {
            x: 0, y: 0,
            borderColor: color(element.stroke),
            borderWidth: Number(element.widthPt),
            borderDashArray: element.dashPt.map(Number),
            ...(element.fill ? { color: color(element.fill) } : {}),
          }
          if (element.commands.length) page.drawSvgPath(pathData(element), options)
        } else if (element.kind === 'text') {
          if (!element.text) continue
          const font = element.id === 'sheet:title' || element.id === 'sheet:identifier' ? bold : regular
          const size = Number(element.sizePt)
          // StandardFonts use WinAnsi. Unsupported Unicode is an explicit font
          // limitation, never a silently substituted glyph or raster fallback.
          page.drawText(element.text, {
            x: Number(element.at.x), y: pdfY(element.at.y), size, font,
            color: rgb(0.06, 0.06, 0.06), rotate: degrees(-Number(element.rotationDegrees)),
            lineHeight: size * 1.2,
          })
        } else {
          const width = Number(element.widthPt), height = Number(element.heightPt)
          page.drawImage(logo, {
            x: Number(element.at.x), y: pdfY(element.at.y, height), width, height,
          })
        }
      }
    }
  } catch (error) {
    throw new Error(`PDF vector/text output failed without fallback: ${error instanceof Error ? error.message : String(error)}`)
  }
  const bytes = await document.save({ useObjectStreams: false, updateFieldAppearances: false })
  if (bytes.byteLength > MAX_PDF_BYTES) throw new Error('Generated vector PDF exceeds the 4 MiB limit.')
  const digest = await sha256(bytes)
  const outputDigest = await contentDigest({
    algorithm: 'studio-vector-pdf-output@1', sceneDigest: checkedScene.digest, sha256: digest,
    generatorVersion: GENERATOR, pdfLibVersion: PDF_LIB_VERSION,
  })
  return {
    bytes, sha256: digest, sceneDigest: checkedScene.digest, outputDigest,
    generatorVersion: GENERATOR, pdfLibVersion: PDF_LIB_VERSION,
  }
}
