import { shapes, areaFeet, validShape, layerFor, isCircuit, isArea, pathOf, dimensionedRoom } from '../shared/geometry.ts'
import { History } from './History.tsx'
import { History as ClockHistory } from 'lucide-react'
import { Calculations } from './Calculations.tsx'
import { Survey } from './Survey.tsx'
import { currentSurvey, type SurveyDeviceEnvelope, type SurveyPathwayEnvelope } from '../shared/survey.ts'
import { ProjectImpact } from './ProjectImpact.tsx'
import { calculate } from '../shared/electrical.ts'
import { canonicalize } from '../shared/canonical.ts'
import type { Engineering } from '../shared/engineering.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { reproducePlacementDecision, placementStaleness, type PlacementReplayMode } from '../shared/placementDecisions.ts'
import { coverageFact, coverageGeometry, resolveV2Coverage } from '../shared/placement.ts'
import { activeScale } from '../shared/scales.ts'
import { calculationStaleness, currentRunBasis } from './engineeringActions.ts'
import { clearChangedRoomConfirmations, loadStrobeCatalogModels } from './placementActions.ts'
import { ruleOutcomeCountsSchema, type RuleOutcome } from '../shared/rules.ts'
import { PickScale, EnterDistance, type Reference } from './Calibration.tsx'
import { Identification } from './Identification.tsx'
import { ComparePlans } from './ComparePlans.tsx'
import { reviewRevision, type PlanComparison } from '../shared/revisions.ts'
import { importPlan, usePlan } from './importPlan.ts'
import { useRef, useState, useEffect, type ReactNode } from 'react'
import {
  Calculator,
  ClipboardList,
  FileUp,
  GitCompare,
  MousePointer2,
  Hand,
  Undo2,
  Redo2,
  Ruler,
  Download,
  TriangleAlert,
  Layers as LayerIcon,
  Plus,
  PanelLeft,
  Check,
  CloudCheck,
  X,
  Trash2,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCw,
  Waypoints,
  BoxSelect,
  ChevronRight,
  FileDown,
  FileJson,
  ScanLine,
  SquareStack,
  Info,
  Map as MapIcon,
  Printer,
  Cable,
} from 'lucide-react'
import {
  type Floor,
  type Snapshot,
  type Point,
  type Device,
  type Route,
  type Source,
  findings,
  lengthFeet,
  symbols,
  newFloor,
  uid,
  distance,
} from '../shared/design.ts'
import { useProject } from './useProject.ts'
import { SymbolMark } from './Plan.tsx'
import { Sheet, type CoverageLayer, type Layers, type Tool } from './Sheet.tsx'
import { Modal, download } from './ui.tsx'
import { PlacementRationale } from './Placement.tsx'
import { EquipmentWizard } from './EquipmentWizard.tsx'
import { CommittedGeneration } from './CommittedGeneration.tsx'
import { PlanGenerationWizard } from './PlanGenerationWizard.tsx'
import { commitPlanGeneration } from './planGenerationActions.ts'

