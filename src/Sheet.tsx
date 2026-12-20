import { useEffect, useState, useRef, type PointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Minus, Plus, Maximize2 } from 'lucide-react'
import { type Device, type Point, type Route, type Floor, symbols, distance } from '../shared/design.ts'
import { layerFor, shapes } from '../shared/geometry.ts'
import { Architecture, SymbolMark, Line } from './Plan.tsx'
export type Tool = 'Select' | 'Detail' | 'Pan' | 'Scale' | 'Survey' | 'Survey pathway' | Route['kind'] | keyof typeof symbols
export type Layers = {
  plan: boolean
  devices: boolean
  routes: boolean
  rooms: boolean
  walls: boolean
  restrictions: boolean
}
export type SurveyDeviceMark = {
  id: string
  at: Point
  kind: Device['kind']
  status: 'existing' | 'relocated' | 'demolished'
  confidence: 'verified' | 'inferred'
  label: string
  title: string
}
export type SurveyPathwayMark = {
  id: string
  points: Point[]
  label: string
  status: 'existing' | 'demolished'
  confidence: 'verified' | 'inferred'
}
export type CoverageLayer = {
  family: 'S' | 'H' | 'V' | 'HS'
  gaps: Point[][]
  rects: Array<{ deviceId: string; x: number; y: number; width: number; height: number; coverageSqFt?: string; coverageUnit?: string }>
  unknown: Array<{ deviceId: string; at: Point }>
}
export type PlacementGhost = {
  proposalPointId: string
  plan: Point
  kind?: Device['kind']
  coverage?: { sqFt: string; unit: string; x: number; y: number; width: number; height: number }
}
const COVERAGE_META: Record<CoverageLayer['family'], { testid: string; fill: string; label: string }> = {
  S: { testid: 'coverage-smoke', fill: '#2a78df', label: 'Smoke coverage' },
  H: { testid: 'coverage-heat', fill: '#d97706', label: 'Heat coverage' },
  V: { testid: 'coverage-strobe', fill: '#dc2626', label: 'Strobe coverage' },
  HS: { testid: 'coverage-horn-strobe', fill: '#7c3aed', label: 'Horn strobe coverage' },
}
type Props = {
  readOnly: boolean
  floor: Floor
  tool: Tool
  selected: string
  points: Point[]
  advanced: boolean
  layers: Layers
  pick: (id: string) => void
  place: (p: Point) => void
  change: (f: Floor) => void
  background?: string
  ghosts?: PlacementGhost[]
  selectedGhost?: string
  pickGhost?: (id: string) => void
  moveGhost?: (id: string, at: Point) => void
  surveyDevices?: SurveyDeviceMark[]
  surveyPathways?: SurveyPathwayMark[]
  stagedSurveyPath?: Point[]
  coverageLayers?: CoverageLayer[]
  wizardTargetSelection?: boolean
  wizardTargetIds?: string[]
  onWizardTargetToggle?: (id: string) => void
}
const base = { x: 0, y: 0, zoom: 1 }
export function Sheet({
  readOnly,
  floor: f,
  tool,
  selected,
  points,
  advanced,
  layers,
  pick,
  place,
  change,
  background,
  ghosts = [],
  selectedGhost = '',
  pickGhost = () => {},
  moveGhost = () => {},
  surveyDevices = [],
  surveyPathways = [],
  stagedSurveyPath = [],
  coverageLayers = [],
  wizardTargetSelection = false,
  wizardTargetIds = [],
  onWizardTargetToggle = () => {},
}: Props) {
  const area = useRef<HTMLDivElement>(null)
  const paper = useRef<SVGSVGElement>(null)
  const [scale, setScale] = useState(0.8)
  const [view, setView] = useState(base)
  const [cursor, setCursor] = useState<Point>()
  const [temp, preview] = useState<Floor>()
  const [space, hold] = useState(false)
  const dragging = useRef<
    | { start: Point; at: Point; offset: typeof view; pan: boolean; id?: string; vertex?: number; ghost?: boolean }
    | undefined
  >(undefined)
  const floor = readOnly ? f : temp || f
  useEffect(() => {
    if (!readOnly) return
    dragging.current = undefined
    preview(undefined)
    setCursor(undefined)
  }, [readOnly])
  useEffect(() => {
    const el = area.current!
    const resize = new ResizeObserver(([{ contentRect: r }]) =>
      setScale(Math.max(0.05, Math.min((r.width - 50) / f.width, (r.height - 86) / f.height))),
    )
    resize.observe(el)
    function down(e: KeyboardEvent) {
      if (e.key === ' ' && e.target === document.body) {
        e.preventDefault()
        hold(true)
      }
    }
    function up() {
      hold(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', up)
    return () => {
      resize.disconnect()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', up)
    }
  }, [f.width, f.height])
  const where = (e: PointerEvent, clamp = true): Point => {
    const r = paper.current!.getBoundingClientRect()
    const point = {
      x: ((e.clientX - r.left) * f.width) / r.width,
      y: ((e.clientY - r.top) * f.height) / r.height,
    }
    return clamp ? {
      x: Math.max(0, Math.min(f.width, point.x)),
      y: Math.max(0, Math.min(f.height, point.y)),
    } : point
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button > 1) return
    const target = e.target as Element
    if (target.closest('button')) return
    const at = where(e)
    const pan = space || tool === 'Pan' || e.button === 1
    if (!pan && !target.closest('svg')) {
      pick('')
      return
    }
    const ghost = target.closest('[data-ghost-id]')?.getAttribute('data-ghost-id') || ''
    if (!pan && ghost) {
      pickGhost(ghost)
      dragging.current = { start: { x: e.clientX, y: e.clientY }, at, offset: view, pan, id: ghost, ghost: true }
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const id = target.closest('[data-id]')?.getAttribute('data-id') || ''
    if (!pan && wizardTargetSelection && f.devices.some((device) => device.id === id)) {
      e.preventDefault()
      onWizardTargetToggle(id)
      dragging.current = undefined
      return
    }
    const route = f.routes.find((r) => r.id === id)
    const vertex = route?.points.findIndex((p) => distance(p, at) < 10)
    if (!pan && tool === 'Select') pick(id)
    dragging.current = { start: { x: e.clientX, y: e.clientY }, at, offset: view, pan, id, vertex }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    const d = dragging.current
    const p = where(e)
    if (points.length) setCursor(p)
    if (!d || !e.isPrimary) return
    const dx = e.clientX - d.start.x,
      dy = e.clientY - d.start.y
    if (d.pan) {
      setView({ ...view, x: d.offset.x + dx, y: d.offset.y + dy })
      return
    }
    if (tool !== 'Select' || Math.hypot(dx, dy) < 3) return
    if (!d.id) {
      setView({ ...view, x: d.offset.x + dx, y: d.offset.y + dy })
      return
    }
    if (readOnly) return
    if (d.ghost) {
      moveGhost(d.id!, where(e, false))
      return
    }
    const device = f.devices.find((v) => v.id === d.id)
    if (device && !device.locked)
      preview({ ...f, devices: f.devices.map((v) => (v === device ? { ...v, at: p } : v)) })
    const route = f.routes.find((v) => v.id === d.id)
    if (route && !route.locked && d.vertex !== undefined && d.vertex >= 0)
      preview({
        ...f,
        routes: f.routes.map((v) =>
          v === route ? { ...v, points: v.points.map((a, i) => (i === d.vertex ? p : a)) } : v,
        ),
      })
  }
  function up(e: PointerEvent) {
    const d = dragging.current
    if (!d || !e.isPrimary) return
    if (readOnly) {
      dragging.current = undefined
      return
    }
    if (d.ghost) {
      // Proposal ghosts never enter the saved-device or floor mutation path.
    } else if (temp) change(temp)
    else if (tool !== 'Select' && !d.pan) place(where(e))
    dragging.current = undefined
    preview(undefined)
    setCursor(undefined)
  }
  function zoom(mult: number, x = 0, y = 0) {
    setView((v) => {
      const z = Math.min(8, Math.max(0.35, v.zoom * mult))
      return { zoom: z, x: x + ((v.x - x) * z) / v.zoom, y: y + ((v.y - y) * z) / v.zoom }
    })
  }
  const drawing = points.length > 0
  const path: Route = {
    id: 'draft',
    kind: (shapes.some((k) => k === tool) || tool === 'NAC' ? tool : 'SLC') as Route['kind'],
    label: '',
    locked: false,
    points: cursor ? [...points, cursor] : points,
  }
  const device = (d: Device) => (
    <g
      data-testid="device"
      data-id={d.id}
      key={d.id}
      transform={`translate(${d.at.x} ${d.at.y})`}
      {...(wizardTargetSelection ? {
        role: 'checkbox',
        'aria-label': `Drawing target ${d.label}`,
        'aria-checked': wizardTargetIds.includes(d.id),
        tabIndex: 0,
        onKeyDown: (event: ReactKeyboardEvent<SVGGElement>) => {
          if (event.key !== ' ' && event.key !== 'Enter') return
          event.preventDefault()
          event.stopPropagation()
          onWizardTargetToggle(d.id)
        },
      } : {})}
    >
      <rect x={-16} y={-16} width={32} height={32} fill="transparent" />
      {wizardTargetSelection && wizardTargetIds.includes(d.id) && (
        <circle data-testid="wizard-target-selected" r="25" fill="#22797518" stroke="#227975" strokeWidth="3" strokeDasharray="5 3" />
      )}
      {d.affected && <circle r="20" fill="none" stroke="#d62432" strokeWidth="3" strokeDasharray="4 3" />}
      {selected === d.id && (
        <rect
          x="-23"
          y="-23"
          width="46"
          height="46"
          rx="5"
          fill="#4185ff1a"
          stroke="#3778ee"
          strokeDasharray="4 2"
          strokeWidth="2"
        />
      )}
      <g transform={'rotate(' + d.angle + ')'}>
        <SymbolMark kind={d.kind} />
      </g>
      {advanced && (
        <text
          x="17"
          y="-12"
          fontSize="11"
          fontWeight="650"
          fill="#a81721"
          stroke="white"
          strokeWidth="3"
          paintOrder="stroke"
        >
          {d.label}
        </text>
      )}
      {d.locked && <circle cx="14" cy="13" r="4" fill="#152847" />}
    </g>
  )
  return (
    <div
      className={
        'area ' + (space || tool === 'Pan' ? 'panning' : tool === 'Select' ? 'selecting' : 'placing')
      }
      ref={area}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        dragging.current = undefined
        preview(undefined)
      }}
      onWheel={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        zoom(
          Math.exp(-e.deltaY * 0.0015),
          e.clientX - r.left - r.width / 2,
          e.clientY - r.top - r.height / 2,
        )
      }}
    >
      <svg
        ref={paper}
        className="sheet"
        data-testid="sheet"
        width={f.width * scale * view.zoom}
        height={f.height * scale * view.zoom}
        viewBox={`0 0 ${f.width} ${f.height}`}
        style={{ transform: `translate(${view.x}px,${view.y}px)` }}
      >
        <rect width="100%" height="100%" fill="white" />
        {layers.plan && (
          <>
            {background && <image width={f.width} height={f.height} href={background} />}
            <Architecture base={f.base} />
          </>
        )}
        {floor.details?.map(({ a, b, scale }, i) => (
          <g pointerEvents="none" key={i}>
            <rect
              x={Math.min(a.x, b.x)}
              y={Math.min(a.y, b.y)}
              width={Math.abs(a.x - b.x)}
              height={Math.abs(a.y - b.y)}
              fill="none"
              stroke={scale ? '#227975' : '#bd650e'}
              strokeWidth="1.6"
              strokeDasharray="7 4"
            />
            <text x={Math.min(a.x, b.x) + 4} y={Math.min(a.y, b.y) + 15} fontSize={12}>
              Detail {i + 1} · {scale ? 'User scale' : 'Unscaled'}
            </text>
          </g>
        ))}
        {floor.changes
          ?.filter((change) => change.status === 'pending' && change.box)
          .map((change) => {
            const box = change.box!
            return (
              <g data-testid="revision-cloud" pointerEvents="none" key={change.id}>
                <rect
                  x={Math.min(box.a.x, box.b.x)}
                  y={Math.min(box.a.y, box.b.y)}
                  width={Math.abs(box.a.x - box.b.x)}
                  height={Math.abs(box.a.y - box.b.y)}
                  stroke="#d62432"
                  strokeWidth="3"
                  strokeDasharray="8 4"
                  fill="#d6243210"
                />
                <text x={box.a.x + 4} y={Math.max(14, box.a.y - 5)} fontSize="12" fill="#b91c1c">
                  {change.label}
                </text>
              </g>
            )
          })}
        {floor.candidates
          ?.filter((candidate) => candidate.at && candidate.status !== 'dismissed')
          .map((candidate) => (
            <g
              data-testid="architectural-candidate"
              pointerEvents="none"
              key={candidate.id}
              transform={`translate(${candidate.at!.x} ${candidate.at!.y})`}
            >
              <circle r="5" fill={candidate.status === 'confirmed' ? '#227975' : '#bd650e'} />
              <text x="9" y="4" fontSize="11" fill={candidate.status === 'confirmed' ? '#227975' : '#8a4d08'}>
                {candidate.kind} · {candidate.status === 'confirmed' ? 'Reviewed' : 'Suggested'}
              </text>
            </g>
          ))}
        {floor.routes
          .filter((r) => layers[layerFor(r.kind)])
          .sort((a, b) => Number(layerFor(a.kind) !== 'rooms') - Number(layerFor(b.kind) !== 'rooms'))
          .map((r) => (
            <g data-kind={r.kind} data-testid="route" data-id={r.id} key={r.id}>
              <Line route={r} active={r.id === selected} />
            </g>
          ))}
        {surveyPathways.map((pathway) => (
          <g data-testid="survey-pathway" data-survey-id={pathway.id} key={pathway.id} pointerEvents="none">
            <polyline
              points={pathway.points.map((point) => `${point.x},${point.y}`).join(' ')}
              fill="none"
              stroke={pathway.status === 'demolished' ? '#b91c1c' : '#6b7280'}
              strokeWidth={3}
              strokeDasharray="8 5"
            />
            <text x={pathway.points[0].x + 6} y={pathway.points[0].y - 8} fontSize={11} fill="#4b5563">
              {pathway.label}
              {pathway.status === 'demolished' ? ' · Demolished' : ''}
            </text>
          </g>
        ))}
        {surveyDevices.map((mark) => (
          <g
            data-testid="survey-device"
            data-survey-id={mark.id}
            key={mark.id}
            transform={`translate(${mark.at.x} ${mark.at.y})`}
            opacity={mark.status === 'demolished' ? 0.45 : 0.85}
          >
            <title>{mark.title}</title>
            <g style={{ filter: 'grayscale(1)' }}>
              <SymbolMark kind={mark.kind} />
            </g>
            <circle
              r="21"
              fill="none"
              stroke={mark.status === 'existing' ? '#6b7280' : mark.status === 'relocated' ? '#b45309' : '#b91c1c'}
              strokeWidth="2"
              strokeDasharray={mark.confidence === 'verified' ? undefined : '4 3'}
            />
            {mark.status === 'demolished' && (
              <line x1={-16} y1={-16} x2={16} y2={16} stroke="#b91c1c" strokeWidth="3" />
            )}
            <text x="17" y="-12" fontSize="10" fontWeight="600" fill="#4b5563" stroke="white" strokeWidth="3" paintOrder="stroke">
              {mark.label}
            </text>
          </g>
        ))}
        {stagedSurveyPath.length > 0 && (
          <polyline
            data-testid="survey-path-staged"
            points={stagedSurveyPath.map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke="#6b7280"
            strokeWidth={3}
            strokeDasharray="4 4"
          />
        )}
        {(surveyDevices.length > 0 || surveyPathways.length > 0) && (
          <g data-testid="survey-legend" pointerEvents="none" transform={`translate(10 ${f.height - 92})`}>
            <rect width="196" height="82" fill="white" stroke="#9ca3af" strokeWidth="1" opacity="0.94" rx="4" />
            <text x="10" y="16" fontSize="10" fontWeight="700" fill="#374151">
              System status
            </text>
            <circle cx="17" cy="30" r="6" fill="none" stroke="#6b7280" strokeWidth="2" />
            <text x="30" y="34" fontSize="10" fill="#374151">Existing (surveyed)</text>
            <circle cx="17" cy="47" r="6" fill="#d62432" />
            <text x="30" y="51" fontSize="10" fill="#374151">New (this design)</text>
            <circle cx="17" cy="64" r="6" fill="none" stroke="#b45309" strokeWidth="2" />
            <text x="30" y="68" fontSize="10" fill="#374151">Relocated</text>
            <g transform="translate(17 78)">
              <circle r="6" fill="none" stroke="#b91c1c" strokeWidth="2" />
              <line x1={-5} y1={-5} x2={5} y2={5} stroke="#b91c1c" strokeWidth="2" />
            </g>
            <text x="30" y="82" fontSize="10" fill="#374151">Demolished</text>
          </g>
        )}
        {coverageLayers.map((layer) => {
          const meta = COVERAGE_META[layer.family]
          return (
            <g data-testid={meta.testid} pointerEvents="none" key={layer.family}>
              {layer.gaps.map((polygon, index) => (
                <polygon
                  data-testid="coverage-gap"
                  key={`gap-${index}`}
                  points={polygon.map((point) => `${point.x},${point.y}`).join(' ')}
                  fill="#b45309"
                  opacity="0.12"
                />
              ))}
              {layer.rects.map((rect) => (
                <rect
                  data-testid="coverage-rectangle"
                  data-device-id={rect.deviceId}
                  data-coverage-sq-ft={rect.coverageSqFt}
                  data-coverage-unit={rect.coverageUnit}
                  key={rect.deviceId}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  fill={meta.fill}
                  opacity="0.16"
                  stroke={meta.fill}
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
              ))}
              {layer.unknown.map((item) => (
                <g data-testid="coverage-unknown" key={item.deviceId}
                  transform={`translate(${item.at.x} ${item.at.y})`}>
                  <circle r="26" fill="none" stroke="#6b7280" strokeWidth="2" strokeDasharray="4 3" />
                  <text y="-32" fontSize="11" fontWeight="700" fill="#4b5563" textAnchor="middle">?</text>
                </g>
              ))}
            </g>
          )
        })}
        {coverageLayers.length > 0 && (
          <g data-testid="coverage-legend" pointerEvents="none" transform={`translate(${f.width - 206} 10)`}>
            <rect width="196" height={22 + coverageLayers.length * 17 + (coverageLayers.some((layer) => layer.unknown.length) ? 17 : 0)}
              fill="white" stroke="#9ca3af" strokeWidth="1" opacity="0.94" rx="4" />
            <text x="10" y="16" fontSize="10" fontWeight="700" fill="#374151">Coverage (unverified)</text>
            {coverageLayers.map((layer, index) => (
              <g key={layer.family} transform={`translate(0 ${22 + index * 17})`}>
                <rect x="10" y="2" width="12" height="12" fill={COVERAGE_META[layer.family].fill} opacity="0.3"
                  stroke={COVERAGE_META[layer.family].fill} strokeWidth="1" strokeDasharray="3 2" />
                <text x="30" y="12" fontSize="10" fill="#374151">{COVERAGE_META[layer.family].label}</text>
              </g>
            ))}
            {coverageLayers.some((layer) => layer.unknown.length) && (
              <g transform={`translate(0 ${22 + coverageLayers.length * 17})`}>
                <circle cx="16" cy="8" r="6" fill="none" stroke="#6b7280" strokeWidth="1.5" strokeDasharray="3 2" />
                <text x="30" y="12" fontSize="10" fill="#374151">Unknown coverage</text>
              </g>
            )}
          </g>
        )}
        {layers.devices && floor.devices.map(device)}
        {ghosts.map((ghost) => (
          <g
            className="placementGhost"
            data-testid="placement-ghost"
            data-ghost-id={ghost.proposalPointId}
            data-kind={ghost.kind ?? 'S'}
            data-plan-x={ghost.plan.x}
            data-plan-y={ghost.plan.y}
            key={ghost.proposalPointId}
            transform={`translate(${ghost.plan.x} ${ghost.plan.y})`}
            opacity="0.62"
          >
            {ghost.coverage && <rect
              data-testid="wizard-placement-coverage"
              data-coverage-sq-ft={ghost.coverage.sqFt}
              data-coverage-unit={ghost.coverage.unit}
              x={-ghost.coverage.width / 2}
              y={-ghost.coverage.height / 2}
              width={ghost.coverage.width}
              height={ghost.coverage.height}
              fill="#7c3aed"
              opacity="0.16"
              stroke="#7c3aed"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              pointerEvents="none"
            />}
            <circle
              r="23"
              fill="#2a78df18"
              stroke={selectedGhost === ghost.proposalPointId ? '#173f78' : '#2a78df'}
              strokeWidth={selectedGhost === ghost.proposalPointId ? 3 : 2}
              strokeDasharray="5 4"
            />
            <SymbolMark kind={ghost.kind ?? 'S'} />
          </g>
        ))}
        {drawing && tool !== 'Survey pathway' && <Line route={path} active />}
        {drawing && tool === 'Survey pathway' && (
          <polyline
            data-testid="survey-path-drawing"
            points={(cursor ? [...points, cursor] : points).map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke="#6b7280"
            strokeWidth={3}
            strokeDasharray="4 4"
          />
        )}
      </svg>
      <footer className="printFooter">UNVERIFIED DRAFT · {f.name} · NOT FOR CONSTRUCTION</footer>
      <div className="zoom">
        <button title="Zoom out" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button className="percent" title="Reset zoom" onClick={() => setView(base)}>
          {Math.round(view.zoom * 100)}%
        </button>
        <button title="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <i />
        <button title="Fit drawing" onClick={() => setView(base)}>
          <Maximize2 />
        </button>
      </div>
    </div>
  )
}
