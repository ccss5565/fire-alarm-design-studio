import { useState, useEffect } from 'react'
import { Ruler, DoorOpen, ScanText, BoxSelect, Check } from 'lucide-react'
import { inches, scaleHints, crosses, insideBox, type Hint } from '../shared/scales.ts'
import type { Floor, Point } from '../shared/design.ts'
import { Modal } from './ui.tsx'

export type Reference = 'door' | 'dimension'
type Props = {
  floor: Floor
  zone: number
  close: () => void
  measure: (mode: Reference) => void
  detail: (n: number) => void
  create: () => void
  remove: () => void
  apply: (s: Floor['scale']) => void
  background?: string
  scanned: boolean
}
export function PickScale({
  floor: f,
  zone,
  close,
  measure,
  detail,
  create,
  remove,
  apply,
  background,
  scanned,
}: Props) {
  const target = zone < 0 ? f : f.details![zone]
  const [confirmed, check] = useState(false)
  const [extra, setExtra] = useState<Hint[]>([])
  const [state, update] = useState('idle')
  const [force, scan] = useState(false)
  useEffect(() => {
    if (!scanned || !background || (!force && !f.scan)) return
    let alive = true
    let release: (() => void) | undefined
    update('scanning')
    void (async () => {
      try {
        const { createWorker, OEM } = await import('tesseract.js')
        const path = location.origin + '/assets/'
        const worker = await createWorker('eng', OEM.LSTM_ONLY, {
          langPath: path.slice(0, -1),
          workerPath: path + 'ocr-worker.js',
          corePath: path + 'ocr-core.js',
          workerBlobURL: false,
          cacheMethod: 'none',
          errorHandler: () => {
            if (alive) update('failed')
          },
        })
        release = () => void worker.terminate()
        if (!alive) return
        const { data } = await worker.recognize(background)
        if (alive) {
          setExtra(scaleHints(data.text.split('\n'), 'OCR'))
          update('done')
        }
      } catch {
        if (alive) update('failed')
      } finally {
        release?.()
        release = undefined
      }
    })()
    return () => {
      alive = false
      release?.()
      release = undefined
    }
  }, [force, scanned, background, f.scan])
  const hints = [...(f.hints || []), ...extra]
  const ratios = hints.filter((h) => h.ratio)
  const conflicted =
    new Set(ratios.map((h) => h.ratio)).size > 1 || hints.some((h) => h.kind === 'no-scale')
  const [chosen, set] = useState('')
  const candidate = chosen === '' ? undefined : hints[Number(chosen)]
  function applyRatio() {
    if (!candidate?.ratio || !f.paperWidth || !confirmed) return
    const box = zone < 0 ? { a: { x: 0, y: 0 }, b: { x: f.width, y: 0 } } : f.details![zone]
    const a = box.a,
      b = { x: box.b.x, y: a.y }
    const feet = (((Math.abs(b.x - a.x) * f.paperWidth) / f.width / 72) * candidate.ratio) / 12
    if (feet > 100000) {
      alert('Scale outside the supported range. Use a known distance.')
      return
    }
    apply({ a, b, feet, confirmed: true, reference: candidate.origin + ' · ' + candidate.text })
  }
  return (
    <Modal title="Calibrate drawing" close={close}>
      <div className="scaleTarget">
        {f.name} · {zone < 0 ? 'Full page' : 'Detail ' + (zone + 1)}
      </div>
      {target.scale && (
        <p>
          Current reference · {target.scale.reference || 'Earlier manual scale'} ·{' '}
          {Number((target.scale.feet * 12).toFixed(5))} in
        </p>
      )}
      {scanned && (
        <div className="scanLine">
          {state === 'scanning' ? (
            'Reading page text on this computer…'
          ) : state === 'failed' ? (
            'Text recognition failed. Use a known distance.'
          ) : state === 'done' ? (
            'Local text recognition complete'
          ) : (
            <button disabled={!background} onClick={() => scan(true)}>
              <ScanText />
              Read scanned text
            </button>
          )}
        </div>
      )}
      {conflicted && (
        <p className="notice">Conflicting scales or unscaled details. Verify each area separately.</p>
      )}
      {hints.length > 0 && (
        <div className="scaleHints">
          {hints.map((h, i) => (
            <button
              key={i}
              className={h.ratio && chosen === String(i) ? 'active' : ''}
              disabled={!h.ratio || !f.paperWidth}
              onClick={() => {
                set(String(i))
                check(false)
              }}
            >
              <span>
                <strong>{h.text}</strong>
                <small>
                  {h.origin === 'OCR'
                    ? 'OCR · Low confidence'
                    : h.ratio
                      ? 'PDF text · Candidate'
                      : 'Reference only · Measure manually'}
                </small>
              </span>
              {h.ratio && <b>1:{h.ratio}</b>}
            </button>
          ))}
        </div>
      )}
      {candidate && (
        <>
          <label className="layer">
            <input type="checkbox" checked={confirmed} onChange={(e) => check(e.target.checked)} />I
            checked this scale against a known dimension in this area, including any resizing.
          </label>
          <button disabled={!confirmed} className="primary wide" onClick={applyRatio}>
            <Check />
            Apply selected scale
          </button>
        </>
      )}
      <p>
        {!ratios.length
          ? 'Would you like to calibrate the drawing using an exterior door opening?'
          : 'You can also set the scale with two points.'}
      </p>
      <button className="box wide" onClick={() => measure('door')}>
        <DoorOpen />
        Use door opening
      </button>
      <button className="box wide" onClick={() => measure('dimension')}>
        <Ruler />
        Use another dimension
      </button>
      {zone < 0 && (
        <button className="wide" onClick={create}>
          <BoxSelect />
          Mark a separate detail
        </button>
      )}
      {(f.details || []).map((_, i) => (
        <button key={i} onClick={() => detail(i)}>
          Detail {i + 1}
        </button>
      ))}
      {zone >= 0 && <button onClick={() => detail(-1)}>Full page</button>}
      {zone >= 0 && <button onClick={remove}>Remove detail</button>}
      {target.scale && <button onClick={() => apply(null)}>Clear scale</button>}
      <button className="wide" onClick={close}>
        Skip for now
      </button>
    </Modal>
  )
}
export function EnterDistance({
  mode,
  points,
  door,
  close,
  apply,
  box,
  details,
}: {
  mode: Reference
  points: Point[]
  door: string
  close: () => void
  apply: (s: NonNullable<Floor['scale']>, text: string) => void
  details?: Floor['details']
  box?: { a: Point; b: Point }
}) {
  const [value, input] = useState(mode === 'door' ? door : '')
  const [ok, confirm] = useState(false)
  const distance = inches(value)
  const outside =
    (box && points.some((p) => !insideBox(p, box))) ||
    details?.some((d) => d !== box && crosses(points[0], points[1], d))
  return (
    <Modal title={mode === 'door' ? 'Exterior door opening' : 'Known dimension'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!distance || !ok || outside) return
          apply(
            {
              a: points[0],
              b: points[1],
              feet: distance / 12,
              confirmed: true,
              reference: mode === 'door' ? 'Exterior door' : 'Known dimension',
            },
            value,
          )
        }}
      >
        {mode === 'door' && (
          <p className="notice">
            Suggested width only. Verify the actual opening between the two points. Door widths vary.
          </p>
        )}
        <label>
          Known distance (inches)
          <input
            autoFocus
            required
            maxLength={32}
            placeholder="36 or 36 1/2"
            value={value}
            onChange={(e) => {
              input(e.target.value)
              confirm(false)
            }}
          />
        </label>
        <p>
          {outside
            ? 'Keep both points inside the selected area and clear of other details.'
            : distance
              ? Number(distance.toFixed(5)) + ' in · ' + Number((distance / 12).toFixed(5)) + ' ft'
              : 'Enter a positive decimal or fraction.'}
        </p>
        <label className="layer">
          <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />I confirmed
          this dimension
        </label>
        <button className="primary" disabled={!ok || !distance || outside}>
          <Check />
          Set scale
        </button>
      </form>
    </Modal>
  )
}
