import { useEffect, useState, type ReactNode } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { uid, type Floor, type Point, type Project } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import {
  coverageFact,
  generatePlacement,
  modifySmokeGrid,
  localPointFromPlan,
  mountingFact,
  toneFact,
  type PlacementFailure,
  type PlacementFamily,
  type PlacementGenerationInput,
  type PlacementPackageEvidence,
  type PlacementProposal,
  type PlacementDecisionV2,
} from '../shared/placement.ts'
import type { PlacementReplayMode } from '../shared/placementDecisions.ts'
import { GRID_PLACEMENT_OPERATIONS, type PlacementOperation } from '../shared/rules.ts'
import {
  buildPlacementAcceptance,
  placementStaleness,
  type PlacementAcceptanceIntent,
} from '../shared/placementDecisions.ts'
import {
  confirmRoomGeometry,
  loadPlacementPackages,
  loadStrobeCatalogModels,
  type StrobeCatalogModel,
} from './placementActions.ts'
import { Modal } from './ui.tsx'

type GhostProps = {
  ghosts: Array<{ proposalPointId: string; plan: Point }>
  selectedGhost: string
  pickGhost: (id: string) => void
  moveGhost: (id: string, at: Point) => void
}

type PlacementProps = {
  project: Project
  floor: Floor
  revision: number
  actor: string
  advanced: boolean
  readOnly: boolean
  saving: boolean
  selectedRoom: string
  close: () => void
  edit: (project: Project) => boolean
  accept: (project: Project, proposal: PlacementProposal, intent: PlacementAcceptanceIntent) => Promise<boolean>
  accepted: (deviceId: string) => void
  children: (props: GhostProps) => ReactNode
}

const FAMILIES: Array<{ family: PlacementFamily; label: string; noun: string }> = [
  { family: 'S', label: 'Place smoke detectors', noun: 'detector' },
  { family: 'H', label: 'Place heat detectors', noun: 'detector' },
  { family: 'V', label: 'Place strobes', noun: 'strobe' },
  { family: 'HS', label: 'Place horn strobes', noun: 'horn strobe' },
  { family: 'F', label: 'Place pull stations', noun: 'pull station' },
]

const modelKeyOf = (entry: StrobeCatalogModel) =>
  `${entry.package.id}:${entry.package.revision}:${entry.package.digest}:${entry.model.id}:${entry.model.revision}`

const catalogModelInput = (entry: StrobeCatalogModel) => ({
  package: {
    packageId: entry.package.id,
    revision: entry.package.revision,
    digest: entry.package.digest,
  },
  modelId: entry.model.id,
  modelRevision: entry.model.revision,
  model: entry.model,
})

const feet = (value: string | number) => `${Number(value).toFixed(2).replace(/\.00$/, '')} ft`
const gridConstraintText = (constraints: PlacementProposal['constraints']) => {
  const { spacingU, spacingV, wallU, wallV } = constraints
  if (!spacingU || !spacingV || !wallU || !wallV) return null
  return `U spacing ${feet(spacingU.value)}, V spacing ${feet(spacingV.value)}, U wall ${feet(wallU.value)}, V wall ${feet(wallV.value)}`
}
const pointText = (point: { x: string | number; y: string | number }) => `x ${point.x}, y ${point.y}`
const noManufacturerConstraint = 'No manufacturer or model was selected; no manufacturer placement constraint was applied.'

type PlacementEvidenceSnapshot = Pick<PlacementProposal, 'package' | 'reviewEvidence'>
type PlacementLocator = NonNullable<NonNullable<PlacementProposal['constraints']['spacingU']>['fact']['locator']>