type Props = {
  snapshot: Snapshot
  advanced: boolean
  coverage: boolean
  actor: string
  role: 'Admin' | 'Manager' | 'User'
  dirty: (value: boolean) => void
  setWizardActive: (value: boolean) => void
  door: string
  setDoor: (value: string) => void
  initialPlanGeneration?: boolean
}
const initialLayers = {
  plan: true,
  devices: true,
  routes: true,
  rooms: true,
  walls: true,
  restrictions: true,
}
const isRoute = (item: Device | Route): item is Route => 'points' in item
export function Editor({ snapshot, advanced, coverage, actor, role, dirty, setWizardActive, door, setDoor, initialPlanGeneration = false }: Props) {
  const store = useProject(snapshot, dirty, actor)
  const { project: p, edit, rev, readOnly, access } = store
  const [floorId, go] = useState(p.floors[0].id)
  const f = p.floors.find((item) => item.id === floorId) || p.floors[0]
  const [tool, setTool] = useState<Tool>('Select')
  const [stagedSurveyPoint, setStagedSurveyPoint] = useState<Point | null>(null)
  const [stagedSurveyPath, setStagedSurveyPath] = useState<Point[]>([])
  const [selected, pick] = useState('')
  const [points, mark] = useState<Point[]>([])
  const [modal, show] = useState(initialPlanGeneration ? 'plan-generation' : '')
  const planGenerationOpen = modal === 'plan-generation'
  useEffect(() => {
    setWizardActive(store.wizardPhase !== 'idle' || planGenerationOpen)
  }, [setWizardActive, store.wizardPhase, planGenerationOpen])
  const [wizardInitial, setWizardInitial] = useState<'existing' | 'generated'>('existing')
  const [drawer, toggle] = useState(innerWidth > 780)
  useEffect(() => {
    const q = matchMedia('(max-width:780px)')
    const reset = () => toggle(!q.matches)
    q.addEventListener('change', reset)
    return () => q.removeEventListener('change', reset)
  }, [])
  const [layers, setLayers] = useState<Layers>(initialLayers)
  const [value, input] = useState('')
  const [zone, focusZone] = useState(-1)
  const [reference, setRef] = useState<Reference>('dimension')
  const prompted = useRef(new Set<string>())
  function pickScale(i = -1) {
    choose()
    focusZone(i)
    show('pickScale')
  }
  function applyScale(scale: Floor['scale']) {
    if (zone < 0) change({ ...f, scale })
    else change({ ...f, details: f.details?.map((d, i) => (i === zone ? { ...d, scale } : d)) })
    choose()
  }
  useEffect(() => {
    if (
      !readOnly &&
      f.source &&
      !f.scale &&
      p.sources.find((s) => s.id === f.source)?.type === 'pdf' &&
      !prompted.current.has(f.id)
    ) {
      prompted.current.add(f.id)
      pickScale()
    }
  }, [f.id, readOnly])
  useEffect(() => {
    if (readOnly && access !== 'checking') {
      setTool('Select')
      mark([])
      pick('')
      show((open) => (['scale', 'pickScale', 'floor', 'rename'].includes(open) ? '' : open))
    }
  }, [readOnly, access])
  const item: Device | Route | undefined = [...f.devices, ...f.routes].find((i) => i.id === selected)
  const electrical = calculate(p)
  const engineering = p.engineering as Engineering | undefined
  const runs = engineering?.calculationRuns ?? []
  const latestRun = runs.at(-1)?.content
  const [runStates, setRunStates] = useState<Record<string, string>>({})
  const [replayComplete, setReplayComplete] = useState(false)
  useEffect(() => {
    let active = true
    setReplayComplete(false)
    void (async () => {
      const states: Record<string, string> = {}
      for (const run of runs) {
        try {
          const replayed = await reproduceCalculationRun(run)
          states[run.content.runId] = canonicalize(replayed.outputs) !== canonicalize(run.content.outputs) ||
            canonicalize(replayed.findings) !== canonicalize(run.content.findings)
            ? 'integrity-finding'
            : await calculationStaleness(run, await currentRunBasis(p, run))
        } catch {
          states[run.content.runId] = 'integrity-finding'
        }
      }
      if (active) {
        setRunStates(states)
        setReplayComplete(true)
      }
    })()
    return () => { active = false }
  }, [p])
  const replayFailed = Object.values(runStates).includes('integrity-finding')
  const placementDecisions = engineering?.placementDecisions ?? []
  const [placementReplayStates, setPlacementReplayStates] = useState<Record<string, { status: 'reproduced' | 'integrity-finding'; mode: PlacementReplayMode | null }>>({})
  useEffect(() => {
    let active = true
    void (async () => {
      const states: Record<string, { status: 'reproduced' | 'integrity-finding'; mode: PlacementReplayMode | null }> = {}
      for (const decision of placementDecisions) {
        try {
          const replay = await reproducePlacementDecision(decision)
          states[decision.content.decisionId] = {
            status: replay.outputs ? 'reproduced' : 'integrity-finding', mode: replay.mode,
          }
        } catch {
          states[decision.content.decisionId] = { status: 'integrity-finding', mode: null }
        }
      }
      if (active) setPlacementReplayStates(states)
    })()
    return () => { active = false }
  }, [p])
  const [coverageLayers, setCoverageLayers] = useState<CoverageLayer[]>([])
  useEffect(() => {
    let active = true
    if (!coverage) {
      setCoverageLayers([])
      return () => { active = false }
    }
    void (async () => {
      const floorDecisions = placementDecisions.filter((decision) =>
        decision.content.floorId === f.id && (decision.content.family ?? 'S') !== 'F')
      const strobeNeeded = floorDecisions.some((decision) =>
        decision.content.algorithmVersion === 1 && ['V', 'HS'].includes(decision.content.family ?? 'S'))
      const models = strobeNeeded ? await loadStrobeCatalogModels().catch(() => []) : []
      const layers: CoverageLayer[] = []
      for (const envelope of floorDecisions) {
        const decision = envelope.content
        const family = (decision.family ?? 'S') as CoverageLayer['family']
        const polygon = decision.geometry.polygon.map((point) => ({ x: Number(point.x), y: Number(point.y) }))
        const scale = activeScale(f, [...polygon, polygon[0]])
        const pxPerFoot = scale ? distance(scale.a, scale.b) / scale.feet : 0
        let layer = layers.find((candidate) => candidate.family === family)
        if (!layer) {
          layer = { family, gaps: [], rects: [], unknown: [] }
          layers.push(layer)
        }
        const decisionStale = decision.algorithmVersion === 2 && placementStaleness(p, decision).length > 0
        let placed = 0
        for (const linked of decision.devices) {
          const device = f.devices.find((candidate) => candidate.id === linked.deviceId)
          if (!device) continue
          placed += 1
          const pin = decision.catalogModel
          const replay = placementReplayStates[decision.decisionId]
          if (decision.algorithmVersion === 2 && (replay?.mode !== 'sealed-resolved-configuration' || decisionStale)) {
            layer.unknown.push({ deviceId: device.id, at: device.at })
            continue
          }
          const model = decision.algorithmVersion === 2
            ? { facts: decision.resolvedConfiguration.content.facts }
            : pin
              ? models.find((entry) =>
                  entry.package.id === pin.package.packageId &&
                  entry.package.revision === pin.package.revision &&
                  entry.package.digest === pin.package.digest &&
                  entry.model.id === pin.modelId &&
                  entry.model.revision === pin.modelRevision)?.model ?? null
              : null
          const geometry = coverageGeometry(device, decision, model)
          if (geometry.kind === 'rect' && pxPerFoot > 0) {
            const width = Number(geometry.widthFt) * pxPerFoot
            const height = Number(geometry.heightFt) * pxPerFoot
            if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
              const rating = family === 'V' || family === 'HS'
                ? decision.algorithmVersion === 2
                  ? resolveV2Coverage({
                      configuration: decision.resolvedConfiguration.content.configuration,
                      facts: decision.resolvedConfiguration.content.facts,
                      geometry: decision.geometry,
                    })
                  : model ? coverageFact(model) : null
                : null
              layer.rects.push({
                deviceId: device.id,
                x: device.at.x - width / 2,
                y: device.at.y - height / 2,
                width,
                height,
                ...(rating ? { coverageSqFt: rating.value, coverageUnit: rating.unit } : {}),
              })
              continue
            }
          }
          layer.unknown.push({ deviceId: device.id, at: device.at })
        }
        if (placed) layer.gaps.push(polygon)
      }
      if (active) {
        setCoverageLayers(layers.filter((layer) => layer.rects.length + layer.unknown.length > 0))
      }
    })()
    return () => { active = false }
  }, [coverage, p, f.id, placementReplayStates])
  const outcomeCounts = ruleOutcomeCountsSchema.parse({
    Pass: 0, Fail: 0, 'Not Applicable': 0, 'Insufficient Information': 0,
    'Requires Professional Review': 0,
    ...Object.fromEntries(Object.keys(ruleOutcomeCountsSchema.shape).map((outcome) => [
      outcome, latestRun?.findings.filter((finding) => finding.outcome === outcome).length ?? 0,
    ])),
  })
  const issues = [
    ...findings(p),
    {
      code: 'calculations',
      title: 'Electrical estimates',
      status: electrical.state,
      detail:
        electrical.issues.length +
        ' worksheet issues · ' +
        electrical.issues.filter((i) => i.exceeded).length +
        ' limits exceeded. Open Calculations for details.',
    },
    ...runs.filter((run) => runStates[run.content.runId] === 'stale').map((run) => ({
      code: 'stale-run',
      title: 'Stale after input edit',
      status: 'Requires Professional Review',
      detail: `Calculation run ${run.content.runId} depends on inputs or evidence that have changed.`,
    })),
    ...runs.filter((run) => runStates[run.content.runId] === 'integrity-finding').map((run) => ({
      code: 'integrity-run',
      title: 'Calculation integrity finding',
      status: 'Requires Professional Review',
      detail: `Calculation run ${run.content.runId} failed digest verification.`,
    })),
    ...placementDecisions.filter((decision) => placementReplayStates[decision.content.decisionId]?.status === 'integrity-finding').map((decision) => ({
      code: 'integrity-placement',
      title: 'Placement integrity finding',
      status: 'Requires Professional Review',
      detail: `Placement decision ${decision.content.decisionId} could not be reproduced from sealed evidence.`,
    })),
    ...placementDecisions.flatMap((decision) =>
      placementStaleness(p, decision.content).map((finding) => ({
        code: 'placement-finding',
        title: 'Placement finding',
        status: 'Requires Professional Review',
        detail: `${finding.code}: ${finding.message}`,
      }))),
    ...(latestRun?.findings ?? []).map((finding) => ({
      code: 'rule-finding',
      title: finding.ruleId,
      status: finding.outcome as string,
      detail: [finding.explanation, ...finding.missing, ...finding.conflicts, ...finding.reviewReferences].join(' '),
    })),
  ]
  const unresolved = issues.filter((issue) => !['Pass', 'Not Applicable'].includes(issue.status)).length
  const source = p.sources.find((s) => s.id === f.source)
  const plan = usePlan(source, f.page)
  const file = useRef<HTMLInputElement>(null)
  const [importing, wait] = useState(false)
  const [failure, fail] = useState(false)
  const [pendingImport, setPendingImport] = useState<{ source: Source; floors: Floor[] }>()
  const [compareIds, setCompareIds] = useState({ base: '', revised: '' })
  function commitImport(
    incoming: { source: Source; floors: Floor[] },
    marked?: Floor,
    comparison?: PlanComparison,
  ) {
    const empty =
      !f.source &&
      f.base === 'blank' &&
      !f.devices.length &&
      !f.routes.length &&
      !f.scale &&
      !f.details?.length &&
      !f.candidates?.length &&
      !f.changes?.length
    let retained = empty ? p.floors.filter((floor) => floor.id !== f.id) : p.floors
    if (marked) retained = retained.map((floor) => (floor.id === marked.id ? marked : floor))
    const next = {
      ...p,
      sources: [...p.sources, incoming.source],
      floors: [...retained, ...incoming.floors],
      ...(comparison ? { comparisons: [...(p.comparisons || []), comparison] } : {}),
    }
    if (new Blob([JSON.stringify(next)]).size > 23 * 1024 * 1024 || !edit(next)) {
      fail(true)
      return false
    }
    setPendingImport(undefined)
    switchFloor(marked?.id || incoming.floors[0].id)
    return true
  }
  function openCompare() {
    const base = f.source ? f : p.floors.find((floor) => floor.source)
    const revised = p.floors.find((floor) => floor.source && floor.id !== base?.id)
    if (!base || !revised) return
    choose()
    setCompareIds({ base: base.id, revised: revised.id })
    show('compare')
  }
  function reviewChange(floorId: string, changeId: string, status: 'accepted' | 'dismissed') {
    const floor = p.floors.find((item) => item.id === floorId)
    if (!floor) return
    const reviewed = reviewRevision(floor, changeId, status)
    edit({ ...p, floors: p.floors.map((item) => (item.id === floorId ? reviewed : item)) })
  }
  async function addPlan(file: File) {
    choose()
    fail(false)
    wait(true)
    try {
      const imported = await importPlan(file)
      if (p.sources.length) {
        setPendingImport(imported)
        show('revisedUpload')
      } else if (!commitImport(imported)) throw Error('Import failed')
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  function cancelRevisedUpload() {
    setPendingImport(undefined)
    choose()
  }
  const onSmall = () => {
    if (innerWidth <= 780) toggle(false)
  }
  const drawingTool = [...shapes, 'SLC', 'NAC'].find((k) => k === tool) as Route['kind'] | undefined
  const painting = !!drawingTool
  function choose(t: Tool = 'Select') {
    setStagedSurveyPoint(null)
    setStagedSurveyPath([])
    setTool(t)
    mark([])
    pick('')
    show('')
    onSmall()
    if (t in symbols) setLayers({ ...layers, devices: true })
    if (t === 'SLC' || t === 'NAC' || shapes.some((k) => k === t))
      setLayers({ ...layers, [layerFor(t)]: true })
  }
  function switchFloor(id: string) {
    go(id)
    choose()
    setLayers(initialLayers)
  }
  function change(floor: Floor) {
    if (
      floor.routes.some(
        (r) =>
          !isCircuit(r) &&
          r.points !== f.routes.find((old) => old.id === r.id)?.points &&
          !validShape(r.kind, r.points),
      )
    ) {
      alert('Check for crossed edges, overlapping corners or a zero length. The original was kept.')
      return false
    }
    const changedFloor = clearChangedRoomConfirmations(f, floor)
    return edit({ ...p, floors: p.floors.map((v) => (v.id === floor.id ? changedFloor : v)) })
  }
  function patch(next: Device | Route) {
    if (isRoute(next)) change({ ...f, routes: f.routes.map((i) => (i.id === next.id ? next : i)) })
    else change({ ...f, devices: f.devices.map((i) => (i.id === next.id ? next : i)) })
  }
  function remove() {
    if (readOnly || !item || item.locked) return
    change({
      ...f,
      routes: f.routes.filter((i) => i !== item),
      devices: f.devices.filter((i) => i !== item),
    })
    pick('')
  }
  function place(at: Point) {
    if (readOnly) return
    if (tool === 'Survey') {
      setStagedSurveyPoint(at)
      return
    }
    if (tool === 'Survey pathway') {
      if (points.length && distance(at, points.at(-1)!) < 1) return
      mark([...points, at])
      return
    }
    if (tool in symbols) {
      const kind = tool as Device['kind']
      let n = 1
      while (f.devices.some((d) => d.label === kind + '-' + String(n).padStart(2, '0'))) n++
      const device = {
        id: uid(),
        kind,
        at,
        angle: 0,
        label: kind + '-' + String(n).padStart(2, '0'),
        locked: false,
      }
      change({ ...f, devices: [...f.devices, device] })
    } else if (tool === 'Scale' || tool === 'Detail' || painting) {
      if (tool === 'Door' && points.length === 2) return
      if (points.length && distance(at, points.at(-1)!) < 1) return
      mark([...points, at])
      if (tool === 'Detail' && points.length) {
        const a = points[0],
          b = at
        if (Math.abs(a.x - b.x) <= 1 || Math.abs(a.y - b.y) <= 1) {
          mark([a])
          return
        }
        const details = [...(f.details || []), { a, b, scale: null }]
        if (details.length > 30) {
          choose()
          return
        }
        change({ ...f, details })
        pickScale(details.length - 1)
      }
      if (tool === 'Scale' && points.length) {
        input('')
        show('scale')
      }
    }
  }
  const canFinish = validShape(tool, points) || (tool === 'Survey pathway' && points.length >= 2)
  function finish() {
    if (tool === 'Survey pathway') {
      if (points.length >= 2 && !readOnly) {
        setStagedSurveyPath(points)
        mark([])
      }
      return
    }
    if (!drawingTool || !canFinish || readOnly) return
    const route = {
      id: uid(),
      points,
      kind: drawingTool,
      label: tool + '-' + (f.routes.length + 1),
      locked: false,
    }
    if (!change({ ...f, routes: [...f.routes, route] })) return
    choose()
    pick(route.id)
  }
  const surveying = tool === 'Survey' || tool === 'Survey pathway'
  const floorCalibrated = !!f.scale && f.scale.confirmed !== false
  const surveyView = (() => {
    try {
      return p.survey ? currentSurvey(p.survey) : { devices: [] as SurveyDeviceEnvelope[], pathways: [] as SurveyPathwayEnvelope[] }
    } catch {
      return { devices: [] as SurveyDeviceEnvelope[], pathways: [] as SurveyPathwayEnvelope[] }
    }
  })()
  const surveyDeviceMarks = surveyView.devices
    .filter((item) => item.content.floorId === f.id)
    .map((item, index) => ({
      id: item.content.recordId,
      at: { x: Number(item.content.at.x), y: Number(item.content.at.y) },
      kind: item.content.kind,
      status: item.content.status,
      confidence: item.content.confidence,
      label: `${item.content.kind}-E${index + 1}`,
      title: `${item.content.model ?? 'Model unknown'} · ${
        item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'}`,
    }))
  const surveyPathwayMarks = surveyView.pathways
    .filter((item) => item.content.floorId === f.id)
    .map((item) => ({
      id: item.content.recordId,
      points: item.content.points.map((point) => ({ x: Number(point.x), y: Number(point.y) })),
      label: item.content.label,
      status: item.content.status,
      confidence: item.content.confidence,
    }))
  function undo() {
    if (points.length) mark(points.slice(0, -1))
    else {
      choose()
      store.undo()
    }
  }
  function redo() {
    choose()
    store.redo()
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        document.querySelector('dialog[open]') ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (modal === 'plan-generation') {
        if (e.key === 'Escape' && store.canDismissWizard) show('')
        return
      }
      if (e.key === 'Escape') {
        if (modal === 'equipment-wizard') {
          if (store.canDismissWizard) show('')
        } else choose()
      }
      if (modal === 'placement' || modal === 'equipment-wizard') return
      if (readOnly) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
      if (e.key === 'Delete') remove()
      if (e.key === 'Enter') finish()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function clickTool(t: Tool, name: string, icon: ReactNode, label = false) {
    return (
      <button
        disabled={readOnly && t !== 'Select' && t !== 'Pan'}
        aria-label={name}
        key={t}
        className={tool === t ? 'active' : ''}
        title={name}
        onClick={() => choose(tool === t ? 'Select' : t)}
      >
        {icon}
        {label && <span>{name}</span>}
      </button>
    )
  }
  const length = item && isRoute(item) ? lengthFeet(f, pathOf(item)) : null
  const area = item && isRoute(item) ? areaFeet(f, item) : null
  const itemPlacement = item && !isRoute(item)
    ? placementDecisions.find((decision) => decision.content.devices.some((device) => device.deviceId === item.id))
    : undefined
  function exportSvg() {
    const svg = document.querySelector<SVGSVGElement>('.sheet')!.cloneNode(true) as SVGSVGElement
    svg.removeAttribute('style')
    svg.setAttribute('width', String(f.width))
    svg.setAttribute('height', String(f.height + 40))
    svg.setAttribute('viewBox', `0 0 ${f.width} ${f.height + 40}`)
    const footer = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    footer.setAttribute('x', '12')
    footer.setAttribute('y', String(f.height + 26))
    footer.setAttribute('font-size', String(Math.min(14, f.width / 65)))
    footer.textContent =
      'UNVERIFIED DRAFT  •  ' +
      (source?.type === 'dxf' ? 'DXF LINE PREVIEW  •  ' : '') +
      (store.saving ? 'Unsaved' : 'Revision ' + rev) +
      '  •  ' +
      f.name +
      '  •  ' +
      p.name
    svg.appendChild(footer)
    download(f.name + '.svg', new XMLSerializer().serializeToString(svg), 'image/svg+xml')
    show('')
  }
  const instruction =
    tool === 'Detail'
      ? 'Select opposite corners of the detail'
      : tool === 'Scale' && reference === 'door'
        ? points.length
          ? 'Select the other side of the opening'
          : 'Select one side of the exterior door'
        : tool === 'Scale'
          ? points.length
            ? 'Select the other end of the known distance'
            : 'Select the start of a known distance'
          : painting
            ? isArea(tool)
              ? points.length >= 3 && !canFinish
                ? 'Check crossed edges or repeated corners'
                : 'Mark corners, then finish to close'
              : tool === 'Door'
                ? 'Mark both door jambs'
                : 'Mark endpoints and bends'
            : tool === 'Survey'
              ? 'Tap the plan to capture an existing device'
              : tool === 'Survey pathway'
                ? 'Mark pathway points, then finish'
                : tool === 'Pan'
                  ? 'Drag to pan'
                  : 'Click to place a ' + (symbols[tool as Device['kind']] || '').toLowerCase()
  return (
    <main className="studio">
      <nav className="toolbar">
        <button aria-label="Toggle tools" title="Toggle tools" onClick={() => toggle(!drawer)}>
          <PanelLeft />
        </button>
        <i />
        {clickTool('Select', 'Select', <MousePointer2 />)}
        {clickTool('Pan', 'Pan', <Hand />)}
        <i />
        <button
          title="Undo"
          aria-label="Undo"
          disabled={readOnly || (!store.canUndo && !points.length)}
          onClick={undo}
        >
          <Undo2 />
        </button>
        <button title="Redo" aria-label="Redo" disabled={!store.canRedo} onClick={redo}>
          <Redo2 />
        </button>
        <i />
        <button
          disabled={readOnly}
          aria-label="Calibrate"
          title="Calibrate"
          className={tool === 'Scale' ? 'active' : ''}
          onClick={() => pickScale()}
        >
          <Ruler />
          <span>Calibrate</span>
        </button>
        <button
          title="Generate from plan"
          aria-label="Generate from plan"
          disabled={readOnly || planGenerationOpen}
          onClick={() => {
            choose()
            show('plan-generation')
          }}
        >
          <FileUp />
          <span>Generate from plan</span>
        </button>
        <button
          title="Identify architecture"
          aria-label="Identify"
          disabled={!f.source}
          onClick={() => {
            choose()
            show('identify')
          }}
        >
          <ScanLine />
          <span>Identify</span>
        </button>
        <button
          title="Compare drawings"
          aria-label="Compare drawings"
          disabled={readOnly || p.floors.filter((floor) => floor.source).length < 2}
          onClick={openCompare}
        >
          <GitCompare />
          <span>Compare</span>
        </button>
        <button title="Layers" aria-label="Layers" onClick={() => show('layers')}>
          <LayerIcon />
          <span>Layers</span>
        </button>
        <button
          title="Calculations"
          aria-label="Calculations"
          onClick={() => {
            choose()
            show('calculations')
          }}
        >
          <Calculator />
          <span>Calculations</span>
        </button>
        <button
          title="Place devices"
          aria-label="Place devices"
          disabled={store.wizardPhase !== 'idle'}
          onClick={() => {
            setWizardInitial('generated')
            setTool('Select')
            mark([])
            show('equipment-wizard')
          }}
        >
          <Plus />
          <span>Place devices</span>
        </button>
        <button
          title="Project impact"
          aria-label="Project impact"
          disabled={readOnly || store.saving}
          onClick={() => {
            choose()
            show('projectImpact')
          }}
        >
          <GitCompare />
          <span>Project impact</span>
        </button>
        <div className="spacer" />
        {!readOnly && (
          <span className="saveBox">
            <small className="save">
              <CloudCheck />
              {store.error ? 'Unsaved' : store.saving ? 'Saving…' : 'Saved'}
            </small>
            {!store.error && !store.saving && <SavedAgo at={store.savedAt} />}
          </span>
        )}
        <i />
        <button
          title="Equipment"
          aria-label="Equipment"
          disabled={store.wizardPhase !== 'idle'}
          onClick={() => {
            setWizardInitial('existing')
            setTool('Select')
            mark([])
            show('equipment-wizard')
          }}
        >
          <Cable />
          <span>Equipment</span>
        </button>
        <button
          title={floorCalibrated ? 'Survey existing system' : 'Import and calibrate a floor plan before surveying'}
          aria-label="Survey"
          disabled={readOnly || !floorCalibrated}
          className={tool === 'Survey' ? 'active' : ''}
          onClick={() => choose(tool === 'Survey' ? 'Select' : 'Survey')}
        >
          <ClipboardList />
          <span>Survey</span>
        </button>
        {surveying && (
          <button
            title="Survey pathway"
            aria-label="Survey pathway"
            disabled={readOnly}
            className={tool === 'Survey pathway' ? 'active' : ''}
            onClick={() => choose(tool === 'Survey pathway' ? 'Survey' : 'Survey pathway')}
          >
            <Waypoints />
            <span>Pathway</span>
          </button>
        )}
        <button
          className="review"
          aria-label="Review issues"
          title="Review issues"
          onClick={() => show('review')}
        >
          <TriangleAlert />
          <span>Review</span>
          <b>{issues.length}</b>
        </button>
        <button title="Revision history" aria-label="Revision history" onClick={() => show('history')}>
          <ClockHistory />
        </button>
        <button
          className="primary"
          title="Export"
          aria-label="Export"
          onClick={() => {
            choose()
            show('export')
          }}
        >
          <Download />
          <span>Export</span>
        </button>
      </nav>
      {store.inspection && <CommittedGeneration project={p} inspection={store.inspection} />}
      {store.wizardRecoveryState === 'unavailable' && <div role="alert" className="accessNotice">
        {store.error || 'Reload recovery unavailable. Preserve this window and export a backup.'}
      </div>}
      {store.recovery && store.wizardRecoveryState === 'ready' && <div className="accessNotice" role="status">
        <span><strong>Plan generation · </strong>{store.wizardPhase === 'pending' || store.recovering
          ? 'Waiting for confirmation…' : store.wizardPhase === 'outcome-unknown'
            ? 'Outcome unknown. Check the saved request before editing.' : 'Retained request: ' + store.recovery.status.state}
          {store.error && ' ' + store.error}
        </span>
        <button className="box" disabled={!!store.pending || store.recovering || store.wizardPhase === 'pending' || access !== 'editing'}
          onClick={async () => { if (await store.recoverGeneration()) show('') }}>
          {store.wizardPhase === 'idle' ? 'Retry identical generation' : 'Check generation status'}
        </button>
        {store.wizardPhase === 'idle' && <button className="box" disabled={store.recovering}
          onClick={async () => { if (await store.recoverGeneration(true)) show('') }}>Discard generation draft</button>}
      </div>}
      {!!engineering?.historicalWorksheetIds?.length && (
        <div className="accessNotice" role={replayFailed ? 'alert' : 'status'}>
          <Info />
          <span>
            <strong>Historical copy · sealed history is read-only. </strong>
            {!replayComplete
              ? 'Checking saved calculation evidence…'
              : replayFailed
                ? 'Calculation evidence has integrity findings and is available only for diagnosis and export; no passing result is inferred.'
                : 'Saved calculations reproduced from sealed evidence. Original manufacturer documents and prior approvals are not transferred; current professional review is required.'}
          </span>
        </div>
      )}
      {store.pending && access === 'editing' && (
        <div className="accessNotice" role="status">
          <span>
            Interrupted edit from {new Date(store.pending.updated).toLocaleString()}.{' '}
            {store.pending.revision !== rev &&
              'A newer revision exists. Download this edit as a separate copy.'}
          </span>
          {store.pending.revision === rev && !store.recovery && store.wizardPhase === 'idle' && (
            <button className="box" onClick={() => void store.resolveDraft(true)}>
              Recover edit
            </button>
          )}
          <button
            className="box"
            onClick={() => download('Interrupted.fads', JSON.stringify(store.pending!.project))}
          >
            Download edit
          </button>
          <button
            className="box"
            onClick={() => {
              if (confirm('Discard the interrupted edit? Saved revisions will remain.'))
                void store.resolveDraft(false)
            }}
          >
            Discard edit
          </button>
        </div>
      )}
      {readOnly && access !== 'editing' && (
        <div className="accessNotice" role="status">
          <LockKeyhole />
          <span>
            {access === 'checking' ? (
              'Checking editing access…'
            ) : (
              <>
                <strong>Read-only · Rev {rev}</strong>{' '}
                {access === 'viewer'
                  ? 'Your account has view access.'
                  : access === 'occupied'
                    ? 'Another window is editing this project.'
                    : access === 'stale'
                      ? 'A newer revision is available.'
                      : 'Editing access interrupted.'}
                {store.saving && ' Unsaved changes are in this window. Export a backup before leaving.'}
              </>
            )}
          </span>
          {access !== 'checking' &&
            access !== 'viewer' &&
            (store.saving && access === 'stale' ? (
              <button className="box" onClick={() => show('export')}>
                Export backup
              </button>
            ) : (
              <button className="box" onClick={store.retryEditing}>
                {store.saving ? 'Retry editing' : 'Reload & try editing'}
              </button>
            ))}
        </div>
      )}
      {failure && (
        <div className="error">
          Unable to import. Use PNG, JPEG, simple ASCII DXF or PDF up to 25 pages, 8 MiB per file and 23
          MiB per project.<button onClick={() => fail(false)}>Dismiss</button>
        </div>
      )}
      {importing && (
        <Modal title="Reading plan…" close={() => {}}>
          <p>Checking file format and page dimensions.</p>
        </Modal>
      )}
      {!readOnly && store.error && (
        <div role="alert" className="error">
          {store.error}
          <button onClick={store.retry}>Retry save</button>
        </div>
      )}
      <div className="work">
        {drawer && (
          <aside className="palette">
            <section>
              <header>
                <h4>Floors</h4>
                <button
                  aria-label="Rename floor"
                  disabled={readOnly}
                  title="Rename floor"
                  onClick={() => {
                    input(f.name)
                    show('rename')
                  }}
                >
                  Edit
                </button>
                <button
                  disabled={readOnly}
                  title="Add floor"
                  aria-label="Add floor"
                  onClick={() => {
                    input('Floor ' + (p.floors.length + 1))
                    show('floor')
                  }}
                >
                  <Plus />
                </button>
              </header>
              <div className="floors">
                {p.floors.map((v) => (
                  <button
                    key={v.id}
                    className={v === f ? 'current' : ''}
                    onClick={() => switchFloor(v.id)}
                  >
                    <SquareStack />
                    {v.name}
                    {v === f && <ChevronRight />}
                  </button>
                ))}
              </div>
              <input
                disabled={readOnly}
                type="file"
                ref={file}
                hidden
                accept=".png,.jpg,.jpeg,.pdf,.dxf"
                onChange={(e) => {
                  const chosen = e.target.files?.[0]
                  e.target.value = ''
                  if (chosen) void addPlan(chosen)
                }}
              />
              <button
                disabled={readOnly}
                aria-label="Import plan"
                title="PNG, JPEG, PDF or simple DXF · 8 MiB max · Adds floors to preserve existing work"
                onClick={() => file.current?.click()}
              >
                <FileUp />
                Import plan
              </button>
            </section>
            <section>
              <header>
                <h4>Devices</h4>
                <small>{f.devices.length}</small>
              </header>
              {(Object.keys(symbols) as Device['kind'][]).map((k) =>
                clickTool(
                  k,
                  symbols[k],
                  <svg viewBox="-21 -21 42 42" className="glyph">
                    <SymbolMark kind={k} />
                  </svg>,
                  true,
                ),
              )}
            </section>
            <section>
              <header>
                <h4>Drawing</h4>
              </header>
              <button
                disabled={readOnly}
                aria-label="Add room"
                title="Add room"
                onClick={() => show('addRoom')}
              >
                <BoxSelect />
                <span>Add room</span>
              </button>
              {clickTool('SLC', advanced ? 'SLC route' : 'Draw route', <Waypoints />, true)}
              {advanced && clickTool('NAC', 'NAC route', <Waypoints />, true)}
              {shapes
                .slice(0, 2)
                .map((k) => clickTool(k, 'Trace ' + k.toLowerCase(), <BoxSelect />, true))}
              <details open={shapes.slice(2).some((k) => k === tool) || undefined}>
                <summary>More tracing tools</summary>
                {shapes
                  .slice(2)
                  .map((k) => clickTool(k, 'Trace ' + k.toLowerCase(), <BoxSelect />, true))}
              </details>
            </section>
            <div className="spacer" />
            <section className="legend">
              <h4>Route legend</h4>
              <div>
                <em />
                SLC
                <em />
                NAC
              </div>
            </section>
          </aside>
        )}
        <div className="canvas">
          {source?.type === 'dxf' && <span className="dxf">DXF preview · Straight lines only</span>}
          {modal === 'plan-generation' ? (
            <PlanGenerationWizard
              base={p}
              baseRevision={rev}
              floorId={f.id}
              readOnly={readOnly}
              onSaveSetup={store.saveGenerationSetup}
              onGenerate={(draft, context) => commitPlanGeneration(draft, {
                ...context, actor, accept: store.acceptGeneration,
              })}
              onClose={() => {
                if (store.canDismissWizard) show('')
              }}
            />
          ) : plan.pending || plan.error ? (
            <div className="load">
              {plan.error
                ? 'Plan unavailable. Open another floor or restore a backup.'
                : 'Rendering plan…'}
            </div>
          ) : (
            modal === 'equipment-wizard' ? (
              <EquipmentWizard
                project={p}
                revision={rev}
                actor={actor}
                advanced={advanced}
                readOnly={store.access !== 'editing' || !!store.pending}
                phase={store.wizardPhase}
                initialScope={wizardInitial}
                saving={store.saving}
                canDismiss={store.canDismissWizard}
                accept={(next, intent, onAccepted) => intent.kind === 'placementEquipment'
                  ? store.acceptPlacementEquipment(next, intent, onAccepted)
                  : store.acceptEquipment(next, intent, onAccepted)}
                onAccepted={() => show('')}
                dismiss={store.completeWizardAcceptance}
                onClose={() => {
                  if (store.canDismissWizard) show('')
                }}
              >
                {(targetProps) => (
                  <Sheet
                    background={plan.url}
                    key={f.id}
                    readOnly={readOnly}
                    floor={f}
                    tool={tool}
                    selected={selected}
                    points={points}
                    layers={layers}
                    advanced={advanced}
                    pick={pick}
                    place={place}
                    change={change}
                    surveyDevices={surveyDeviceMarks}
                    surveyPathways={surveyPathwayMarks}
                    stagedSurveyPath={stagedSurveyPath}
                    coverageLayers={coverageLayers}
                    ghosts={targetProps.ghosts}
                    wizardTargetSelection={targetProps.targetSelection}
                    wizardTargetIds={targetProps.targetIds}
                    onWizardTargetToggle={targetProps.toggleTarget}
                  />
                )}
              </EquipmentWizard>
            ) : (
              <Sheet
                background={plan.url}
                key={f.id}
                readOnly={readOnly}
                floor={f}
                tool={tool}
                selected={selected}
                points={points}
                layers={layers}
                advanced={advanced}
                pick={pick}
                place={place}
                change={change}
                surveyDevices={surveyDeviceMarks}
                surveyPathways={surveyPathwayMarks}
                stagedSurveyPath={stagedSurveyPath}
                coverageLayers={coverageLayers}
              />
            )
          )}
          {surveying && (
            <Survey
              project={p}
              floor={f}
              rev={rev}
              actor={actor}
              readOnly={readOnly}
              advanced={advanced}
              staged={stagedSurveyPoint}
              stagedPath={stagedSurveyPath}
              clearStaged={() => {
                setStagedSurveyPoint(null)
                setStagedSurveyPath([])
              }}
              accept={store.acceptSurvey}
            />
          )}
          {tool !== 'Select' && (
            <div className="toast">
              {instruction}
              {(painting || tool === 'Survey pathway') && (
                <button className="primary" disabled={!canFinish} onClick={finish}>
                  Finish
                </button>
              )}
              <button aria-label="Cancel tool" onClick={() => choose()}>
                <X />
              </button>
            </div>
          )}
          {item && modal !== 'equipment-wizard' && (
            <section className="inspector" key={item.id}>
              <header>
                <h3>
                  {isRoute(item)
                    ? !isCircuit(item)
                      ? item.kind
                      : item.kind + ' route'
                    : symbols[item.kind]}
                </h3>
                <button aria-label="Close" onClick={() => pick('')}>
                  <X />
                </button>
              </header>
              {item.affected && <p className="notice">{item.affected}</p>}
              <label>
                Label
                <input
                  defaultValue={item.label}
                  disabled={readOnly || item.locked}
                  maxLength={50}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onBlur={(e) => {
                    const label = e.target.value.trim()
                    if (label && label !== item.label) patch({ ...item, label })
                    else e.target.value = item.label
                  }}
                />
              </label>
              {isRoute(item) ? (
                <>
                  <p>
                    {isArea(item.kind) ? 'Perimeter' : 'Plan length'}{' '}
                    <b>{length === null ? 'Scale needed' : length.toFixed(1) + ' ft'}</b>
                  </p>
                  {isArea(item.kind) && (
                    <>
                      <p>
                        Area <b>{area === null ? 'Check scale and shape' : area.toFixed(1) + ' ft²'}</b>
                      </p>
                      <label>
                        Ceiling height (ft)
                        <input
                          disabled={readOnly || item.locked}
                          type="number"
                          min="0.01"
                          max="100000"
                          step="any"
                          placeholder="Unknown"
                          defaultValue={item.ceilingFt ?? ''}
                          onBlur={(e) => {
                            const el = e.currentTarget
                            if (!el.validity.valid) {
                              el.value = String(item.ceilingFt ?? '')
                              return
                            }
                            const ceilingFt = el.value ? Number(el.value) : undefined
                            if (ceilingFt !== item.ceilingFt) patch({ ...item, ceilingFt })
                          }}
                        />
                      </label>
                    </>
                  )}
                  {!isCircuit(item) && (
                    <label>
                      Source or assumption
                      <input
                        disabled={readOnly || item.locked}
                        maxLength={240}
                        placeholder="Manual trace"
                        defaultValue={item.note}
                        onBlur={(e) => {
                          if (e.target.value !== (item.note ?? ''))
                            patch({ ...item, note: e.target.value })
                        }}
                      />
                    </label>
                  )}
                  {!readOnly && <small>Drag a vertex to adjust. Plan geometry only.</small>}
                </>
              ) : (
                <>
                  <p>{itemPlacement ? 'Sealed placement rationale · Unverified draft' : 'Manual symbol · Unverified'}</p>
                  {itemPlacement && <button className="box wide" onClick={() => show('placementRationale')}>Why is this here?</button>}
                </>
              )}
              <div className="row">
                <button
                  disabled={readOnly}
                  className="box"
                  onClick={() => patch({ ...item, locked: !item.locked })}
                >
                  {item.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
                  {item.locked ? 'Unlock' : 'Lock'}
                </button>
                {!isRoute(item) && (
                  <button
                    title="Rotate 90°"
                    disabled={readOnly || item.locked}
                    onClick={() => patch({ ...item, angle: (item.angle + 90) % 360 })}
                  >
                    <RotateCw />
                  </button>
                )}
                <button
                  aria-label="Delete"
                  title="Delete"
                  disabled={readOnly || item.locked}
                  onClick={remove}
                >
                  <Trash2 />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
      <footer className="status">
        <span>
          <MapIcon />
          {f.name}
        </span>
        <span>{f.devices.length} devices</span>
        <span>{f.routes.filter(isCircuit).length} routes</span>
        <span>
          <ScanLine />
          {f.scale && f.scale.confirmed !== false ? 'User scale' : 'Scale unset'}
        </span>
        <div className="spacer" />
        <span>Rev {rev}</span>
        <span>
          <Info />
          Unverified draft
        </span>
      </footer>
      {modal === 'projectImpact' && (
        <ProjectImpact
          project={p}
          revision={rev}
          actor={actor}
          authorized={role === 'Admin' || role === 'Manager'}
          disabled={readOnly || store.saving}
          close={() => show('')}
          accept={store.acceptUpgrade}
        />
      )}
      {modal === 'calculations' && (
        <Calculations
          project={p}
          rev={rev}
          saving={store.saving}
          readOnly={readOnly}
          advanced={advanced}
          actor={actor}
          close={() => show('')}
          apply={edit}
        />
      )}
      {modal === 'placementRationale' && item && !isRoute(item) && itemPlacement && (
        <PlacementRationale
          project={p}
          deviceId={item.id}
          replayed={placementReplayStates[itemPlacement.content.decisionId]?.status === 'reproduced'}
          replayMode={placementReplayStates[itemPlacement.content.decisionId]?.mode ?? null}
          close={() => show('')}
        />
      )}
      {modal === 'review' && (
        <Modal title="Review" close={() => show('')}>
          <p className="notice">
            <TriangleAlert />
            Submission blocked · {unresolved} unresolved
          </p>
          {latestRun && (
            <div className="ruleCounts" aria-label="Rule outcome counts">
              {(Object.keys(outcomeCounts) as RuleOutcome[]).map((outcome) => (
                <span key={outcome}>{outcome} <b>{outcomeCounts[outcome]}</b></span>
              ))}
            </div>
          )}
          {issues.map((i, n) => (
            <div className="issue" key={n}>
              <strong>{i.title}</strong>
              <p>{i.detail}</p>
              <small>{i.status}</small>
              {i.code === 'calculations' && (
                <button className="box wide" onClick={() => show('calculations')}>
                  Open Calculations
                </button>
              )}
            </div>
          ))}
        </Modal>
      )}
      {modal === 'layers' && (
        <Modal title="Drawing layers" close={() => show('')}>
          {(Object.keys(layers) as (keyof Layers)[]).map((k) => (
            <label className="layer" key={k}>
              <input
                type="checkbox"
                checked={layers[k]}
                onChange={() => {
                  pick('')
                  setTool('Select')
                  mark([])
                  setLayers({ ...layers, [k]: !layers[k] })
                }}
              />
              {
                {
                  plan: 'Floor plan',
                  devices: 'Device symbols',
                  routes: 'Circuit routes',
                  rooms: 'Rooms and boundaries',
                  walls: 'Walls and doors',
                  restrictions: 'Restrictions and obstacles',
                }[k]
              }
            </label>
          ))}
        </Modal>
      )}
      {modal === 'history' && (
        <History
          id={p.id}
          rev={rev}
          locked={readOnly || store.saving}
          close={() => show('')}
          restore={(project) => {
            if (!store.saving && edit(project)) {
              switchFloor(project.floors[0].id)
              show('')
            }
          }}
        />
      )}
      {modal === 'export' && (
        <Modal title="Export draft" close={() => show('')}>
          <p>
            Drafts are unverified and unsuitable for submission. Backups include original files. Keep
            them private.
          </p>
          <button
            className="box wide"
            onClick={() => {
              download(p.name + '.fads', JSON.stringify(p))
              show('')
            }}
          >
            <FileJson />
            Project backup
          </button>
          <button className="box wide" disabled={!!plan.pending || !!plan.error} onClick={exportSvg}>
            <FileDown />
            Visible drawing (SVG)
          </button>
          <button
            className="box wide"
            disabled={!!plan.pending || !!plan.error}
            onClick={() => window.print()}
          >
            <Printer />
            Print drawing
          </button>
        </Modal>
      )}
      {modal === 'revisedUpload' && pendingImport && (
        <Modal title="Revised plan upload" close={cancelRevisedUpload}>
          <p>
            {pendingImport.source.name} can be compared with an existing floor or added separately.
            Cancel keeps the project unchanged and retains no uploaded bytes.
          </p>
          <button
            className="primary wide"
            onClick={() => {
              setCompareIds({ base: f.id, revised: pendingImport.floors[0].id })
              show('compare')
            }}
          >
            <GitCompare />
            Compare Drawings
          </button>
          <button className="box wide" onClick={() => commitImport(pendingImport)}>
            Add Without Comparing
          </button>
          <button className="wide" onClick={cancelRevisedUpload}>
            Cancel Upload
          </button>
        </Modal>
      )}
      {modal === 'compare' && (
        <ComparePlans
          project={p}
          floors={pendingImport ? [...p.floors, ...pendingImport.floors] : p.floors}
          sources={pendingImport ? [...p.sources, pendingImport.source] : p.sources}
          initialBase={compareIds.base}
          initialRevised={compareIds.revised}
          close={() => (pendingImport ? show('revisedUpload') : choose())}
          apply={(marked, comparison) => {
            if (pendingImport) {
              commitImport(pendingImport, marked, comparison)
              return
            }
            if (
              edit({
                ...p,
                floors: p.floors.map((floor) => (floor.id === marked.id ? marked : floor)),
                comparisons: [...(p.comparisons || []), comparison],
              })
            )
              switchFloor(marked.id)
          }}
          review={reviewChange}
        />
      )}
      {modal === 'identify' && (
        <Identification
          floor={f}
          source={source}
          background={plan.url}
          readOnly={readOnly}
          close={() => choose()}
          apply={change}
        />
      )}
      {modal === 'pickScale' && (
        <PickScale
          key={zone}
          zone={zone}
          floor={f}
          background={plan.url}
          scanned={source?.type === 'pdf'}
          close={() => choose()}
          detail={focusZone}
          remove={() => {
            change({ ...f, details: f.details?.filter((_, i) => i !== zone) })
            choose()
          }}
          create={() => choose('Detail')}
          measure={(mode) => {
            setRef(mode)
            choose('Scale')
          }}
          apply={applyScale}
        />
      )}
      {modal === 'scale' && (
        <EnterDistance
          door={door}
          mode={reference}
          points={points}
          details={f.details}
          box={zone >= 0 ? f.details?.[zone] : undefined}
          close={() => choose()}
          apply={(scale, text) => {
            applyScale(scale)
            if (reference === 'door') setDoor(text)
          }}
        />
      )}
      {modal === 'addRoom' && (
        <AddRoom
          floor={f}
          close={() => choose()}
          create={(route: Route) => {
            if (!change({ ...f, routes: [...f.routes, route] })) return
            choose()
            pick(route.id)
          }}
        />
      )}
      {(modal === 'floor' || modal === 'rename') && (
        <Modal title={modal === 'rename' ? 'Rename floor' : 'Add floor'} close={() => choose()}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (modal === 'rename') {
                if (change({ ...f, name: value.trim() })) choose()
                return
              }
              const next = newFloor(value.trim())
              if (edit({ ...p, floors: [...p.floors, next] })) switchFloor(next.id)
            }}
          >
            <label>
              Floor name
              <input
                required
                autoFocus
                maxLength={100}
                value={value}
                onChange={(e) => input(e.target.value)}
              />
            </label>
            <button className="primary" disabled={!value.trim()}>
              <Check />
              {modal === 'rename' ? 'Save name' : 'Add floor'}
            </button>
          </form>
        </Modal>
      )}
    </main>
  )
}

function SavedAgo({ at }: { at: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => {
      if (Date.now() - at < 3_600_000) tick((n) => n + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [at])
  const seconds = Math.max(0, Math.floor((Date.now() - at) / 1000))
  const text = seconds >= 3600
    ? 'Saved 1 hour ago'
    : seconds >= 60
      ? `Saved ${Math.floor(seconds / 60)} minute${Math.floor(seconds / 60) === 1 ? '' : 's'} ago`
      : seconds === 0
        ? 'Saved just now'
        : `Saved ${seconds} second${seconds === 1 ? '' : 's'} ago`
  return <small className="saveAgo">{text}</small>
}

function AddRoom({
  floor,
  close,
  create,
}: {
  floor: Floor
  close: () => void
  create: (route: Route) => void
}) {
  const [width, setWidth] = useState('')
  const [depth, setDepth] = useState('')
  const widthFt = Number(width)
  const depthFt = Number(depth)
  const scale = floor.scale
  const calibrated = !!scale && scale.confirmed !== false
  const valid =
    calibrated &&
    Number.isFinite(widthFt) && Number.isFinite(depthFt) &&
    widthFt > 0 && depthFt > 0 && widthFt <= 100000 && depthFt <= 100000
  return (
    <Modal title="Add room" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid || !scale) return
          const pxPerFoot = distance(scale.a, scale.b) / scale.feet
          const points = dimensionedRoom(
            { x: floor.width / 2, y: floor.height / 2 },
            widthFt * pxPerFoot,
            depthFt * pxPerFoot,
          )
          create({
            id: uid(),
            points,
            kind: 'Room',
            label: 'Room-' + (floor.routes.length + 1),
            locked: false,
          })
        }}
      >
        {!calibrated && (
          <p className="notice">Calibrate the floor before adding a room by dimensions.</p>
        )}
        <p className="notice">
          Creates an exact rectangular Room centered on the sheet. Drag it into position, then confirm
          its geometry in Place devices.
        </p>
        <label>
          Width (feet)
          <input value={width} inputMode="decimal" onChange={(e) => setWidth(e.target.value)} />
        </label>
        <label>
          Depth (feet)
          <input value={depth} inputMode="decimal" onChange={(e) => setDepth(e.target.value)} />
        </label>
        <button className="primary" disabled={!valid}>Create room</button>
      </form>
    </Modal>
  )
}
