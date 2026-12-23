import { extractVectorPage } from '../src/vectorPlanSource.ts'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Equipment } from '../src/Equipment.tsx'
import { Placement, PlacementRationale } from '../src/Placement.tsx'
import { Sheet, type Tool } from '../src/Sheet.tsx'
import { Modal, save } from '../src/ui.tsx'
import { PlanGenerationWizard } from '../src/PlanGenerationWizard.tsx'
import {
  canGenerateDraft,
  commitPlanGeneration,
  invalidateGenerationDraft,
  planGenerationStage,
  type PlanGenerationDraft,
  type ReadyPlanGenerationDraft,
} from '../src/planGenerationActions.ts'
import { createPlanAnalysisCache, generationCacheKey } from '../src/planGenerationCache.ts'
import { contentDigest } from '../shared/canonical.ts'
import { useProject } from '../src/useProject.ts'
import { uid, type Device, type Point, type Snapshot } from '../shared/design.ts'
import '../src/style.css'

const parameters = new URLSearchParams(location.search)
const requestedMode = parameters.get('mode')
const mode = requestedMode === 'equipment' || requestedMode === 'plan-generation' ? requestedMode : 'placement'
const projectId = parameters.get('id')!

function Workspace({ snapshot, actor }: { snapshot: Snapshot; actor: string }) {
  const store = useProject(snapshot, () => {}, actor)
  const project = store.project
  const floor = project.floors[0]
  const [open, setOpen] = useState(() =>
    mode === 'equipment' || !project.engineering?.placementDecisions?.length)
  const [selected, pick] = useState('')
  const [tool, setTool] = useState<Tool>('Select')
  const [advanced, setAdvanced] = useState(false)
  const [rationale, showRationale] = useState(false)
  const [rename, setRename] = useState(false)
  const [name, setName] = useState(floor.name)
  const selectedDevice = floor.devices.find((device) => device.id === selected)
  const placementDecision = selectedDevice && project.engineering?.placementDecisions?.find((decision) =>
    decision.content.devices.some((device) => device.deviceId === selectedDevice.id))

  useEffect(() => {
    if (mode !== 'placement' || !open) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open])

  function place(at: Point) {
    if (!['H', 'HS'].includes(tool)) return
    const kind = tool as Device['kind']
    let number = 1
    while (floor.devices.some((device) => device.label === `${kind}-${String(number).padStart(2, '0')}`)) number += 1
    store.edit({
      ...project,
      floors: project.floors.map((candidate) => candidate.id === floor.id ? {
        ...candidate,
        devices: [...candidate.devices, {
          id: uid(), kind, at, angle: 0, locked: false,
          label: `${kind}-${String(number).padStart(2, '0')}`,
        }],
      } : candidate),
    })
  }

  const sheet = <Sheet
    readOnly={store.readOnly}
    floor={floor}
    tool={tool}
    selected={selected}
    points={[]}
    layers={{ plan: true, devices: true, routes: true, rooms: true, walls: true, restrictions: true }}
    advanced={advanced}
    pick={pick}
    place={place}
    change={(changed) => store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === changed.id ? changed : candidate) })}
  />

  return <main className="studio">
    <nav className="toolbar">
      <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>Simple</button>
      <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>Advanced</button>
      <button aria-label="Undo" disabled={!store.canUndo} onClick={store.undo}>Undo</button>
      <button aria-label="Redo" disabled={!store.canRedo} onClick={store.redo}>Redo</button>
      <button aria-label="Rename floor" disabled={store.readOnly} onClick={() => { setName(floor.name); setRename(true) }}>Rename floor</button>
      <button>{floor.name}</button>
      <button aria-label="Heat detector" disabled={store.readOnly} onClick={() => setTool(tool === 'H' ? 'Select' : 'H')}>Heat detector</button>
      <button aria-label="Horn / strobe" disabled={store.readOnly} onClick={() => setTool(tool === 'HS' ? 'Select' : 'HS')}>Horn / strobe</button>
      {mode === 'placement' && <button aria-label="Place devices" onClick={() => setOpen(true)}>Place devices</button>}
      {mode === 'equipment' && <button aria-label="Equipment" onClick={() => setOpen(true)}>Equipment</button>}
      {!store.readOnly && <span>{store.saving ? 'Saving…' : 'Saved'}</span>}
      {store.error && <p role="alert">{store.error}</p>}
    </nav>
    <div className="work"><div className="canvas">
      {mode === 'placement' && open ? <Placement
        project={project}
        floor={floor}
        revision={store.rev}
        actor={actor}
        advanced={advanced}
        readOnly={store.readOnly}
        saving={store.saving}
        selectedRoom=""
        close={() => setOpen(false)}
        edit={store.edit}
        accept={store.acceptPlacement}
        accepted={pick}
      >{(ghosts) => <Sheet
        readOnly={store.readOnly}
        floor={floor}
        tool={tool}
        selected={selected}
        points={[]}
        layers={{ plan: true, devices: true, routes: true, rooms: true, walls: true, restrictions: true }}
        advanced={advanced}
        pick={pick}
        place={place}
        change={(changed) => store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === changed.id ? changed : candidate) })}
        {...ghosts}
      />}</Placement> : sheet}
      {selectedDevice && <section className="inspector">
        <h3>{selectedDevice.label}</h3>
        {placementDecision && <button onClick={() => showRationale(true)}>Why is this here?</button>}
      </section>}
    </div></div>
    {mode === 'equipment' && open && <Modal title="Equipment" close={() => setOpen(false)}>
      <Equipment
        project={project}
        rev={store.rev}
        actor={actor}
        readOnly={store.readOnly}
        advanced={advanced}
        close={() => setOpen(false)}
        accept={store.acceptEquipment}
      />
    </Modal>}
    {rationale && selectedDevice && <PlacementRationale
      project={project}
      deviceId={selectedDevice.id}
      replayed={true}
      replayMode="legacy-accepted-output"
      close={() => showRationale(false)}
    />}
    {rename && <Modal title="Rename floor" close={() => setRename(false)}>
      <label>Floor name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button onClick={() => {
        if (store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === floor.id ? { ...candidate, name } : candidate) })) setRename(false)
      }}>Save name</button>
    </Modal>}
  </main>
}

