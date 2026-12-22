import { useEffect, useMemo, useRef, useState } from 'react'
import { createCompanyTemplate, type CompanyTemplate } from '../shared/companyTemplate.ts'
import type { Project } from '../shared/design.ts'
import type { GenerationEquipmentSelection } from '../shared/generationRequirements.ts'
import type { Engineering } from '../shared/engineering.ts'
import { deterministicUuid, type PlanPoint } from '../shared/planGeneration.ts'
import {
  confirmPlanScale,
  formatPaperScale,
  proposePlanScale,
  type ScaleProposal,
} from '../shared/planScale.ts'
import type { ReferenceTargetIndex } from '../shared/referenceComparison.ts'
import { detectRooms } from '../shared/roomDetection.ts'
import {
  buildRoomCrop,
  createRoomReview,
  inferRoomType,
  ROOM_TYPE_CATALOGUE,
  ROOM_TYPES,
  reviewRoom,
  type RoomCrop,
  type RoomType,
} from '../shared/roomInference.ts'
import type { VectorPathCommand } from '../shared/vectorPlan.ts'
import { extractVectorPage } from './vectorPlanSource.ts'
import { GeneratedSheet } from './GeneratedSheet.tsx'
import { save } from './ui.tsx'
import { createPlanAnalysisCache } from './planGenerationCache.ts'
import {
  canGenerateDraft,
  invalidateGenerationDraft,
  planGenerationStage,
  type PlanGenerationDraft,
  type PlanGenerationWizardProps,
  type ReadyPlanGenerationDraft,
} from './planGenerationActions.ts'

type DelegateExtras = {
  equipmentSelection?: GenerationEquipmentSelection
  comparisonTarget?: ReferenceTargetIndex
}
type Issue = { code: string; message: string }
type SourceFile = { bytes: Uint8Array; sourceId: string; filename: string; sha256: string }
type View = 'basic' | 'rooms' | 'result'

const EMPTY_DRAFT: PlanGenerationDraft = {
  basic: {}, extraction: null, scaleProposal: null, detection: null, review: null, comparisonTarget: null, result: null,
}
const ALGORITHM = { name: 'pdfjs-operator-text', version: 1 }

function engineeringOf(project: Project): Engineering | undefined {
  return project.engineering as Engineering | undefined
}

function initialCompanyTemplateInput(companyName: string): Omit<CompanyTemplate, 'digest'> {
  return {
    id: crypto.randomUUID(), revision: 1, companyName, contactLines: [], logo: null,
    sheet: { widthPt: '2160', heightPt: '3024', borderInsetPt: '36' },
    titleBlock: { x: '1440', y: '36', width: '684', height: '432' },
    revisionBlock: { x: '1440', y: '468', width: '684', height: '216' },
    notes: [], statusWording: 'UNRESOLVED — NOT FOR CONSTRUCTION',
    identityConvention: {
      floorToken: 'F', areaToken: 'A',
      labelPrefixes: { S: 'S', H: 'H', HS: 'HS', V: 'V', F: 'F', M: 'M', P: 'P' },
      circuitPrefixes: { NAC: 'NAC', SLC: 'SLC', 'P-Link': 'P-Link' },
    },
    layoutVersion: 'fa-floor-sheet@1',
  }
}

function sha256(bytes: Uint8Array): Promise<string> {
  return crypto.subtle.digest('SHA-256', bytes.slice()).then(digest =>
    [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join(''))
}

function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384))
  }
  return btoa(binary)
}

function cropPath(commands: VectorPathCommand[]): string {
  const point = (at: PlanPoint) => `${Number(at.x)} ${Number(at.y)}`
  return commands.map(command => {
    if (command.op === 'move') return `M ${point(command.to)}`
    if (command.op === 'line') return `L ${point(command.to)}`
    if (command.op === 'curve') return `C ${point(command.c1)} ${point(command.c2)} ${point(command.to)}`
    return 'Z'
  }).join(' ')
}

