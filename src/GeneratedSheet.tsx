import type { ReactNode } from 'react'
import type { PlacementFinding } from '../shared/placement.ts'
import type { SheetElement, SheetScene } from '../shared/sheetScene.ts'
import type { GeneratedVectorPdf } from '../shared/vectorPdf.ts'

export type GeneratedSheetProps = {
  result: { scene: SheetScene; findings: PlacementFinding[] }
  pdf: GeneratedVectorPdf
  comparison?: ReactNode
  filename?: string
}

function svgPath(element: Extract<SheetElement, { kind: 'path' }>): string {
  const point = (at: { x: string; y: string }) => `${Number(at.x)} ${Number(at.y)}`
  return element.commands.map(command => {
    if (command.op === 'move') return `M ${point(command.to)}`
    if (command.op === 'line') return `L ${point(command.to)}`
    if (command.op === 'curve') return `C ${point(command.c1)} ${point(command.c2)} ${point(command.to)}`
    return 'Z'
  }).join(' ')
}

export function safeSheetFilename(value: string, fallback = 'generated-sheet'): string {
  const cleaned = value.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ').replace(/[. ]+$/g, '').slice(0, 160)
  return `${cleaned || fallback}.pdf`
}

function downloadExactBytes(bytes: Uint8Array, filename: string): void {
  const copy = bytes.slice()
  const url = URL.createObjectURL(new Blob([copy.buffer as ArrayBuffer], { type: 'application/pdf' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = safeSheetFilename(filename)
  anchor.style.display = 'none'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function GeneratedSheet({ result, pdf, comparison, filename }: GeneratedSheetProps) {
  const { scene, findings } = result
  const title = scene.observations.sheet.title
  const identifier = scene.observations.sheet.identifier
  const digestMismatch = pdf.sceneDigest !== scene.digest
  const issues: PlacementFinding[] = digestMismatch ? [{
    code: 'sheet-pdf-scene-mismatch',
    message: 'The PDF was not written from this exact scene; download is blocked.',
  }, ...findings] : findings
  const downloadBlocked = issues.length > 0
  return (
    <section aria-label="Generated sheet" data-generator-version={pdf.generatorVersion}>
      <header>
        <h2>{identifier} — {title}</h2>
        <button type="button" disabled={downloadBlocked} onClick={() => {
          if (!downloadBlocked) downloadExactBytes(pdf.bytes, filename ?? identifier)
        }}>
          Download PDF
        </button>
      </header>
      <svg
        role="img"
        aria-label={`${identifier} — ${title}`}
        data-sheet-scene="studio-sheet-scene@1"
        data-scene-digest={scene.digest}
        data-output-digest={pdf.outputDigest}
        viewBox={`0 0 ${scene.widthPt} ${scene.heightPt}`}
        width="100%"
        style={{ display: 'block', maxHeight: '80vh', background: '#fff', border: '1px solid #bbb' }}
        preserveAspectRatio="xMidYMid meet"
      >
        <title>{identifier} — {title}</title>
        <desc>Accessible preview of the same ordered vector scene used for the downloadable PDF.</desc>
        {scene.layers.map(layer => (
          <g key={layer.id} data-layer-id={layer.id} id={`sheet-layer-${layer.id}`}>
            {layer.elements.map(element => {
              if (element.kind === 'path') return (
                <path
                  key={element.id} data-element-id={element.id} d={svgPath(element)}
                  fill={element.fill ?? 'none'} stroke={element.stroke} strokeWidth={Number(element.widthPt)}
                  strokeDasharray={element.dashPt.length ? element.dashPt.map(Number).join(' ') : undefined}
                  vectorEffect="non-scaling-stroke"
                />
              )
              if (element.kind === 'text') return (
                <text
                  key={element.id} data-element-id={element.id} x={Number(element.at.x)} y={Number(element.at.y)}
                  fontSize={Number(element.sizePt)} fontFamily="Helvetica, Arial, sans-serif" fill="#111111"
                  transform={Number(element.rotationDegrees) === 0 ? undefined
                    : `rotate(${Number(element.rotationDegrees)} ${Number(element.at.x)} ${Number(element.at.y)})`}
                >
                  {element.text}
                </text>
              )
              return (
                <image
                  key={element.id} data-element-id={element.id} x={Number(element.at.x)} y={Number(element.at.y)}
                  width={Number(element.widthPt)} height={Number(element.heightPt)}
                  href={`data:image/png;base64,${element.base64}`} preserveAspectRatio="xMidYMid meet"
                />
              )
            })}
          </g>
        ))}
      </svg>
      <section aria-label="Sheet issues">
        <h3>Sheet issues</h3>
        {issues.length === 0 ? <p>No sheet generation issues.</p> : (
          <ul>{issues.map((finding, index) => <li key={`${finding.code}-${index}`}>
            <strong>{finding.code}</strong>: {finding.message}
          </li>)}</ul>
        )}
      </section>
      {comparison ? <section aria-label="Reference comparison"><h3>Reference comparison</h3>{comparison}</section> : null}
      <p>
        Scene {scene.digest} · PDF SHA-256 {pdf.sha256} · {pdf.pdfLibVersion === '1.17.1' ? 'pdf-lib 1.17.1' : pdf.pdfLibVersion}
      </p>
    </section>
  )
}