class MemoryStorage implements Storage {
  private values = new Map<string, string>()
  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(key) ?? null }
  key(index: number) { return [...this.values.keys()][index] ?? null }
  removeItem(key: string) { this.values.delete(key) }
  setItem(key: string, value: string) { this.values.set(key, String(value)) }
}

const emptyPlanDraft = (): PlanGenerationDraft => ({
  basic: {}, extraction: null, scaleProposal: null, detection: null, review: null, comparisonTarget: null, result: null,
})

type ControlledPlanOperation = 'fileRead' | 'detectRooms' | 'proposePlanScale' | 'confirmPlanScale' | 'createRoomReview' | 'reviewRoom'

function PlanGenerationHarness({ snapshot, prepared, actor }: { snapshot: Snapshot; prepared: any; actor: string }) {
  const [open, setOpen] = useState(true)
  const [latest, setLatest] = useState<PlanGenerationDraft>(emptyPlanDraft)
  const parseCount = useRef(0)
  const closeCount = useRef(0)
  const generateCallCount = useRef(0)
  const generateRequests = useRef<ReadyPlanGenerationDraft[]>([])
  const skippedEvidence = useRef<any[]>([])
  const acceptedSnapshots = useRef<Snapshot[]>([])
  const release = useRef<(() => void) | null>(null)
  const oneShotHolds = useRef(new Set<ControlledPlanOperation>())
  const operationReleases = useRef(new Map<ControlledPlanOperation, (() => void)[]>())
  const operationCalls = useRef<Partial<Record<ControlledPlanOperation, number>>>({})
  const pendingOperations = useRef<Partial<Record<ControlledPlanOperation, number>>>({})
  const cropBuilds = useRef<Record<string, number>>({})
  const latestRef = useRef(latest)
  const originalProject = useRef(JSON.stringify(snapshot.project))

  useEffect(() => {
    const NativeWorker = window.Worker
    const NativeFileArrayBuffer = window.File.prototype.arrayBuffer
    class CountedWorker extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        parseCount.current += 1
      }
    }
    window.Worker = CountedWorker
    const control = {
      observe(draft: PlanGenerationDraft) {
        latestRef.current = structuredClone(draft)
        setLatest(latestRef.current)
      },
      hold: async (operation: ControlledPlanOperation) => {
        operationCalls.current[operation] = (operationCalls.current[operation] ?? 0) + 1
        if (!oneShotHolds.current.delete(operation)) return
        pendingOperations.current[operation] = (pendingOperations.current[operation] ?? 0) + 1
        await new Promise<void>(resolve => {
          const releases = operationReleases.current.get(operation) ?? []
          releases.push(resolve)
          operationReleases.current.set(operation, releases)
        })
        pendingOperations.current[operation] = Math.max(0, (pendingOperations.current[operation] ?? 1) - 1)
      },
      cropBuilt: (detectionId: string) => {
        cropBuilds.current[detectionId] = (cropBuilds.current[detectionId] ?? 0) + 1
      },
    }
    window.File.prototype.arrayBuffer = async function (this: File) {
      const result = await NativeFileArrayBuffer.call(this)
      await control.hold('fileRead')
      return result
    }
    ;(globalThis as any).__planGenerationTestControl = control
    return () => {
      window.Worker = NativeWorker
      window.File.prototype.arrayBuffer = NativeFileArrayBuffer
      for (const releases of operationReleases.current.values()) for (const release of releases) release()
      operationReleases.current.clear()
      if ((globalThis as any).__planGenerationTestControl === control) delete (globalThis as any).__planGenerationTestControl
    }
  }, [])

  const delegate = async (request: ReadyPlanGenerationDraft, context: import('../src/planGenerationActions.ts').PlanGenerationContext) => {
    generateCallCount.current += 1
    generateRequests.current.push(structuredClone(request))
    const skipped = request.review.rooms.filter(room => room.state === 'skipped')
    if (parameters.get('delegate') === 'strict') {
      const confirmedId = request.review.rooms.find(room => room.state === 'confirmed')?.detectionId
      if (!confirmedId) throw new Error('Strict synthetic generation requires one confirmed room.')
      const serialized = JSON.stringify(prepared.strictEvidence)
        .split(prepared.strictConfirmedDetectionId).join(confirmedId)
      const evidence = JSON.parse(serialized)
      evidence.projectFacts = { project: {
        id: context.base.id, name: context.base.name,
        construction: request.basic.construction, use: request.basic.use,
      } }
      const committed = await commitPlanGeneration(request, {
        ...context, actor, evidence,
        accept: async (candidate, intent, onAccepted) => {
          const accepted = await save(candidate, intent.baseRevision, undefined, intent)
          acceptedSnapshots.current.push(structuredClone(accepted))
          onAccepted?.(accepted)
          return true
        },
      })
      if (committed) {
        const record = (committed.snapshot.project.engineering as any).generations.at(-1)
        skippedEvidence.current = skipped.map(room => {
          const roomPlacements = record.placements.filter((item: any) => item.proposal.detectionId === room.detectionId)
          const deviceIds = new Set<string>(roomPlacements.flatMap((item: any) => item.deviceIds))
          return {
            detectionId: room.detectionId,
            requirements: record.requirements.filter((item: any) => item.detectionId === room.detectionId).length,
            placements: roomPlacements.length,
            devices: deviceIds.size,
            addresses: record.identities.addresses.filter((item: any) => deviceIds.has(item.deviceId)).length,
            loads: record.electrical.calculation.circuits.flatMap((circuit: any) => circuit.members)
              .filter((device: any) => device.detectionId === room.detectionId).length,
          }
        })
      }
      return committed
    }
    if (parameters.get('delegate') === 'false') return null
    skippedEvidence.current = skipped.map(room => ({
      detectionId: room.detectionId, requirement: null, device: null, address: null, load: null,
    }))
    if (parameters.get('delegate') === 'reject') throw new Error('Synthetic pre-commit rejection: resolve room evidence')
    if (parameters.get('delegate') === 'pending') {
      await new Promise<void>(resolve => { release.current = resolve })
    }
    const bytes = Uint8Array.from(atob(prepared.output.base64), character => character.charCodeAt(0))
    return {
      scene: structuredClone(prepared.scene), comparison: null,
      output: { ...prepared.output, base64: undefined, bytes },
      findings: [...prepared.findings, ...skipped.map(room => ({
        code: 'generation-incomplete-skipped-room',
        message: `INCOMPLETE ${room.detectionId}: no requirement, device, address, or load was created.`,
      }))],
    }
  }
  ;(delegate as any).equipmentSelection = structuredClone(
    parameters.get('delegate') === 'strict' ? prepared.strictEquipmentSelection : prepared.equipmentSelection,
  )
  const source = latest.basic.source
  ;(delegate as any).comparisonTarget = source ? {
    algorithm: 'independent-reference-index@1', sourceSha256: source.sha256, page: source.page,
    sheet: {
      widthPt: source.widthPt, heightPt: source.heightPt, identifier: 'SYNTHETIC-COMPARISON-ONLY',
      title: 'Comparison-only synthetic target', keyplan: null, graphicScale: null,
    },
    landmarks: [], devices: [], routes: [], text: [], digest: 'ab'.repeat(32),
  } : undefined

  const snapshotForTest = () => {
    const current = structuredClone(latestRef.current)
    let resultOutputBase64 = null
    if (current.result) {
      const output = current.result.output
      let binary = ''
      for (const byte of output.bytes) binary += String.fromCharCode(byte)
      resultOutputBase64 = btoa(binary)
      output.bytes = new Uint8Array()
    }
    return {
      draft: current, stage: planGenerationStage(current), canGenerate: canGenerateDraft(current),
      parseCount: parseCount.current, closeCount: closeCount.current,
      generateCallCount: generateCallCount.current,
      generateRequests: generateRequests.current,
      acceptedSnapshots: structuredClone(acceptedSnapshots.current),
      operationCalls: { ...operationCalls.current },
      pendingOperations: { ...pendingOperations.current },
      cropBuilds: { ...cropBuilds.current },
      generationSeedProbe: generateRequests.current.at(-1) ? {
        sourceSha256: generateRequests.current.at(-1)!.basic.source.sha256,
        extractionDigest: generateRequests.current.at(-1)!.extraction.digest,
        scaleDigest: generateRequests.current.at(-1)!.basic.scale.digest,
        roomReviewDigest: generateRequests.current.at(-1)!.review.digest,
      } : null,
      skippedEvidence: skippedEvidence.current,
      projectJson: originalProject.current,
      resultOutputBase64,
    }
  }

  ;(globalThis as any).planGenerationTest = {
    snapshot: snapshotForTest,
    holdOperation: (operation: ControlledPlanOperation) => { oneShotHolds.current.add(operation) },
    releaseOperation: (operation: ControlledPlanOperation) => {
      const releases = operationReleases.current.get(operation) ?? []
      operationReleases.current.delete(operation)
      for (const release of releases) release()
    },
    releaseGenerate: () => { release.current?.(); release.current = null },
    cacheExercise: async () => {
      const extraction = latestRef.current.extraction!
      const storage = new MemoryStorage()
      const cache = createPlanAnalysisCache(storage)
      const sourceSha256 = extraction.source.sha256
      const algorithm = { name: 'pdfjs-operator-text', version: 1 }
      const key = generationCacheKey(sourceSha256, 1, algorithm)
      await cache.put(sourceSha256, 1, algorithm, extraction)
      const roundTrip = await cache.get(sourceSha256, 1, algorithm)
      const wrongSource = await cache.get('00'.repeat(32), 1, algorithm)
      const wrongPage = await cache.get(sourceSha256, 2, algorithm)
      const wrongAlgorithm = await cache.get(sourceSha256, 1, { ...algorithm, name: 'other' })
      const wrongVersion = await cache.get(sourceSha256, 1, { ...algorithm, version: 2 })
      storage.setItem(key, '{not-json')
      const corruptJson = await cache.get(sourceSha256, 1, algorithm)
      const corruptValue = structuredClone(extraction)
      corruptValue.digest = '00'.repeat(32)
      storage.setItem(key, JSON.stringify({ kind: 'studio-plan-analysis-entry@1', sourceSha256, page: 1, algorithm, value: corruptValue }))
      const corruptDigest = await cache.get(sourceSha256, 1, algorithm)
      const wrongIdentityValue = structuredClone(extraction)
      wrongIdentityValue.source = { ...wrongIdentityValue.source, sha256: '00'.repeat(32) }
      wrongIdentityValue.digest = await contentDigest(wrongIdentityValue)
      storage.setItem(key, JSON.stringify({ kind: 'studio-plan-analysis-entry@1', sourceSha256, page: 1, algorithm, value: wrongIdentityValue }))
      const wrongIdentity = await cache.get(sourceSha256, 1, algorithm)
      const oversizedValue = structuredClone(extraction)
      oversizedValue.findings = [{ code: 'synthetic-oversize', message: 'x'.repeat(2 * 1024 * 1024) }]
      oversizedValue.serializedBytes = JSON.stringify(oversizedValue).length
      oversizedValue.digest = await contentDigest(oversizedValue)
      await cache.put(sourceSha256, 1, algorithm, oversizedValue)
      const oversizedStored = storage.getItem(key) !== null
      const oversizedRead = await cache.get(sourceSha256, 1, algorithm)
      await cache.put(sourceSha256, 1, algorithm, extraction)
      const validAfterMisses = await cache.get(sourceSha256, 1, algorithm)
      return {
        key, sourceSha256, defaultMaximumBytes: 2 * 1024 * 1024,
        extractionDigest: extraction.digest, roundTripDigest: roundTrip?.digest,
        wrongSource, wrongPage, wrongAlgorithm, wrongVersion, corruptJson, corruptDigest,
        wrongIdentity, oversizedStored, oversizedRead, validAfterMissesDigest: validAfterMisses?.digest,
      }
    },
    guardCases: () => {
      const ready = structuredClone(latestRef.current)
      const cases: Record<string, boolean> = { ready: canGenerateDraft(ready) }
      const evaluate = (name: string, mutate: (draft: PlanGenerationDraft) => void) => {
        const changed = structuredClone(ready)
        mutate(changed)
        cases[name] = canGenerateDraft(changed)
      }
      evaluate('missing-source', draft => { delete draft.basic.source })
      evaluate('wrong-source', draft => { draft.basic.source!.sha256 = '00'.repeat(32) })
      evaluate('wrong-page', draft => { draft.basic.source!.page += 1 })
      evaluate('wrong-extraction-source', draft => { draft.extraction!.source.sha256 = '00'.repeat(32) })
      evaluate('wrong-extraction-page', draft => { draft.extraction!.source.page += 1 })
      evaluate('wrong-room-source', draft => { draft.detection!.rooms[0].sourceSha256 = '00'.repeat(32) })
      evaluate('wrong-room-page', draft => { draft.detection!.rooms[0].page += 1 })
      evaluate('wrong-room-detection-digest', draft => { draft.review!.rooms[0].detectionDigest = '00'.repeat(32) })
      evaluate('missing-scale', draft => { delete draft.basic.scale })
      evaluate('malformed-proposal-digest', draft => { draft.basic.scale!.proposalDigest = 'forged' })
      evaluate('missing-scale-proposal', draft => { delete (draft as any).scaleProposal })
      evaluate('wrong-scale-proposal-digest', draft => { (draft as any).scaleProposal = { ...(draft as any).scaleProposal, digest: '00'.repeat(32) } })
      evaluate('wrong-scale-selected-dimension', draft => { draft.basic.scale!.selectedDimensionId = 'not-in-current-proposal' })
      evaluate('malformed-scale-digest', draft => { draft.basic.scale!.digest = 'forged' })
      evaluate('wrong-review-algorithm', draft => { (draft.review as any).algorithm = 'other' })
      evaluate('pending-room', draft => { draft.review!.rooms[0].state = 'pending'; draft.review!.rooms[0].type = null })
      evaluate('existing-result', draft => { draft.result = {} as any })
      evaluate('missing-equipment', draft => { delete draft.basic.equipmentSelection })
      evaluate('missing-template', draft => { delete draft.basic.template })
      evaluate('missing-sheet', draft => { delete draft.basic.sheet })
      const empty = emptyPlanDraft()
      const partial = structuredClone(ready)
      delete partial.review
      const result = structuredClone(ready)
      result.result = {} as any
      cases.stages = {
        empty: planGenerationStage(empty), partial: planGenerationStage(partial),
        ready: planGenerationStage(ready), result: planGenerationStage(result),
      } as any
      return cases
    },
    invalidationCases: () => {
      const ready = structuredClone(latestRef.current)
      return {
        originalExtractionDigest: ready.extraction!.digest, originalReviewDigest: ready.review!.digest,
        ...Object.fromEntries((['source', 'scale', 'rooms', 'equipment', 'configuration', 'template'] as const)
          .map(change => [change, invalidateGenerationDraft(ready, change)])),
      }
    },
  }

  return <main>
    <span data-testid="generate-call-count">{generateCallCount.current}</span>
    {open ? <PlanGenerationWizard
      base={snapshot.project} baseRevision={snapshot.revision} floorId={snapshot.project.floors[0].id}
      readOnly={parameters.get('readOnly') === 'true'} onClose={() => { closeCount.current += 1; setOpen(false) }}
      onGenerate={delegate}
    /> : <button type="button" onClick={() => setOpen(true)}>Reopen wizard</button>}
  </main>
}

function Harness() {
  const [state, setState] = useState<{ snapshot: Snapshot; actor: string; prepared?: any } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    void Promise.all([
      fetch(`/api/v1/projects/${projectId}`).then((response) => response.json()),
      fetch('/api/v1/session').then((response) => response.json()),
      mode === 'plan-generation'
        ? fetch('/__workflow-test/delegate-result').then((response) => response.json())
        : Promise.resolve(undefined),
    ]).then(([snapshot, session, prepared]) => setState({ snapshot, actor: session.user.id, prepared }))
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Harness loading failed'))
  }, [])
  if (error) return <p role="alert">{error}</p>
  if (!state) return <p>Loading…</p>
  if (mode === 'plan-generation') return <PlanGenerationHarness
    key={`${state.snapshot.id}:${state.snapshot.revision}`} snapshot={state.snapshot} prepared={state.prepared} actor={state.actor}
  />
  return <Workspace key={`${state.snapshot.id}:${state.snapshot.revision}`} snapshot={state.snapshot} actor={state.actor} />
}

if (requestedMode === 'performance') {
  ;(globalThis as any).extractInWorker = extractVectorPage
} else createRoot(document.getElementById('root')!).render(<Harness />)