function RoomCropSvg({ crop }: { crop: RoomCrop }) {
  const box = crop.viewBox
  return <svg
    data-testid="room-crop" data-detection-id={crop.detectionId}
    viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} width="100%"
    role="img" aria-label="Detected room source crop" style={{ maxHeight: 360, background: '#fff' }}
  >
    {crop.paths.map(path => <path
      key={path.id} d={cropPath(path.planCommands)} fill="none" stroke="#596579" strokeWidth={1}
      vectorEffect="non-scaling-stroke"
    />)}
    {crop.labels.map(label => <text
      key={label.id} x={Number(label.planPosition.x)} y={Number(label.planPosition.y)}
      fontSize={Number(label.sizePt)} fill="#172033"
    >{label.text}</text>)}
    <polygon
      data-testid="room-highlight" data-detection-id={crop.detectionId}
      points={crop.highlight.map(point => `${Number(point.x)},${Number(point.y)}`).join(' ')}
      fill="rgba(32, 132, 206, .14)" stroke="#087ea4" strokeWidth={2} vectorEffect="non-scaling-stroke"
    />
  </svg>
}

export function PlanGenerationWizard(props: PlanGenerationWizardProps) {
  const [draft, setDraft] = useState<PlanGenerationDraft>(() => structuredClone(EMPTY_DRAFT))
  const [view, setView] = useState<View>('basic')
  const [cleanBase, setCleanBase] = useState<Project>(props.base)
  const [revision, setRevision] = useState(props.baseRevision)
  const [source, setSource] = useState<SourceFile | null>(null)
  const [sourceReady, setSourceReady] = useState(false)
  const [page, setPage] = useState(1)
  const [proposal, setProposal] = useState<ScaleProposal | null>(null)
  const [selectedDimension, setSelectedDimension] = useState('')
  const [correctedDimension, setCorrectedDimension] = useState('')
  const [conflictNote, setConflictNote] = useState('')
  const [issues, setIssues] = useState<Issue[]>([])
  const [pending, setPending] = useState<'source' | 'analysis' | 'scale' | 'room' | 'commit' | 'setup-save' | null>(null)
  const [progress, setProgress] = useState('')
  const [companyName, setCompanyName] = useState(engineeringOf(props.base)?.companyTemplate?.companyName ?? '')
  const [panelModel, setPanelModel] = useState('')
  const [notificationConfiguration, setNotificationConfiguration] = useState('')
  const [roomType, setRoomType] = useState<RoomType>('other-unresolved')
  const [roomLabel, setRoomLabel] = useState('')
  const cache = useRef(createPlanAnalysisCache(window.localStorage))
  const cropCache = useRef<{ identity: string; rooms: Map<string, RoomCrop> }>({ identity: '', rooms: new Map() })
  const abort = useRef<AbortController | null>(null)
  const sourceRef = useRef<SourceFile | null>(null)
  const draftRef = useRef(draft)
  const generating = useRef(false)
  const closed = useRef(false)
  const inputVersion = useRef(0)
  const sourceSelectionVersion = useRef(0)
  const sourcePending = useRef(false)
  const analysisVersion = useRef(0)
  const scaleVersion = useRef(0)
  const scalePending = useRef(false)
  const roomVersion = useRef(0)
  const roomPending = useRef(false)
  const extras = props.onGenerate as typeof props.onGenerate & DelegateExtras
  const cleanTemplate = engineeringOf(cleanBase)?.companyTemplate

  function updateDraft(update: (previous: PlanGenerationDraft) => PlanGenerationDraft) {
    const next = update(draftRef.current)
    draftRef.current = next
    setDraft(next)
  }

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('studio-plan-generation-draft', { detail: draft }))
  }, [draft])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })

  const currentRoom = draft.detection && draft.review
    ? draft.detection.rooms[draft.review.cursor] : null
  const currentDecision = draft.review && currentRoom
    ? draft.review.rooms[draft.review.cursor] : null
  const suggestion = useMemo(() => {
    if (!currentRoom || !draft.review || !draft.basic.use) return null
    return inferRoomType({
      room: currentRoom,
      projectUse: draft.basic.use,
      adjacency: draft.review.rooms.filter(room => room.state === 'confirmed' && room.type)
        .map(room => ({ detectionId: room.detectionId, type: room.type! })),
    })
  }, [currentRoom, draft.review, draft.basic.use])
  const crop = useMemo(() => {
    if (!currentRoom || !draft.extraction || !draft.detection) return null
    const identity = `${draft.extraction.digest}:${draft.detection.digest}`
    if (cropCache.current.identity !== identity) {
      cropCache.current = { identity, rooms: new Map() }
    }
    const cached = cropCache.current.rooms.get(currentRoom.detectionId)
    if (cached) return cached
    const built = buildRoomCrop(draft.extraction, draft.detection, currentRoom.detectionId)
    cropCache.current.rooms.set(currentRoom.detectionId, built)
    return built
  }, [currentRoom?.detectionId, draft.extraction, draft.detection])

  useEffect(() => {
    if (!currentDecision || !suggestion) return
    setRoomType(currentDecision.type ?? suggestion.type)
    setRoomLabel(currentDecision.displayLabel)
  }, [currentDecision?.detectionId, currentDecision?.state, currentDecision?.type, currentDecision?.displayLabel, suggestion])

  function close() {
    if (closed.current) return
    closed.current = true
    sourceSelectionVersion.current += 1
    sourcePending.current = false
    analysisVersion.current += 1
    scaleVersion.current += 1
    roomVersion.current += 1
    scalePending.current = false
    roomPending.current = false
    abort.current?.abort()
    generating.current = false
    props.onClose()
  }

  function changeDraft(change: Parameters<typeof invalidateGenerationDraft>[1]) {
    inputVersion.current += 1
    updateDraft(previous => invalidateGenerationDraft(previous, change))
  }

  async function analyze(selectedPage: number) {
    const active = sourceRef.current
    if (!active || props.readOnly || closed.current) return
    const operation = ++analysisVersion.current
    scaleVersion.current += 1
    scalePending.current = false
    roomVersion.current += 1
    roomPending.current = false
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    const current = () => !closed.current && operation === analysisVersion.current &&
      !controller.signal.aborted && sourceRef.current === active
    setPending('analysis')
    setSourceReady(false)
    setIssues([])
    setProposal(null)
    setProgress('Starting PDF analysis…')
    inputVersion.current += 1
    updateDraft(previous => ({
      ...invalidateGenerationDraft(previous, 'source'),
      basic: {
        ...previous.basic,
        construction: 'New construction',
        ...(cleanTemplate ? { template: cleanTemplate } : {}),
      },
    }))
    try {
      let extraction = await cache.current.get(active.sha256, selectedPage, ALGORITHM)
      if (!current()) return
      if (extraction && (extraction.source.sourceId !== active.sourceId || extraction.source.filename !== active.filename)) {
        extraction = null
      }
      if (!extraction) {
        extraction = await extractVectorPage({
          bytes: active.bytes, sourceId: active.sourceId, filename: active.filename, page: selectedPage,
          signal: controller.signal,
          onProgress: (completed, total) => {
            if (current()) setProgress(`PDF analysis: ${completed} of ${total} operators`)
          },
        })
        if (!current()) return
        if (extraction.source.sha256 !== active.sha256 || extraction.source.page !== selectedPage) {
          throw new Error('The worker returned a different source or page identity.')
        }
        await cache.current.put(active.sha256, selectedPage, ALGORITHM, extraction)
        if (!current()) return
      }
      const [detection, scaleProposal] = await Promise.all([
        detectRooms(extraction), proposePlanScale({
          extraction, titleHints: extraction.text.map(item => item.text),
        }),
      ])
      if (!current()) return
      const actualReview = await createRoomReview(detection.rooms)
      if (!current()) return
      updateDraft(previous => ({
        ...previous,
        basic: { ...previous.basic, source: extraction.source, construction: 'New construction' },
        extraction, scaleProposal, detection, review: actualReview, result: null,
      }))
      setProposal(scaleProposal)
      setSelectedDimension(scaleProposal.selectedDimensionId ??
        scaleProposal.dimensions.find(dimension => dimension.exteriorEvidence.length > 0)?.id ?? '')
      setSourceReady(true)
      setProgress(detection.rooms.length
        ? `${detection.rooms.length} room${detection.rooms.length === 1 ? '' : 's'} ready for review.`
        : 'No closed rooms were detected. Review the source geometry.')
    } catch (error) {
      if (!current() || (error instanceof DOMException && error.name === 'AbortError')) return
      setIssues([{
        code: 'plan-analysis-failed',
        message: `PDF analysis failed: ${error instanceof Error ? error.message : 'Unknown worker failure'} Choose a valid vector PDF and page, then retry.`,
      }])
      updateDraft(previous => ({ ...previous, extraction: null, scaleProposal: null, detection: null, review: null, result: null }))
    } finally {
      if (operation === analysisVersion.current && abort.current === controller) {
        abort.current = null
        setPending(null)
      }
    }
  }

  async function selectFile(file: File | undefined) {
    if (!file || props.readOnly || closed.current) return
    const operation = ++sourceSelectionVersion.current
    sourcePending.current = true
    analysisVersion.current += 1
    scaleVersion.current += 1
    roomVersion.current += 1
    inputVersion.current += 1
    scalePending.current = false
    roomPending.current = false
    generating.current = false
    abort.current?.abort()
    abort.current = null
    sourceRef.current = null
    cropCache.current = { identity: '', rooms: new Map() }
    setSource(null)
    setSourceReady(false)
    setPage(1)
    setProposal(null)
    setSelectedDimension('')
    setCorrectedDimension('')
    setConflictNote('')
    setIssues([])
    setView('basic')
    setProgress('Reading PDF source…')
    setPending('source')
    updateDraft(previous => invalidateGenerationDraft(previous, 'source'))
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (closed.current || operation !== sourceSelectionVersion.current) return
      const digest = await sha256(bytes)
      if (closed.current || operation !== sourceSelectionVersion.current) return
      const active: SourceFile = {
        bytes, filename: file.name, sha256: digest,
        sourceId: deterministicUuid('studio-plan-source@1', digest),
      }
      sourcePending.current = false
      sourceRef.current = active
      setSource(active)
      await analyze(1)
    } catch (error) {
      if (closed.current || operation !== sourceSelectionVersion.current) return
      sourcePending.current = false
      setPending(null)
      setIssues([{ code: 'plan-source-read-failed', message: `PDF source could not be read: ${error instanceof Error ? error.message : 'Unknown error'}` }])
    }
  }

  async function confirmScale() {
    const activeDraft = draftRef.current
    if (!proposal || !selectedDimension || props.readOnly || closed.current || pending ||
      scalePending.current || roomPending.current || generating.current || !activeDraft.extraction ||
      activeDraft.scaleProposal?.digest !== proposal.digest) return
    const operation = ++scaleVersion.current
    const analysis = analysisVersion.current
    const extractionDigest = activeDraft.extraction.digest
    const activeProposal = proposal
    scalePending.current = true
    setPending('scale')
    const correction = correctedDimension.trim()
    const findingCodes = [...new Set(activeProposal.findings.map(finding => finding.code))].sort()
    const current = () => !closed.current && operation === scaleVersion.current &&
      analysis === analysisVersion.current && draftRef.current.extraction?.digest === extractionDigest &&
      draftRef.current.scaleProposal?.digest === activeProposal.digest
    try {
      const confirmed = await confirmPlanScale({
        proposal: activeProposal, selectedDimensionId: selectedDimension,
        ...(correction ? { correctedText: correction } : {}),
        conflictResolution: activeProposal.findings.length ? {
          findingCodes,
          action: correction ? 'use-corrected-dimension' : 'use-selected-dimension',
          note: conflictNote,
        } : null,
        confirmedBy: 'Studio reviewer', confirmedAt: new Date().toISOString(),
      })
      if (!current()) return
      if ('findings' in confirmed && !('digest' in confirmed)) {
        setIssues(confirmed.findings)
        inputVersion.current += 1
        updateDraft(previous => invalidateGenerationDraft(previous, 'scale'))
        return
      }
      const scale = confirmed as import('../shared/planScale.ts').ConfirmedPlanScale
      setIssues([])
      inputVersion.current += 1
      updateDraft(previous => {
        const invalidated = invalidateGenerationDraft(previous, 'scale')
        invalidated.basic.scale = scale
        return invalidated
      })
    } finally {
      if (operation === scaleVersion.current) {
        scalePending.current = false
        if (!closed.current) setPending(null)
      }
    }
  }

  function updateEquipment(field: 'panelManufacturer' | 'notificationManufacturer' | 'panelModel' | 'notificationConfiguration', value: string) {
    if (field === 'panelModel') setPanelModel(value)
    if (field === 'notificationConfiguration') setNotificationConfiguration(value)
    inputVersion.current += 1
    updateDraft(previous => {
      const next = invalidateGenerationDraft(previous, field === 'panelManufacturer' ? 'equipment' : 'configuration')
      const basic = { ...next.basic, ...(field === 'panelManufacturer' || field === 'notificationManufacturer' ? { [field]: value } : {}) }
      const selectedPanelModel = field === 'panelModel' ? value : panelModel
      const selectedConfiguration = field === 'notificationConfiguration' ? value : notificationConfiguration
      if (basic.panelManufacturer && basic.notificationManufacturer && selectedPanelModel && selectedConfiguration && extras.equipmentSelection) {
        basic.equipmentSelection = structuredClone(extras.equipmentSelection)
      }
      return { ...next, basic }
    })
  }

  async function saveSetup() {
    const active = sourceRef.current
    const activeTemplate = engineeringOf(cleanBase)?.companyTemplate
    const extraction = draftRef.current.extraction
    if (!active || !extraction || props.readOnly || pending) return
    setPending('setup-save')
    setIssues([])
    try {
      let templateInput: Omit<CompanyTemplate, 'digest'>
      if (activeTemplate) {
        const { digest: _previousDigest, ...existing } = activeTemplate
        templateInput = existing
      } else {
        templateInput = initialCompanyTemplateInput(companyName.trim())
      }
      const template = await createCompanyTemplate({ ...templateInput, companyName: companyName.trim() })
      const project: Project = {
        ...cleanBase,
        sources: [...cleanBase.sources.filter(item => item.id !== active.sourceId), {
          id: active.sourceId, name: active.filename, type: 'pdf', base64: base64(active.bytes),
        }],
        floors: cleanBase.floors.map(floor => floor.id === props.floorId ? {
          ...floor, source: active.sourceId, page: draftRef.current.basic.source?.page ?? 1,
          width: Math.max(floor.width, Number(extraction.source.widthPt)),
          height: Math.max(floor.height, Number(extraction.source.heightPt)),
        } : floor),
        engineering: {
          ...(engineeringOf(cleanBase) ?? { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }),
          companyTemplate: template,
        },
      }
      const saved = props.onSaveSetup
        ? await props.onSaveSetup(project, revision)
        : await save(project, revision)
      setCleanBase(saved.project)
      setRevision(saved.revision)
      updateDraft(previous => ({ ...previous, basic: { ...previous.basic, template } }))
    } catch (error) {
      setIssues([{ code: 'plan-setup-save-failed', message: error instanceof Error ? error.message : 'Source and company setup could not be saved.' }])
    } finally {
      setPending(null)
    }
  }

  async function runRoomReview(action: { type: 'next'; roomType: RoomType; displayLabel: string } | { type: 'skip' | 'back' }) {
    const activeDraft = draftRef.current
    if (!activeDraft.review || !activeDraft.detection || !activeDraft.extraction || props.readOnly ||
      closed.current || pending || roomPending.current || scalePending.current || generating.current) return
    const operation = ++roomVersion.current
    const analysis = analysisVersion.current
    const requestReview = activeDraft.review
    const detectionDigest = activeDraft.detection.digest
    const extractionDigest = activeDraft.extraction.digest
    const version = ++inputVersion.current
    roomPending.current = true
    setPending('room')
    const current = () => !closed.current && operation === roomVersion.current &&
      analysis === analysisVersion.current && version === inputVersion.current &&
      draftRef.current.review === requestReview && draftRef.current.review.cursor === requestReview.cursor &&
      draftRef.current.detection?.digest === detectionDigest && draftRef.current.extraction?.digest === extractionDigest
    try {
      const review = await reviewRoom(requestReview, action)
      if (!current()) return
      updateDraft(previous => ({ ...previous, review, result: null }))
    } catch (error) {
      if (current()) setIssues([{
        code: 'plan-room-review-failed',
        message: error instanceof Error ? error.message : 'Room review could not be sealed. Retry the current room.',
      }])
    } finally {
      if (operation === roomVersion.current) {
        roomPending.current = false
        if (!closed.current) setPending(null)
      }
    }
  }

  async function transitionRoom(action: 'next' | 'skip') {
    await runRoomReview(action === 'next'
      ? { type: 'next', roomType, displayLabel: roomLabel }
      : { type: 'skip' })
  }

  async function backRoom() {
    const activeDraft = draftRef.current
    if (!activeDraft.review || closed.current || pending || roomPending.current || scalePending.current || generating.current) return
    if (activeDraft.review.cursor === 0) {
      setView('basic')
      return
    }
    await runRoomReview({ type: 'back' })
  }

  async function generate() {
    const activeDraft = draftRef.current
    if (generating.current || sourcePending.current || roomPending.current || scalePending.current || props.readOnly || closed.current || pending ||
      !canGenerateDraft(activeDraft)) return
    generating.current = true
    const version = inputVersion.current
    const request: ReadyPlanGenerationDraft = structuredClone(activeDraft)
    const current = () => {
      const latest = draftRef.current
      return !closed.current && version === inputVersion.current && canGenerateDraft(latest) &&
        latest.review.digest === request.review.digest && latest.detection.digest === request.detection.digest &&
        latest.extraction.digest === request.extraction.digest && latest.basic.scale.digest === request.basic.scale.digest &&
        latest.scaleProposal.digest === request.scaleProposal.digest
    }
    setPending('commit')
    setIssues([])
    try {
      const committed = await props.onGenerate(request, {
        base: cleanBase, baseRevision: revision, floorId: props.floorId,
      })
      if (!committed || !current()) return
      if ('snapshot' in committed) {
        setCleanBase(committed.snapshot.project)
        setRevision(committed.snapshot.revision)
        updateDraft(previous => ({ ...previous, result: committed.result }))
      } else {
        updateDraft(previous => ({ ...previous, result: committed }))
      }
      setView('result')
    } catch (error) {
      if (current()) setIssues([{
        code: 'plan-generation-rejected',
        message: error instanceof Error ? error.message : 'Generation was rejected. Resolve the identified evidence and retry.',
      }])
    } finally {
      if (version === inputVersion.current) {
        generating.current = false
        if (!closed.current) setPending(null)
      }
    }
  }

  const stage = planGenerationStage(draft)
  const canGenerate = canGenerateDraft(draft)
  const unresolved = draft.review?.rooms.filter(room => room.state !== 'confirmed').length ?? 0
  const selectedObservation = proposal?.dimensions.find(dimension => dimension.id === selectedDimension)
  const displayedIssues: Issue[] = [...issues, ...(proposal?.findings ?? []).filter(proposalIssue =>
    !issues.some(issue => issue.code === proposalIssue.code))]

  return <section data-testid="plan-generation-wizard" aria-label="Plan generation wizard">
    <header>
      <h1>Generate from one floor plan</h1>
      <p>{cleanBase.name} · New construction</p>
      <p>{cleanBase.address}</p>
      <p>{cleanBase.jurisdiction}</p>
      <p>{engineeringOf(cleanBase)?.codeProfile?.verification ?? 'Code profile unresolved'}</p>
      <span data-testid="saved-revision">{revision}</span>
      <span data-testid="draft-stage">{stage}</span>
      <button type="button" onClick={close}>Cancel</button>
    </header>

    {pending === 'source' && <p role="status" data-testid="source-pending">{progress}</p>}
    {pending === 'analysis' && <p role="status" data-testid="analysis-pending">{progress}</p>}
    {pending === 'commit' && <p role="status" data-testid="generate-pending">Generating the committed preview…</p>}
    {displayedIssues.length > 0 && <div role="alert"><ul>{displayedIssues.map((issue, index) =>
      <li key={`${issue.code}-${index}`}><strong>{issue.code}</strong>: {issue.message} Review the named source evidence and retry.</li>)}</ul></div>}

    {view === 'basic' && <section aria-label="Basic plan inputs">
      <label>Vector PDF<input
        data-testid="plan-source-input" type="file" accept="application/pdf" disabled={props.readOnly || pending === 'setup-save' || pending === 'commit' || pending === 'room'}
        onChange={event => { void selectFile(event.target.files?.[0]); event.target.value = '' }}
      /></label>
      <label>PDF page<input
        type="number" min={1} max={25} value={page} disabled={props.readOnly || !source || !sourceReady || (pending !== null && pending !== 'scale')}
        onChange={event => {
          const value = Number(event.target.value)
          if (!Number.isInteger(value) || value < 1) return
          setPage(value)
          void analyze(value)
        }}
      /></label>
      {source && <p>Source SHA-256 {source.sha256}</p>}
      <label>Building use<select
        value={draft.basic.use ?? ''} disabled={props.readOnly || pending !== null}
        onChange={event => {
          inputVersion.current += 1
          updateDraft(previous => ({ ...previous, result: null, basic: { ...previous.basic, use: event.target.value as 'Residential' | 'Commercial' | 'Mixed Use' } }))
        }}
      ><option value="">Select use</option><option>Residential</option><option>Commercial</option><option>Mixed Use</option></select></label>
      {!extras.equipmentSelection && <p className="notice" data-testid="equipment-evidence-unavailable">
        Exact installed equipment evidence is not available to this workflow yet. Generation remains
        blocked; no manufacturer, model, rating or configuration has been selected or inferred.
      </p>}
      <label>Panel manufacturer<select
        value={draft.basic.panelManufacturer ?? ''} disabled={props.readOnly || pending !== null || !extras.equipmentSelection}
        onChange={event => updateEquipment('panelManufacturer', event.target.value)}
      ><option value="">Select panel manufacturer</option>{extras.equipmentSelection && <option>Synthetic Panels</option>}</select></label>
      <label>Notification manufacturer<select
        value={draft.basic.notificationManufacturer ?? ''} disabled={props.readOnly || pending !== null || !extras.equipmentSelection}
        onChange={event => updateEquipment('notificationManufacturer', event.target.value)}
      ><option value="">Select notification manufacturer</option>{extras.equipmentSelection && <option>Synthetic Notification</option>}</select></label>
      <label>Panel model<select value={panelModel} disabled={props.readOnly || pending !== null || !extras.equipmentSelection}
        onChange={event => updateEquipment('panelModel', event.target.value)}
      ><option value="">Select exact panel model</option>{extras.equipmentSelection && <option>SYN-PANEL-EXACT</option>}</select></label>
      <label>Notification configuration<select value={notificationConfiguration} disabled={props.readOnly || pending !== null || !extras.equipmentSelection}
        onChange={event => updateEquipment('notificationConfiguration', event.target.value)}
      ><option value="">Select exact configuration</option>{extras.equipmentSelection && <option>15 cd / low frequency</option>}</select></label>
      <label>Active company template<select
        value={draft.basic.template?.id ?? ''} disabled={props.readOnly || pending !== null}
        onChange={event => {
          inputVersion.current += 1
          updateDraft(previous => {
            const next = invalidateGenerationDraft(previous, 'template')
            if (event.target.value === cleanTemplate?.id) next.basic.template = cleanTemplate
            return next
          })
        }}
      ><option value="">Select active template</option>{cleanTemplate &&
        <option value={cleanTemplate.id}>{cleanTemplate.companyName}</option>}</select></label>
      <label>Company name<input value={companyName} disabled={props.readOnly || pending !== null}
        onChange={event => setCompanyName(event.target.value)} /></label>
      <p>Layout {engineeringOf(cleanBase)?.companyTemplate?.layoutVersion ?? 'unresolved'}; existing validated logo and exact title/revision blocks are retained.</p>
      <button type="button" disabled={props.readOnly || !sourceReady || pending !== null || !companyName.trim()} onClick={() => void saveSetup()}>
        Save source and company setup
      </button>
      <label>Sheet identifier<input value={draft.basic.sheet?.identifier ?? ''} disabled={props.readOnly || pending !== null}
        onChange={event => updateDraft(previous => ({ ...previous, result: null, basic: { ...previous.basic,
          sheet: { identifier: event.target.value, title: previous.basic.sheet?.title ?? '' } } }))} /></label>
      <label>Sheet title<input value={draft.basic.sheet?.title ?? ''} disabled={props.readOnly || pending !== null}
        onChange={event => updateDraft(previous => ({ ...previous, result: null, basic: { ...previous.basic,
          sheet: { identifier: previous.basic.sheet?.identifier ?? '', title: event.target.value } } }))} /></label>

      {proposal && <section data-testid="plan-scale-proposal" aria-label="Automatic exterior dimension scale">
        <h2>Automatic exterior-dimension scale</h2>
        {selectedObservation && <p>Exterior dimension {selectedObservation.text}; {selectedObservation.exteriorEvidence.join('; ')}</p>}
        <label>Exterior dimension<select value={selectedDimension} disabled={props.readOnly || pending !== null}
          onChange={event => { setSelectedDimension(event.target.value); changeDraft('scale') }}>
          <option value="">Select exterior dimension</option>
          {proposal.dimensions.filter(dimension => dimension.exteriorEvidence.length > 0).map(dimension =>
            <option key={dimension.id} value={dimension.id}>{dimension.text} — {dimension.id}</option>)}
        </select></label>
        <label>Corrected dimension<input value={correctedDimension} disabled={props.readOnly || pending !== null}
          onChange={event => { setCorrectedDimension(event.target.value); setIssues([]); changeDraft('scale') }} /></label>
        {proposal.findings.length > 0 && <label>Conflict rationale<textarea value={conflictNote} disabled={props.readOnly || pending !== null}
          onChange={event => { setConflictNote(event.target.value); changeDraft('scale') }} /></label>}
        {draft.basic.scale?.proposalDigest === proposal.digest && <p>Scale confirmed: {formatPaperScale(draft.basic.scale.paperInchesPerPlanFoot)}</p>}
        <button type="button" disabled={props.readOnly || pending !== null || !selectedDimension} onClick={() => void confirmScale()}>Confirm scale</button>
      </section>}
      <button type="button" disabled={props.readOnly || pending !== null || !draft.basic.scale || !draft.detection || !draft.review}
        onClick={() => setView('rooms')}>Review rooms</button>
    </section>}

    {view === 'rooms' && currentRoom && currentDecision && draft.review && <section aria-label="Room review">
      <h2>Room review</h2>
      <p data-testid="room-review-position">{draft.review.cursor + 1} of {draft.review.rooms.length}</p>
      {crop && <RoomCropSvg crop={crop} />}
      <p data-testid="room-raw-labels">Plan labels: {currentRoom.labelEvidence.map(label => label.label).join(' / ') || 'No plan label'}</p>
      <ul data-testid="room-evidence">{currentDecision.evidence.map(evidence => <li key={evidence}>{evidence}</li>)}</ul>
      {suggestion && <p>Suggested {suggestion.label}; {suggestion.confidence} confidence. {suggestion.evidence.join('; ')}</p>}
      <label>Room display label<input value={roomLabel} disabled={props.readOnly || pending !== null}
        onChange={event => setRoomLabel(event.target.value)} /></label>
      <label>Room type<select value={roomType} disabled={props.readOnly || pending !== null}
        onChange={event => setRoomType(event.target.value as RoomType)}>
        {ROOM_TYPES.map(type => <option key={type} value={type}>{ROOM_TYPE_CATALOGUE.labels[type]}</option>)}
      </select></label>
      <button type="button" disabled={pending !== null} onClick={() => void backRoom()}>Back</button>
      <button type="button" disabled={props.readOnly || pending !== null || !roomLabel.trim()} onClick={() => void transitionRoom('next')}>Next</button>
      <button type="button" disabled={props.readOnly || pending !== null} onClick={() => void transitionRoom('skip')}>Skip</button>
      <p data-testid="room-resolution-summary">{unresolved} unresolved; skipped rooms remain eligible for an incomplete preview.</p>
      {draft.detection?.findings.map((finding, index) => <p key={`${finding.code}-${index}`}>{finding.code}: {finding.message} Review or skip the affected room.</p>)}
    </section>}

    {view !== 'result' && <>
      <button type="button" disabled={!draft.extraction || props.readOnly || pending !== null} onClick={() => {
        if (extras.comparisonTarget) updateDraft(previous => ({ ...previous, comparisonTarget: structuredClone(extras.comparisonTarget!) }))
      }}>Use comparison target only</button>
      <button type="button" disabled={!canGenerate || props.readOnly || pending !== null} onClick={() => void generate()}>Generate</button>
    </>}

    {view === 'result' && draft.result && <section aria-label="Generated result">
      {draft.review?.rooms.filter(room => room.state === 'skipped').map(room => <p data-testid="generation-incomplete" key={room.detectionId}>
        INCOMPLETE: skipped room {room.detectionId}; no requirement, device, address, or load was created.
      </p>)}
      <GeneratedSheet
        result={{ scene: draft.result.scene, findings: draft.result.findings as import('../shared/placement.ts').PlacementFinding[] }}
        pdf={draft.result.output} filename={draft.basic.sheet?.identifier ?? 'generated-plan'}
        comparison={draft.result.comparison ? <pre>{JSON.stringify(draft.result.comparison, null, 2)}</pre> : undefined}
      />
      <button type="button" onClick={() => { updateDraft(previous => ({ ...previous, result: null })); setView('basic') }}>Revise inputs</button>
    </section>}
  </section>
}