function locatorText(locator: PlacementLocator) {
  return Object.entries(locator).filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`).join('; ')
}

function PlacementEvidenceDetails({ snapshot }: { snapshot: PlacementEvidenceSnapshot }) {
  const definitions = snapshot.package.placementDefinitions ?? []
  const manufacturerDefinitions = definitions.filter((definition) => definition.kind === 'manufacturer-constraint')
  return <>
    {definitions.map((definition) => <div key={definition.digest}>
      <p>Rule {definition.id}; verification {definition.verification}.</p>
      {definition.sources.map((source) => <p key={`${source.id}:${source.revision}`}>
        Source {source.id} revision {source.revision}: {source.title} ({source.documentNumber}).
      </p>)}
      {Object.entries(definition.constraints).map(([axis, constraint]) => <p key={axis}>
        Rule/fact {definition.id}/{constraint.fact.id} ({axis}); source digest <code>{constraint.fact.source?.digest ?? 'missing'}</code>; source locator {constraint.fact.locator ? locatorText(constraint.fact.locator) : 'missing'}.
      </p>)}
    </div>)}
    {[...snapshot.reviewEvidence.comparisons, ...snapshot.reviewEvidence.reviews].map((review) => <p key={review.id}>
      {review.gate} {review.decision} by {review.reviewer}; scope {review.scope}; review {review.id}; package digest <code>{review.digest}</code>.
    </p>)}
    <p>{manufacturerDefinitions.length
      ? `Manufacturer placement constraints applied from exact reviewed rule definitions: ${manufacturerDefinitions.map((definition) => definition.id).join(', ')}. No manufacturer or model was selected automatically.`
      : noManufacturerConstraint}</p>
  </>
}

export function Placement({
  project,
  floor,
  revision,
  actor,
  advanced,
  readOnly,
  saving,
  selectedRoom,
  close,
  edit,
  accept,
  accepted,
  children,
}: PlacementProps) {
  const engineering = project.engineering as Engineering | undefined
  const rooms = floor.routes.filter((route) => route.kind === 'Room')
  const [family, setFamily] = useState<PlacementFamily | ''>('')
  const [roomId, setRoomId] = useState(selectedRoom || rooms[0]?.id || '')
  const [packages, setPackages] = useState<PlacementPackageEvidence[]>([])
  const [packageKey, setPackageKey] = useState('')
  const [ceiling, setCeiling] = useState('')
  const [models, setModels] = useState<StrobeCatalogModel[]>([])
  const [modelKey, setModelKey] = useState('')
  const [sleepingArea, setSleepingArea] = useState(false)
  const [proposal, setProposal] = useState<PlacementProposal>()
  const [failure, setFailure] = useState<PlacementFailure>()
  const [selectedGhost, setSelectedGhost] = useState('')
  const [moveMode, setMoveMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const gridFamily = family === 'S' || family === 'H'
  const strobeFamily = family === 'V' || family === 'HS'
  const selectedModel = models.find((candidate) => modelKeyOf(candidate) === modelKey)
  const mounting = selectedModel ? mountingFact(selectedModel.model) : null
  const operation: PlacementOperation | null =
    family === 'S' ? 'rectangular-smoke-grid'
    : family === 'H' ? 'rectangular-heat-grid'
    : family === 'F' ? 'exit-adjacent-pull-station'
    : strobeFamily ? (mounting === 'ceiling' ? 'ceiling-strobe-coverage' : 'wall-strobe-coverage')
    : null
  const visibleModels = family === 'HS' && sleepingArea
    ? models.filter((candidate) => toneFact(candidate.model) === 'low-frequency-520hz')
    : models
  const sleepingBlocked = family === 'HS' && sleepingArea && models.length > 0 && !visibleModels.length

  useEffect(() => {
    let active = true
    setPackages([])
    setPackageKey('')
    setProposal(undefined)
    setFailure(undefined)
    if (!operation) return () => { active = false }
    void loadPlacementPackages(operation).then((loaded) => {
      if (!active) return
      setPackages(loaded)
      const pin = engineering?.rulePackages.find((candidate) => loaded.some((item) =>
        item.package.id === candidate.packageId && item.package.revision === candidate.revision &&
        item.package.digest === candidate.digest))
      if (pin) setPackageKey(`${pin.packageId}:${pin.revision}:${pin.digest}`)
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Placement evidence could not be loaded.')
    })
    return () => { active = false }
  }, [floor.id, operation])

  useEffect(() => {
    let active = true
    setModels([])
    setModelKey('')
    if (!strobeFamily) return () => { active = false }
    void loadStrobeCatalogModels().then((loaded) => {
      if (active) setModels(loaded)
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Strobe catalog models could not be loaded.')
    })
    return () => { active = false }
  }, [floor.id, strobeFamily])

  const room = rooms.find((candidate) => candidate.id === roomId)
  const evidence = packages.find((candidate) =>
    `${candidate.package.id}:${candidate.package.revision}:${candidate.package.digest}` === packageKey)

  function clearCandidate() {
    setProposal(undefined)
    setFailure(undefined)
    setSelectedGhost('')
    setMoveMode(false)
    setError('')
  }

  function chooseFamily(next: PlacementFamily) {
    if (busy || next === family) return
    setFamily(next)
    setCeiling('')
    setModelKey('')
    setSleepingArea(false)
    clearCandidate()
  }

  async function generate() {
    if (!room || !evidence || !family || !operation || busy) return
    if (gridFamily && !ceiling) return
    if (strobeFamily && !selectedModel) return
    setBusy(true)
    setError('')
    try {
      const input: PlacementGenerationInput = {
        baseRevision: revision,
        floor,
        room,
        evidence,
        codeProfile: engineering?.codeProfile ?? null,
        ceiling: gridFamily ? ceiling as 'flat-smooth-unobstructed' | 'unknown' | 'unsupported' : 'flat-smooth-unobstructed',
        family,
        proposalId: `proposal-${uid()}`,
        generatedAt: new Date().toISOString(),
        generatedBy: actor,
      }
      if (strobeFamily && selectedModel) input.catalogModel = catalogModelInput(selectedModel)
      if (family === 'HS') input.sleepingArea = sleepingArea
      const result = await generatePlacement(input)
      setSelectedGhost('')
      setMoveMode(false)
      if (result.kind === 'proposal') {
        setFailure(undefined)
        setProposal(result)
      } else {
        setProposal(undefined)
        setFailure(result)
      }
    } finally {
      setBusy(false)
    }
  }

  function applyModification(current: PlacementProposal, modification: PlacementProposal['modifications'][number]) {
    const generated: PlacementProposal = {
      ...current,
      outputs: current.generatedOutputs,
      modifications: [],
      findings: [],
      acceptable: true,
    }
    return modifySmokeGrid(generated, [...current.modifications, modification])
  }

  function moveGhost(id: string, at: Point) {
    if (!moveMode || readOnly) return
    setProposal((current) => {
      if (!current) return current
      const original = current.outputs.points.find((point) => point.proposalPointId === id)
      if (!original) return current
      return applyModification(current, {
        proposalPointId: id,
        action: 'move',
        original: { local: original.local, plan: original.plan },
        revised: { local: localPointFromPlan(at, current.geometry, current.scale), plan: { x: String(at.x), y: String(at.y) } },
        actor,
        at: new Date().toISOString(),
      })
    })
  }

  function removeSelected() {
    if (!proposal || !selectedGhost || readOnly) return
    const original = proposal.outputs.points.find((point) => point.proposalPointId === selectedGhost)
    if (!original) return
    setProposal(applyModification(proposal, {
      proposalPointId: selectedGhost,
      action: 'remove',
      original: { local: original.local, plan: original.plan },
      revised: null,
      actor,
      at: new Date().toISOString(),
    }))
    setSelectedGhost('')
  }

  async function confirmGeometry() {
    if (!room || room.geometryConfirmation || readOnly || saving || busy) return
    setBusy(true)
    try {
      const next = await confirmRoomGeometry(project, floor.id, room.id, actor)
      if (edit(next)) close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Room geometry could not be confirmed.')
    } finally {
      setBusy(false)
    }
  }

  async function acceptProposal() {
    if (!proposal || !room || !evidence || !proposal.acceptable ||
        !proposal.outputs.count || readOnly || saving || busy || proposal.baseRevision !== revision) return
    setBusy(true)
    setError('')
    try {
      const input: PlacementGenerationInput = {
        baseRevision: revision,
        floor,
        room,
        evidence,
        codeProfile: engineering?.codeProfile ?? null,
        ceiling: proposal.ceiling ?? 'flat-smooth-unobstructed',
        family: proposal.family ?? 'S',
        proposalId: proposal.proposalId,
        generatedAt: proposal.generatedAt,
        generatedBy: proposal.generatedBy,
      }
      if (proposal.catalogModel && selectedModel) input.catalogModel = catalogModelInput(selectedModel)
      if (proposal.sleepingArea !== undefined) input.sleepingArea = proposal.sleepingArea
      const current = await generatePlacement(input)
      if (current.kind !== 'proposal' || current.inputDigest !== proposal.inputDigest) {
        throw new Error('The saved placement inputs have changed. Regenerate the proposal before accepting it.')
      }
      const built = await buildPlacementAcceptance(
        project, revision, proposal, actor, new Date().toISOString(),
        proposal.catalogModel && selectedModel ? { catalogPackage: selectedModel.package } : undefined)
      await accept(built.project, proposal, built.intent)
      accepted(built.decision.content.devices[0].deviceId)
      close()
    } catch (cause) {
      setError((cause instanceof Error ? cause.message : 'Placement save failed.') +
        ' The current proposal and modifications remain open for review; no automatic retry was attempted.')
    } finally {
      setBusy(false)
    }
  }

  const findings = [
    ...(failure?.findings ?? proposal?.findings ?? []),
    ...(sleepingBlocked ? [{
      code: 'placement-low-frequency-required',
      message: 'Sleeping-area horn/strobe placement requires a model with a documented low-frequency (520 Hz) tone. None of the installed rated models documents one; import and verify a low-frequency model or clear Sleeping area.',
    }] : []),
  ]
  const candidateOnly = floor.candidates?.filter((candidate) => candidate.kind === 'Room' && candidate.status !== 'confirmed') ?? []
  const ghosts = proposal?.outputs.points.map((point) => ({
    proposalPointId: point.proposalPointId,
    plan: { x: Number(point.plan.x), y: Number(point.plan.y) },
  })) ?? []

  return (
    <>
      {children({ ghosts, selectedGhost, pickGhost: setSelectedGhost, moveGhost })}
      <section className="placementPanel" data-testid="placement-panel" role="dialog" aria-label="Device placement">
        <header>
          <div><h2>Device placement</h2><small>Synthetic evidence workflow · unverified draft</small></div>
          <button aria-label="Close placement" onClick={close}><X /></button>
        </header>
        <div className="placementScroll">
          <p className="notice">Preview and Reject do not change the project. Accept creates one saved revision after server replay.</p>
          {error && <div className="error" role="alert"><TriangleAlert />{error}</div>}
          <section>
            <h3>1. Choose the device family</h3>
            <div className="row">
              {FAMILIES.map((item) => (
                <button key={item.family} className="box" aria-pressed={family === item.family}
                  disabled={busy} onClick={() => chooseFamily(item.family)}>{item.label}</button>
              ))}
            </div>
          </section>
          {!!family && (
          <section>
            <h3>2. Choose one Room</h3>
            {rooms.length ? (
              <label>Room
                <select aria-label="Room" value={roomId} disabled={busy} onChange={(event) => { setRoomId(event.target.value); clearCandidate() }}>
                  <option value="">Choose a Room</option>
                  {rooms.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            ) : <p>No saved Room route is available on this floor.</p>}
            {candidateOnly.map((candidate) => (
              <p className="notice" key={candidate.id}>{candidate.label}: {candidate.status} architectural geometry is not a confirmed Room and cannot supply placement authority.</p>
            ))}
            {room && !room.geometryConfirmation && (
              <>
                <p role="status">Confirm and save the Room geometry before generation. The separate save must finish before reopening this command.</p>
                <button className="box wide" disabled={readOnly || saving || busy} onClick={() => void confirmGeometry()}>Confirm room geometry</button>
              </>
            )}
          </section>
          )}
          {!!family && (!room || room.geometryConfirmation) && (
            <section>
              <h3>3. Confirm placement inputs</h3>
              {gridFamily && (
                <label>Ceiling condition
                  <select aria-label="Ceiling condition" value={ceiling} disabled={busy} onChange={(event) => { setCeiling(event.target.value); clearCandidate() }}>
                    <option value="">Choose the reviewed condition</option>
                    <option value="flat-smooth-unobstructed">Flat, smooth, unobstructed</option>
                    <option value="unknown">Unknown or unconfirmed</option>
                    <option value="unsupported">Sloped, irregular, beamed, or obstructed</option>
                  </select>
                </label>
              )}
              {strobeFamily && (
                <>
                  <label>Strobe model
                    <select aria-label="Strobe model" value={modelKey} disabled={busy} onChange={(event) => { setModelKey(event.target.value); clearCandidate() }}>
                      <option value="">Choose a rated catalog model</option>
                      {visibleModels.map((entry) => {
                        const key = modelKeyOf(entry)
                        const declared = mountingFact(entry.model)
                        const coverage = coverageFact(entry.model)
                        return <option key={key} value={key}>
                          {entry.model.model} · {declared === 'wall' ? 'Wall' : declared === 'ceiling' ? 'Ceiling' : 'Mounting undocumented'} · {coverage?.value} sq ft
                        </option>
                      })}
                    </select>
                  </label>
                  {family === 'HS' && (
                    <label className="check">
                      <input type="checkbox" aria-label="Sleeping area" checked={sleepingArea} disabled={busy}
                        onChange={(event) => { setSleepingArea(event.target.checked); setModelKey(''); clearCandidate() }} />
                      Sleeping area
                    </label>
                  )}
                  {!models.length && (
                    <p className="notice">No installed catalog model with a verified visible coverage rating is available. Import and verify one in the catalog first.</p>
                  )}
                </>
              )}
              {family === 'F' && (
                <p className="notice">One pull station is proposed beside each Door route crossing the Room boundary, inset by the reviewed adjacency radius. Draw the exit Door routes before generation.</p>
              )}
              <label>Reviewed rule package
                <select aria-label="Reviewed rule package" value={packageKey} disabled={busy} onChange={(event) => { setPackageKey(event.target.value); clearCandidate() }}>
                  <option value="">Choose an exact pinned package</option>
                  {packages.map((item) => {
                    const key = `${item.package.id}:${item.package.revision}:${item.package.digest}`
                    return <option key={key} value={key}>{item.package.id} · revision {item.package.revision}</option>
                  })}
                </select>
              </label>
              <button className="primary wide"
                disabled={!room || !evidence || busy || (gridFamily && !ceiling) || (strobeFamily && !selectedModel)}
                onClick={() => void generate()}>
                {busy && !proposal ? 'Reviewing…' : 'Review proposal'}
              </button>
            </section>
          )}
          {!!findings.length && (
            <section data-testid="placement-findings">
              <h3>Findings</h3>
              {findings.map((finding, index) => <div className="issue" key={`${finding.code}-${index}`}><strong>{finding.code}</strong><p>{finding.message}</p></div>)}
            </section>
          )}
          {proposal && (
            <section className="placementReview">
              <h3>4. Review the proposal</h3>
              <p>{proposal.outputs.count} {FAMILIES.find((item) => item.family === (proposal.family ?? 'S'))?.noun ?? 'detector'}{proposal.outputs.count === 1 ? '' : 's'}
                {(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation) &&
                  ` · ${proposal.generatedOutputs.countU} columns · ${proposal.generatedOutputs.countV} row${proposal.generatedOutputs.countV === 1 ? '' : 's'}`}</p>
              {proposal.catalogModel && selectedModel && (
                <p>Model {selectedModel.model.manufacturer} {selectedModel.model.model} · coverage {coverageFact(selectedModel.model)?.value} sq ft · mounting {mountingFact(selectedModel.model) ?? 'undocumented'}.</p>
              )}
              {proposal.sleepingArea === true && (
                <p>Sleeping area attested; the selected model documents a low-frequency (520 Hz) tone.</p>
              )}
              {proposal.operation === 'exit-adjacent-pull-station' && (
                <p>{proposal.exitDoors?.length ?? 0} exit Door route{(proposal.exitDoors?.length ?? 0) === 1 ? '' : 's'} crossed.</p>
              )}
              {(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation) && (
              <dl className="placementMetrics">
                <div><dt>Room dimensions</dt><dd>{feet(proposal.geometry.lengthU)} U × {feet(proposal.geometry.lengthV)} V</dd></div>
                <div><dt>U pitch</dt><dd>{feet(proposal.outputs.pitchU)}</dd></div>
                <div><dt>V pitch</dt><dd>{feet(proposal.outputs.pitchV)}</dd></div>
                <div><dt>U start wall clearance</dt><dd>{feet(proposal.outputs.wallUStart)}</dd></div>
                <div><dt>U end wall clearance</dt><dd>{feet(proposal.outputs.wallUEnd)}</dd></div>
                <div><dt>V start wall clearance</dt><dd>{feet(proposal.outputs.wallVStart)}</dd></div>
                <div><dt>V end wall clearance</dt><dd>{feet(proposal.outputs.wallVEnd)}</dd></div>
                {advanced && <><div><dt>Local axes</dt><dd>U {pointText(proposal.geometry.axisU)} · V {pointText(proposal.geometry.axisV)}</dd></div>
                  <div><dt>Confirmed polygon</dt><dd>{proposal.geometry.polygonDigest}</dd></div>
                  <div><dt>Confirmed scale</dt><dd>{pointText(proposal.scale.a)} to {pointText(proposal.scale.b)} · {feet(proposal.scale.feet)}</dd></div></>}
              </dl>
              )}
              <div className="placementEvidence">
                <h4>Exact evidence</h4>
                <p>Package {proposal.package.id} · revision {proposal.package.revision}</p>
                <p>Package digest <code>{proposal.package.digest}</code></p>
                <p>Input digest <code>{proposal.inputDigest}</code></p>
                <p>Adopted edition: {proposal.codeProfile.adoptedEdition}. Amendments: {proposal.codeProfile.amendments.length ? proposal.codeProfile.amendments.join('; ') : 'None recorded'}.</p>
                <p>Operation {proposal.operation} version {proposal.operationVersion}; algorithm version {proposal.algorithmVersion}.</p>
                {proposal.catalogModel && <p>Selected catalog model {proposal.catalogModel.modelId} revision {proposal.catalogModel.modelRevision}; package {proposal.catalogModel.package.packageId} revision {proposal.catalogModel.package.revision}; digest <code>{proposal.catalogModel.package.digest}</code>.</p>}
                {gridConstraintText(proposal.constraints) && <p>Constraints: {gridConstraintText(proposal.constraints)}.</p>}
                <PlacementEvidenceDetails snapshot={proposal} />
              </div>
              <div><h4>Assumptions and exclusions</h4>{proposal.assumptions.map((assumption) => <p key={assumption}>{assumption}</p>)}</div>
              <div className="placementPoints">
                <h4>Per-point evidence</h4>
                {proposal.outputs.points.map((point) => (
                  <div key={point.proposalPointId} data-testid="placement-point">
                    <button className={selectedGhost === point.proposalPointId ? 'selected' : ''} onClick={() => setSelectedGhost(point.proposalPointId)}>
                      <strong>{point.proposalPointId}</strong> · Local U {feet(point.local.u)}, V {feet(point.local.v)} · Plan {pointText(point.plan)}. Centered from the confirmed origin and local axes; check the displayed wall and neighbor measurements.
                    </button>
                    <button className="box wide" onClick={() => setSelectedGhost(point.proposalPointId)}>Why is this here?</button>
                  </div>
                ))}
              </div>
              {!!proposal.modifications.length && <div><h4>Modifications</h4>{proposal.modifications.map((modification, index) => <p key={index}>{modification.action === 'remove' ? 'Removed' : 'Moved'} {modification.proposalPointId} by {modification.actor} at {modification.at}.</p>)}</div>}
              <div className="row placementControls">
                {(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation) && (
                  <>
                    <button className="box" aria-pressed={moveMode} onClick={() => setMoveMode(!moveMode)}>Move detectors</button>
                    <button className="box" disabled={!selectedGhost} onClick={removeSelected}>Remove selected</button>
                    <button className="box" disabled={busy} onClick={() => void generate()}>Regenerate grid</button>
                  </>
                )}
                {!(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation) && (
                  <button className="box" disabled={busy} onClick={() => void generate()}>Regenerate proposal</button>
                )}
              </div>
              {proposal.baseRevision !== revision && <p role="alert">This proposal is stale. Regenerate it from the current saved revision; the unsaved candidate remains available until discarded.</p>}
              <div className="row placementControls">
                <button className="primary" disabled={!proposal.acceptable || !proposal.outputs.count || readOnly || saving || busy || proposal.baseRevision !== revision} onClick={() => void acceptProposal()}>Accept placement</button>
                <button className="box" onClick={close}>Reject proposal</button>
              </div>
            </section>
          )}
          {!proposal && <button className="box wide" onClick={close}>Reject proposal</button>}
        </div>
      </section>
    </>
  )
}

function SealedConfigurationEvidence({ decision }: { decision: PlacementDecisionV2 }) {
  const resolved = decision.resolvedConfiguration.content
  const synthetic = JSON.stringify(resolved).includes('SYNTHETIC')
  return <section data-testid="sealed-placement-evidence">
    <h3>Sealed model, configuration, and facts</h3>
    {synthetic && <p role="note"><strong>SYNTHETIC ONLY — not manufacturer evidence and not for production use.</strong></p>}
    <p>Model {resolved.modelId} revision {resolved.modelRevision}; package {resolved.package.packageId} revision {resolved.package.revision}; package digest <code>{resolved.package.digest}</code>.</p>
    <p>Configuration {resolved.configuration.id} revision {resolved.configuration.revision}; digest <code>{resolved.configuration.digest}</code>. Resolved-configuration digest <code>{decision.resolvedConfiguration.digest}</code>.</p>
    <p>Settings and conditions <code>{JSON.stringify({ settings: resolved.configuration.settings, supplementalConditions: resolved.configuration.supplementalConditions })}</code></p>
    {resolved.facts.map((fact) => {
      const source = fact.source ? resolved.sources.find((candidate) =>
        candidate.id === fact.source!.documentId && candidate.revision === fact.source!.revision) : undefined
      return <article key={`${fact.id}@${fact.revision}`} data-testid={`placement-sealed-fact-${fact.id}`}>
        <strong>{fact.id}@{fact.revision}</strong> · {fact.fieldPath}: {fact.value ?? 'Unavailable'} {fact.unit ?? ''}.
        <br />Document {source?.documentNumber ?? 'Unavailable'} · revision/date {source?.revision ?? fact.source?.revision ?? 'Unavailable'} · {fact.locator ? locatorText(fact.locator) : 'No exact locator'}.
      </article>
    })}
    {resolved.sources.map((source) => <p key={`${source.id}:${source.revision}`}>Sealed source {source.id} revision {source.revision}; original SHA-256 <code>{source.originalSha256 ?? 'Not retained; metadata and exact sealed facts remain available'}</code>.</p>)}
  </section>
}

export function PlacementRationale({ project, deviceId, replayed, replayMode, close }: {
  project: Project
  deviceId: string
  replayed: boolean
  replayMode: PlacementReplayMode | null
  close: () => void
}) {
  const engineering = project.engineering as Engineering | undefined
  const envelope = engineering?.placementDecisions?.find((decision) =>
    decision.content.devices.some((device) => device.deviceId === deviceId))
  const device = project.floors.flatMap((floor) => floor.devices).find((candidate) => candidate.id === deviceId)
  if (!envelope || !device) return null
  const decision = envelope.content
  const link = decision.devices.find((candidate) => candidate.deviceId === deviceId)!
  const generated = decision.generatedOutputs.points.find((point) => point.proposalPointId === link.proposalPointId)
  const accepted = decision.acceptedOutputs.points.find((point) => point.proposalPointId === link.proposalPointId)
  if (!generated || !accepted) return (
    <Modal title="Why is this here?" close={close}>
      <div className="placementRationale" data-testid="placement-rationale">
        <p role="alert">Saved placement has an integrity finding: this device references a missing generated or accepted proposal point. Coordinate rationale is unavailable; export the project for diagnosis.</p>
        <p>Decision {decision.decisionId}; proposal {decision.proposalId}. Snapshot digest <code>{envelope.digest}</code>.</p>
        <button className="box wide" onClick={close}>Close rationale</button>
      </div>
    </Modal>
  )
  const stale = placementStaleness(project, decision)
  const mismatch = stale.some((finding) => finding.code === 'placement-device-coordinate-mismatch' && finding.details?.deviceId === deviceId)
  return (
    <Modal title="Why is this here?" close={close}>
      <div className="placementRationale" data-testid="placement-rationale">
        <p>{replayed ? 'Saved placement reproduced from sealed evidence. ' : 'Saved placement replay has an integrity finding. '}This historical rationale is retained even after later edits.</p>
        <p>Replay mode: {replayMode ?? 'Unavailable; integrity finding'}.</p>
        {decision.algorithmVersion === 2 && <SealedConfigurationEvidence decision={decision} />}
        <h3>Coordinate derivation</h3>
        <p>Generated coordinate: local U {feet(generated.local.u)}, V {feet(generated.local.v)}; plan {pointText(generated.plan)}.</p>
        <p>Accepted coordinate: local U {feet(accepted.local.u)}, V {feet(accepted.local.v)}; plan {pointText(accepted.plan)}.</p>
        <p>Current coordinate: {pointText(device.at)}. {mismatch ? 'Current coordinates differ from the accepted decision; historical rationale is unchanged.' : 'Current coordinates match the accepted decision.'}</p>
        <p>Room {decision.roomId}; floor {decision.floorId}. Confirmed polygon {decision.geometry.polygonDigest}. Scale {pointText(decision.scale.a)} to {pointText(decision.scale.b)} = {feet(decision.scale.feet)}.</p>
        <p>Local axes U {pointText(decision.geometry.axisU)}, V {pointText(decision.geometry.axisV)}. Dimensions {feet(decision.geometry.lengthU)} × {feet(decision.geometry.lengthV)}.</p>
        <p>{decision.generatedOutputs.countU} columns × {decision.generatedOutputs.countV} rows; U pitch {feet(decision.generatedOutputs.pitchU)}, V pitch {feet(decision.generatedOutputs.pitchV)}. Wall clearances U start {feet(decision.generatedOutputs.wallUStart)}, U end {feet(decision.generatedOutputs.wallUEnd)}, V start {feet(decision.generatedOutputs.wallVStart)}, V end {feet(decision.generatedOutputs.wallVEnd)}.</p>
        <h3>Sources and reviews</h3>
        <p>{decision.package.id} revision {decision.package.revision}; {decision.operation} operation version {decision.operationVersion}; algorithm version {decision.algorithmVersion}.</p>
        {gridConstraintText(decision.constraints) && <p>Constraints {gridConstraintText(decision.constraints)}.</p>}
        <PlacementEvidenceDetails snapshot={decision} />
        <p>Adopted edition {decision.codeProfile.adoptedEdition}; amendments {decision.codeProfile.amendments.join('; ') || 'None recorded'}.</p>
        <h3>Assumptions, findings, and modifications</h3>
        {decision.assumptions.map((assumption) => <p key={assumption}>{assumption}</p>)}
        <p>Findings: {decision.findings.length ? decision.findings.map((finding) => `${finding.code}: ${finding.message}`).join(' ') : 'None recorded'}.</p>
        <p>Modifications: {decision.modifications.length ? decision.modifications.map((modification) => `${modification.action} ${modification.proposalPointId} by ${modification.actor} at ${modification.at}`).join('; ') : 'None recorded'}.</p>
        <h3>Sealed decision</h3>
        <p>Decision {decision.decisionId}; proposal {decision.proposalId}. Input digest <code>{decision.inputDigest}</code>. Snapshot digest <code>{envelope.digest}</code>.</p>
        <p>Generated by {decision.generatedBy} at {decision.generatedAt}. Accepted by {decision.acceptedBy} at {decision.acceptedAt}, revision {decision.acceptedRevision}.</p>
        {stale.length > 0 && <div className="notice"><strong>Current/stale findings</strong>{stale.map((finding) => <p key={finding.code}>{finding.message}</p>)}</div>}
        <button className="box wide" onClick={close}>Close rationale</button>
      </div>
    </Modal>
  )
}
