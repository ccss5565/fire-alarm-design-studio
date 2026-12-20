import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import type {
  CatalogConfiguration,
  CatalogPackage,
  ConfigurationPin,
  EquipmentModel,
  Fact,
} from '../shared/catalog.ts'
import type { Project, Snapshot } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import { resolveV2Coverage } from '../shared/placement.ts'
import { activeScale } from '../shared/scales.ts'
import type { PlacementEquipmentIntent } from '../shared/placementEquipment.ts'
import {
  browseInstalledModels,
  panelOptions,
  type InstalledModelBrowserRow,
  type WizardEquipmentIntent,
} from '../shared/equipment.ts'
import {
  resolveAllowance,
  resolveDerivedCurrent,
  type DerivedCurrent,
  type ResolvedEquipmentGroup,
  type ResolverFinding,
} from '../shared/equipmentResolution.ts'
import type { StudioAllowance } from '../shared/studioAllowances.ts'
import type { WizardAcceptancePhase } from './acceptanceRecovery.ts'
import {
  acceptExistingWizard,
  acceptGeneratedWizard,
  createExistingDraft,
  existingScopeFindings,
  loadWizardCatalog,
  restoreExistingWizard,
  restoreGeneratedWizard,
  stageExistingWizard,
  stageGeneratedWizard,
  type PackageModelPin,
  type WizardStaging,
} from './equipmentWizardActions.ts'
import { loadPlacementPackages } from './placementActions.ts'
import type { PlacementGhost } from './Sheet.tsx'

type Entry = { package: CatalogPackage; model: EquipmentModel }
type Step = 'scope' | 'equipment' | 'configuration' | 'accept'

type Props = {
  project: Project
  advanced: boolean
  readOnly: boolean
  phase: WizardAcceptancePhase
  initialScope: 'existing' | 'generated'
  revision: number
  actor: string
  saving: boolean
  canDismiss: boolean
  accept: (
    project: Project,
    intent: WizardEquipmentIntent | PlacementEquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ) => Promise<boolean>
  onAccepted: (snapshot: Snapshot) => void
  dismiss: (acceptanceId: string) => Promise<boolean>
  onClose: () => void
  children: (props: {
    targetSelection: boolean
    targetIds: string[]
    toggleTarget: (id: string) => void
    ghosts: PlacementGhost[]
  }) => ReactNode
}

const modelKey = (pin: PackageModelPin) => [
  pin.package.packageId, pin.package.revision, pin.package.digest, pin.modelId, pin.modelRevision,
].join(':')
const entryPin = (entry: Entry): PackageModelPin => ({
  package: {
    packageId: entry.package.id,
    revision: entry.package.revision,
    digest: entry.package.digest,
  },
  modelId: entry.model.id,
  modelRevision: entry.model.revision,
})
const pinKey = (pin: ConfigurationPin) => `${pin.id}:${pin.revision}:${pin.digest}`
const value = (input: string | number | null) => input === null ? 'Unavailable' : String(input)

function sourceFor(pkg: CatalogPackage, fact: Fact | undefined) {
  if (!fact?.source) return undefined
  return pkg.sources.find((source) => source.id === fact.source!.documentId &&
    source.revision === fact.source!.revision && fact.source!.digest)
}

function locatorText(fact: Fact | undefined) {
  if (!fact?.locator) return 'No exact locator'
  const locator = fact.locator
  return [
    `Page ${locator.pageLabel}`,
    locator.section ? `section ${locator.section}` : '',
    locator.table ? `table ${locator.table}` : '',
    locator.row ? `row ${locator.row}` : '',
    locator.column ? `column ${locator.column}` : '',
    locator.note ? `position/note ${locator.note}` : '',
  ].filter(Boolean).join('; ')
}

function currentFact(model: EquipmentModel, configuration: CatalogConfiguration) {
  return configuration.facts.map((reference) => model.facts.find((fact) =>
    fact.id === reference.id && fact.revision === reference.revision)).find((fact) =>
    fact?.fieldPath === 'nacCurrent')
}

function configurationFacts(entry: Entry, configuration: CatalogConfiguration) {
  return configuration.facts.map((reference) => entry.model.facts.find((fact) =>
    fact.id === reference.id && fact.revision === reference.revision))
    .filter((fact): fact is Fact => !!fact)
}

function FactEvidence({ entry, fact }: { entry: Entry; fact: Fact }) {
  const source = sourceFor(entry.package, fact)
  return <article data-testid={`wizard-fact-${fact.id}`}>
    <strong>{fact.id}@{fact.revision}</strong> · {fact.fieldPath}: {value(fact.value)} {fact.unit ?? ''}.
    <br />Document {source?.documentNumber ?? 'Unavailable'} · revision/date {source?.revision ?? fact.source?.revision ?? 'Unavailable'} · {locatorText(fact)}.
    {fact.exceptions.length > 0 && <><br />Exceptions: {fact.exceptions.join(' ')}</>}
  </article>
}

function DerivedEvidence({ entry, derived }: {
  entry: Entry
  derived: DerivedCurrent | null
}) {
  if (!derived) return <p>{entry.model.manufacturer === 'Potter' && entry.model.model === 'HS-24WR'
    ? 'Derived: component evidence unavailable; no arithmetic result.'
    : 'Derived: Not used; the published combined NAC current is selected.'}</p>
  const components = derived.componentFacts.map((reference) => entry.model.facts.find((fact) =>
    fact.id === reference.id && fact.revision === reference.revision))
  return <p>Derived {derived.operation}: {components[0]?.value ?? 'Unavailable'} {components[0]?.unit ?? ''} + {components[1]?.value ?? 'Unavailable'} {components[1]?.unit ?? ''} = {derived.value} {derived.unit}.</p>
}

function AllowanceEvidence({ allowance }: { allowance: StudioAllowance | null }) {
  if (!allowance) return <p>Allowance: None; no Studio allowance applies to this configuration.</p>
  const scope = allowance.scope
  return <article data-testid={`wizard-allowance-${allowance.id}`}>
    <strong>Studio allowance {allowance.id}: {allowance.value} {allowance.unit}.</strong>
    <p>Scope: {scope.manufacturer} {scope.model}; {scope.waveform}; {scope.voltage}; {scope.candela} cd; {scope.pattern}; {scope.volume} volume; {scope.tones[0]} and {scope.tones[1]} tones.</p>
    <p>Reason: {allowance.reason}</p>
    <p>Provenance: {allowance.provenance}</p>
  </article>
}

function ConfigurationEvidence({ entry, configuration, resolved }: {
  entry: Entry
  configuration: CatalogConfiguration
  resolved?: Pick<ResolvedEquipmentGroup, 'derivedCurrent' | 'allowance'>
}) {
  const publishedCurrent = currentFact(entry.model, configuration)
  const referencedFacts = configurationFacts(entry, configuration)
  const coverageFacts = entry.model.facts.filter((fact) =>
    fact.fieldPath.startsWith('coverage.') &&
    fact.conditions?.candela === configuration.settings.candela &&
    fact.conditions?.mounting === configuration.supplementalConditions.mounting &&
    !referencedFacts.some((referenced) => referenced.id === fact.id && referenced.revision === fact.revision))
  const inspectionFindings: ResolverFinding[] = []
  const derived = resolved?.derivedCurrent ?? resolveDerivedCurrent(entry.model, configuration, inspectionFindings)
  const allowance = resolved ? resolved.allowance : resolveAllowance(entry.model, configuration, derived)
  return <div className="wizardEvidence">
    <p><strong>{entry.model.manufacturer} {entry.model.model}</strong> · model revision {entry.model.revision}; configuration {configuration.id} revision {configuration.revision}.</p>
    <p>Status: {configuration.completeness === 'complete' ? 'Complete configuration' : 'Evidence preview — inspection only; cannot Accept'}.</p>
    {referencedFacts.map((fact) => <FactEvidence key={`${fact.id}@${fact.revision}`} entry={entry} fact={fact} />)}
    {coverageFacts.length > 0
      ? <><p>Coverage evidence applies only to its exact configuration and Room shape; listed exceptions remain blocking limitations.</p>{coverageFacts.map((fact) => <FactEvidence key={`${fact.id}@${fact.revision}`} entry={entry} fact={fact} />)}</>
      : <p>Coverage: Unknown — no exact applicable coverage evidence; no placement count or coverage overlay is produced.</p>}
    <p>Published combined current: {publishedCurrent?.value ?? 'Unavailable'} {publishedCurrent?.unit ?? ''}{publishedCurrent ? ' per device' : '; component facts are shown separately'}.</p>
    <DerivedEvidence entry={entry} derived={derived} />
    <AllowanceEvidence allowance={allowance} />
    <p>Settings: candela {configuration.settings.candela ?? 'Unknown'}; tone {configuration.settings.tone ?? 'Unknown'}; synchronization {configuration.settings.sync ?? 'Unknown'}; waveform {configuration.settings.waveform ?? 'Unknown'}; mode {configuration.settings.mode ?? 'Unknown'}; voltage {configuration.settings.voltage ?? 'Unknown'}; volume {configuration.supplementalConditions.volume ?? 'Unknown'}; selector {configuration.supplementalConditions.selectorPosition ?? 'Unknown'}; switch positions {Object.entries(configuration.supplementalConditions.switchPositions ?? {}).map(([key, setting]) => `${key} ${setting}`).join(', ') || 'Unknown'}; mounting {configuration.supplementalConditions.mounting ?? 'Unknown'}.</p>
    {entry.model.lifecycle === 'synthetic-only' && <p role="note"><strong>SYNTHETIC ONLY — not manufacturer evidence and not for production use.</strong></p>}
  </div>
}

function PanelRatingEvidence({ entry, ratingOnly = false }: { entry: Entry; ratingOnly?: boolean }) {
  const facts = entry.model.facts.filter((fact) => !ratingOnly ||
    fact.fieldPath === 'perNacRatingA' || fact.fieldPath === 'sharedSupplyRatingA')
  return <section><h4>Panel fact evidence</h4>{facts.map((fact) =>
    <FactEvidence key={`${fact.id}@${fact.revision}`} entry={entry} fact={fact} />)}</section>
}

function FindingList({ findings }: { findings: ResolverFinding[] }) {
  const unique = [...new Map(findings.map((finding) => [`${finding.code}:${finding.message}`, finding])).values()]
  if (!unique.length) return <p>No blocking evidence findings.</p>
  return <div data-testid="wizard-findings">{unique.map((finding) => <div className="issue" key={`${finding.code}:${finding.message}`}>
    <strong>{finding.code}</strong><p>{finding.message}</p><small>{finding.blocking ? 'Blocking' : 'Review'}</small>
  </div>)}</div>
}

export function EquipmentWizard({
  project,
  advanced,
  readOnly,
  phase,
  initialScope,
  revision,
  actor,
  saving,
  canDismiss,
  accept,
  onAccepted,
  dismiss,
  onClose,
  children,
}: Props) {
  const [scopeKind, setScopeKind] = useState<'existing' | 'generated'>(initialScope)
  const [step, setStep] = useState<Step>('scope')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [routeId, setRouteId] = useState('')
  const [roomId, setRoomId] = useState('')
  const [packages, setPackages] = useState<CatalogPackage[]>([])
  const [rows, setRows] = useState<InstalledModelBrowserRow[]>([])
  const [panelKey, setPanelKey] = useState('')
  const [applianceKey, setApplianceKey] = useState('')
  const [configuration, setConfiguration] = useState<ConfigurationPin | null>(null)
  const [staged, setStaged] = useState<WizardStaging | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [scopeAttempted, setScopeAttempted] = useState(false)
  const generation = useRef(0)

  const allPanels: Entry[] = []
  const seenPanels = new Set<string>()
  for (const entry of [...panelOptions(packages), ...packages.flatMap((pkg) => pkg.models
    .filter((model) => model.deviceClass === 'panel').map((model) => ({ package: pkg, model })))]) {
    const key = modelKey(entryPin(entry))
    if (!seenPanels.has(key)) {
      seenPanels.add(key)
      allPanels.push(entry)
    }
  }
  const panel = allPanels.find((entry) => modelKey(entryPin(entry)) === panelKey)
  const applianceRow = rows.find((row) => modelKey({
    package: row.package,
    modelId: row.model.id,
    modelRevision: row.model.revision,
  }) === applianceKey)
  const appliance: Entry | undefined = applianceRow ? {
    package: packages.find((pkg) => pkg.id === applianceRow.package.packageId &&
      pkg.revision === applianceRow.package.revision && pkg.digest === applianceRow.package.digest)!,
    model: applianceRow.model,
  } : undefined
  const selectedConfiguration = appliance?.model.configurations?.find((item) =>
    configuration && pinKey(item) === pinKey(configuration))
  const selectedDevices = project.floors.flatMap((floor) => floor.devices)
    .filter((device) => selectedIds.includes(device.id))
  const routeChoices = project.floors.flatMap((floor) => floor.routes
    .filter((route) => route.kind === 'NAC' || route.kind === 'SLC')
    .map((route) => ({ floor, route })))
  const rooms = project.floors.flatMap((floor) => floor.routes
    .filter((route) => route.kind === 'Room').map((route) => ({ floor, route })))
  const selectedRoom = rooms.find(({ route }) => route.id === roomId)
  const generatedRoutes = routeChoices.filter(({ floor, route }) =>
    route.kind === 'NAC' && !!selectedRoom && floor.id === selectedRoom.floor.id)
  const generatedScopeProblems: ResolverFinding[] = [
    ...(!roomId ? [{ code: 'room-required', message: 'Choose one existing Room.', blocking: true }] : []),
    ...(!routeId ? [{ code: 'route-required', message: 'Choose one same-floor NAC route.', blocking: true }] : []),
    ...(roomId && routeId && !generatedRoutes.some(({ route }) => route.id === routeId)
      ? [{ code: 'generated-route-mismatch', message: 'Choose a NAC route on the same floor as the Room.', blocking: true }] : []),
  ]
  const scopeProblems = existingScopeFindings(project, selectedIds, routeId)

  function clearDerived() {
    generation.current += 1
    setStaged(null)
    setError('')
    setBusy(false)
  }

  function close() {
    if (!busy && canDismiss) onClose()
  }

  useEffect(() => {
    let active = true
    void loadWizardCatalog().then((loaded) => {
      if (active) setPackages(loaded)
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Installed catalog packages are unavailable.')
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setRows([])
    if (!panel) return () => { active = false }
    void browseInstalledModels(packages, panel.model, 'NAC').then((loaded) => {
      if (active) setRows(loaded)
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Installed equipment models are unavailable.')
    })
    return () => { active = false }
  }, [panelKey])

  useEffect(() => {
    clearDerived()
  }, [project])

  useEffect(() => {
    if (!packages.length) return
    let active = true
    const token = generation.current
    const restore = initialScope === 'generated' ? restoreGeneratedWizard : restoreExistingWizard
    void restore({ project, revision, packages }).then((result) => {
      if (!active || !result || generation.current !== token) return
      setScopeKind(result.staging.restored!)
      setSelectedIds(result.deviceIds)
      setRouteId(result.routeId)
      setRoomId(result.roomId ?? '')
      setPanelKey(modelKey(result.panel))
      setApplianceKey(modelKey(result.appliance))
      setConfiguration(result.configuration)
      setStaged(result.staging)
      setStep('accept')
    }).catch((cause) => {
      if (active && generation.current === token) {
        setError(cause instanceof Error ? cause.message : 'Persisted Equipment inspection could not be restored.')
      }
    })
    return () => { active = false }
  }, [packages, revision, initialScope])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [busy, canDismiss, onClose])

  function chooseScope(kind: 'existing' | 'generated') {
    if (busy) return
    setScopeKind(kind)
    setSelectedIds([])
    setRouteId('')
    setRoomId('')
    setScopeAttempted(false)
    setStep('scope')
    clearDerived()
  }

  function toggleTarget(id: string) {
    if (busy) return
    setSelectedIds((current) => current.includes(id)
      ? current.filter((candidate) => candidate !== id)
      : [...current, id])
    setScopeAttempted(false)
    clearDerived()
  }

  function continueScope() {
    setScopeAttempted(true)
    if (scopeKind === 'generated' ? generatedScopeProblems.length : scopeProblems.length) return
    clearDerived()
    setStep('equipment')
  }

  async function review() {
    if (!panel || !appliance || !selectedConfiguration || busy) return
    const problems = scopeKind === 'existing'
      ? existingScopeFindings(project, selectedIds, routeId)
      : generatedScopeProblems
    if (problems.length || (scopeKind === 'generated' && !selectedRoom)) {
      setStep('scope')
      setScopeAttempted(true)
      return
    }
    setBusy(true)
    setError('')
    setStaged(null)
    const token = ++generation.current
    try {
      const configuration = {
        id: selectedConfiguration.id,
        revision: selectedConfiguration.revision,
        digest: selectedConfiguration.digest,
      }
      let result: WizardStaging
      if (scopeKind === 'generated') {
        const mounting = selectedConfiguration.supplementalConditions.mounting
        const operation = mounting === 'wall' || mounting === 'synthetic-wall'
          ? 'wall-strobe-coverage'
          : mounting === 'ceiling' || mounting === 'synthetic-ceiling'
            ? 'ceiling-strobe-coverage'
            : null
        if (!operation) throw new Error('Generated v2 placement requires exact wall or ceiling mounting evidence.')
        const engineering = project.engineering as Engineering | undefined
        const placementPackages = await loadPlacementPackages(operation)
        const pinned = placementPackages.filter((evidence) =>
          engineering?.rulePackages.some((candidate) =>
            candidate.packageId === evidence.package.id && candidate.revision === evidence.package.revision &&
            candidate.digest === evidence.package.digest))
        if (pinned.length !== 1) {
          throw new Error('Generated placement requires exactly one matching reviewed rule package pinned in this project. No real equipment is enabled by incomplete evidence.')
        }
        result = await stageGeneratedWizard({
          project, baseRevision: revision, roomId, routeId,
          panel: entryPin(panel), appliance: entryPin(appliance), configuration,
          packages, evidence: pinned[0], actor,
        })
      } else {
        const nextDraft = await createExistingDraft({
          baseRevision: revision, project, deviceIds: selectedIds, routeId,
          panel: entryPin(panel), appliance: entryPin(appliance), configuration,
        })
        result = await stageExistingWizard({ project, draft: nextDraft, packages, actor })
      }
      if (generation.current !== token) return
      setStaged(result)
      setStep('accept')
    } catch (cause) {
      if (generation.current === token) setError(cause instanceof Error ? cause.message : 'Equipment preview could not be staged.')
    } finally {
      if (generation.current === token) setBusy(false)
    }
  }

  async function acceptStaged(reconcile = false) {
    if (!staged || !staged.draft || !staged.acceptable || readOnly || busy || staged.baseProject !== project ||
        (!reconcile && (saving || phase !== 'idle')) || (reconcile && phase !== 'outcome-unknown')) return
    setBusy(true)
    setError('')
    try {
      const snapshot = staged.placement
        ? await acceptGeneratedWizard({ staging: staged, packages, actor, accept, reconcile })
        : await acceptExistingWizard({ staging: staged, packages, actor, accept, reconcile })
      if (snapshot) {
        if (!await dismiss(staged.draft!.acceptanceId)) {
          setError('Acceptance committed, but its local recovery record could not be dismissed. Preserve this window and reload to reconcile the retained acceptance.')
          return
        }
        onAccepted(snapshot)
      } else setError('Reconciliation found no committed acceptance. The unchanged draft is ready for a separate explicit Accept.')
    } catch (cause) {
      setError((cause instanceof Error ? cause.message : 'Equipment Accept failed.') +
        ' The staged candidate remains open; no automatic retry was attempted.')
    } finally {
      setBusy(false)
    }
  }

  const generatedProposal = staged?.placement?.proposal
  const generatedCoverage = generatedProposal ? resolveV2Coverage({
    configuration: generatedProposal.resolvedConfiguration.content.configuration,
    facts: generatedProposal.resolvedConfiguration.content.facts,
    geometry: generatedProposal.geometry,
  }) : null
  const generatedFloor = generatedProposal
    ? project.floors.find((floor) => floor.id === generatedProposal.floorId)
    : undefined
  const generatedScale = generatedFloor && selectedRoom
    ? activeScale(generatedFloor, [...selectedRoom.route.points, selectedRoom.route.points[0]])
    : null
  const generatedPxPerFoot = generatedScale
    ? Math.hypot(generatedScale.b.x - generatedScale.a.x, generatedScale.b.y - generatedScale.a.y) / generatedScale.feet
    : 0
  const generatedSideFt = generatedCoverage ? Number(generatedCoverage.sideFt) : 0
  const ghosts: PlacementGhost[] = generatedProposal?.outputs.points.map((point) => ({
    proposalPointId: point.proposalPointId,
    plan: { x: Number(point.plan.x), y: Number(point.plan.y) },
    kind: generatedProposal.family ?? 'HS',
    ...(generatedCoverage && generatedSideFt > 0 && generatedPxPerFoot > 0 ? {
      coverage: {
        sqFt: generatedCoverage.value,
        unit: generatedCoverage.unit,
        x: Number(point.plan.x) - generatedSideFt * generatedPxPerFoot / 2,
        y: Number(point.plan.y) - generatedSideFt * generatedPxPerFoot / 2,
        width: generatedSideFt * generatedPxPerFoot,
        height: generatedSideFt * generatedPxPerFoot,
      },
    } : {}),
  })) ?? []
  const currentNumber = step === 'scope' ? 1 : step === 'equipment' ? 2 : step === 'configuration' ? 3 : 5
  return <>
    {children({ targetSelection: scopeKind === 'existing' && step === 'scope', targetIds: selectedIds, toggleTarget, ghosts })}
    <section className="placementPanel equipmentWizard" data-testid="equipment-wizard" role="dialog" aria-label="Guided equipment wizard">
    <header>
      <div><h2>Guided equipment</h2><small>One local staging draft · unverified design</small></div>
      <button aria-label="Close wizard" disabled={busy || !canDismiss} onClick={close}><X /></button>
    </header>
    <div className="placementScroll">
      <ol className="wizardSteps" aria-label="Wizard progress">
        {['Scope / route', 'Equipment', 'Configuration', 'Review', 'Accept'].map((label, index) =>
          <li key={label} aria-current={index + 1 === currentNumber ? 'step' : undefined}>{index + 1}. {label}</li>)}
      </ol>
      <p className="notice">Opening, target selection, configuration and arithmetic previews do not write the project or an interrupted draft. Accept uses one strict reconciled transaction.</p>
      {readOnly && <p className="notice" role="status">Read-only inspection. Equipment and route evidence remain available; Accept is unavailable.</p>}
      {error && <div className="error" role="alert"><TriangleAlert />{error}</div>}

      {step === 'scope' && <section>
        <h3>1. Scope / route</h3>
        <div className="row">
          <button className="box" aria-pressed={scopeKind === 'existing'} disabled={busy} onClick={() => chooseScope('existing')}>Existing devices</button>
          <button className="box" aria-pressed={scopeKind === 'generated'} disabled={busy} onClick={() => chooseScope('generated')}>Generated Room</button>
        </div>
        {scopeKind === 'generated' ? <>
          <p className="notice">Generated placement requires a confirmed Room, one exact existing NAC, a complete sealed strobe configuration, and one matching reviewed rule package. Preview writes nothing; combined Accept creates one revision.</p>
          <label>Room<select aria-label="Generated Room scope" value={roomId} disabled={busy} onChange={(event) => {
            setRoomId(event.target.value)
            setRouteId('')
            setScopeAttempted(false)
            clearDerived()
          }}>
            <option value="">Choose an existing Room</option>
            {rooms.map(({ floor, route }) => <option key={route.id} value={route.id}>{floor.name} · {route.label}</option>)}
          </select></label>
          <label>NAC route<select aria-label="Generated NAC route" value={routeId} disabled={!roomId || busy} onChange={(event) => {
            setRouteId(event.target.value)
            setScopeAttempted(false)
            clearDerived()
          }}>
            <option value="">Choose one same-floor NAC route</option>
            {generatedRoutes.map(({ floor, route }) => <option key={route.id} value={route.id}>{floor.name} · {route.label}</option>)}
          </select></label>
          {scopeAttempted && <FindingList findings={generatedScopeProblems} />}
          <button className="primary wide" disabled={!roomId || !routeId || busy} onClick={continueScope}>Continue to equipment</button>
        </> : <>
          <p>{selectedIds.length} selected target{selectedIds.length === 1 ? '' : 's'}. Use these checkboxes or focus/toggle the same devices on the drawing. This does not alter legacy single-selection inspector state.</p>
          <fieldset disabled={busy} className="wizardTargets">
            <legend>Explicit existing targets</legend>
            {project.floors.flatMap((floor) => floor.devices.map((device) => <label className="check" key={device.id}>
              <input type="checkbox" aria-label={`Target ${device.label}`} checked={selectedIds.includes(device.id)} onChange={() => toggleTarget(device.id)} />
              {floor.name} · {device.label} · {device.kind} · NAC {device.load?.nac ? routeChoices.find(({ route }) => route.id === device.load!.nac)?.route.label ?? 'missing' : 'unassigned'}
            </label>))}
          </fieldset>
          <label>NAC route<select aria-label="NAC route" value={routeId} disabled={busy} onChange={(event) => { setRouteId(event.target.value); setScopeAttempted(false); clearDerived() }}>
            <option value="">Choose one existing NAC route</option>
            {routeChoices.map(({ floor, route }) => <option key={route.id} value={route.id}>{floor.name} · {route.label} · {route.kind}</option>)}
          </select></label>
          {scopeAttempted && <FindingList findings={scopeProblems} />}
          <button className="primary wide" disabled={!selectedIds.length || !routeId || busy} onClick={continueScope}>Continue to equipment</button>
        </>}
      </section>}

      {step === 'equipment' && <section>
        <h3>2. Equipment</h3>
        <p>Scope: {scopeKind === 'existing'
          ? selectedDevices.map((device) => device.label).join(', ')
          : rooms.find(({ route }) => route.id === roomId)?.route.label} · {routeChoices.find(({ route }) => route.id === routeId)?.route.label}.</p>
        <label>Panel model<select aria-label="Panel model" value={panelKey} disabled={busy} onChange={(event) => {
          setPanelKey(event.target.value)
          setApplianceKey('')
          setConfiguration(null)
          clearDerived()
        }}>
          <option value="">Choose an exact installed panel model</option>
          {allPanels.map((entry) => <option key={modelKey(entryPin(entry))} value={modelKey(entryPin(entry))}>{entry.model.manufacturer} {entry.model.model} · revision {entry.model.revision} · {entry.package.id}</option>)}
        </select></label>
        {panel && <>
          <PanelRatingEvidence entry={panel} />
          <label>Appliance model<select aria-label="Appliance model" value={applianceKey} disabled={busy} onChange={(event) => {
            setApplianceKey(event.target.value)
            setConfiguration(null)
            clearDerived()
          }}>
            <option value="">Choose an exact appliance model</option>
            {rows.map((row) => <option key={modelKey({ package: row.package, modelId: row.model.id, modelRevision: row.model.revision })} value={modelKey({ package: row.package, modelId: row.model.id, modelRevision: row.model.revision })}>{row.model.manufacturer} {row.model.model} · revision {row.model.revision} · {row.evidenceState}</option>)}
          </select></label>
          {!rows.length && <p>Loading exact installed appliance models…</p>}
          {applianceRow && <>
            <p>Evidence state: {applianceRow.evidenceState}. Compatibility before exact configuration: {applianceRow.compatibility.state}.</p>
            <FindingList findings={applianceRow.findings} />
          </>}
        </>}
        <div className="row">
          <button className="box" onClick={() => { clearDerived(); setStep('scope') }}>Back to scope</button>
          <button className="primary" disabled={!panel || !appliance || busy} onClick={() => { clearDerived(); setStep('configuration') }}>Continue to configuration</button>
        </div>
      </section>}

      {step === 'configuration' && appliance && <section>
        <h3>3. Configuration</h3>
        <p>Choose one sealed configuration tuple. Independent setting dropdowns and unsupported cross-products are deliberately not offered.</p>
        {appliance.model.configurations?.map((item) => <div className="wizardConfiguration" key={pinKey(item)}>
          <ConfigurationEvidence entry={appliance} configuration={item} />
          <button className={configuration && pinKey(configuration) === pinKey(item) ? 'primary wide' : 'box wide'} onClick={() => {
            setConfiguration({ id: item.id, revision: item.revision, digest: item.digest })
            clearDerived()
          }}>Use {appliance.model.model}{appliance.model.model.endsWith(item.settings.candela ?? '') ? '' : ` ${item.settings.candela}`} cd</button>
        </div>)}
        {selectedConfiguration && advanced && <pre>{JSON.stringify(selectedConfiguration, null, 2)}</pre>}
        <div className="row">
          <button className="box" onClick={() => { clearDerived(); setStep('equipment') }}>Back to equipment</button>
          <button className="primary" disabled={!selectedConfiguration || !['complete', 'evidence-preview'].includes(selectedConfiguration.completeness) || busy} onClick={() => void review()}>{busy ? 'Staging…' : 'Review equipment'}</button>
        </div>
      </section>}

      {step === 'accept' && staged && appliance && selectedConfiguration && <section data-testid="wizard-review">
        <h3>4. Review</h3>
        <ConfigurationEvidence entry={appliance} configuration={selectedConfiguration} resolved={staged.groupEvidence} />
        <p>Compatibility: <strong>{staged.groupEvidence.compatibility.state}</strong>. {staged.groupEvidence.compatibility.state === 'compatible' ? 'Exact panel/appliance assertion resolved.' : 'Accept is blocked until exact compatible evidence resolves.'}</p>
        <h4>Current and route arithmetic</h4>
        {staged.draft?.scope.kind === 'existing' || staged.restored === 'existing' ? (staged.draft?.scope.kind === 'existing' ? staged.draft.scope.deviceIds : selectedIds).map((id) => {
          const device = project.floors.flatMap((floor) => floor.devices).find((candidate) => candidate.id === id)
          return <p key={id}>{device?.label ?? id}: Published {staged.groupEvidence.mappings.find((mapping) => mapping.path === 'nacMa')?.fact.value ?? 'Unavailable'} {staged.groupEvidence.mappings.find((mapping) => mapping.path === 'nacMa')?.fact.unit ?? ''}.</p>
        }) : staged.placement && <>
          <p>{Number(staged.placement.proposal.geometry.lengthU) * Number(staged.placement.proposal.geometry.lengthV)} sq ft ÷ {generatedCoverage?.value ?? 'Unavailable'} sq ft = {staged.placement.proposal.outputs.count} generated devices.</p>
          {staged.placement.proposal.outputs.points.map((point, index) => <p key={point.proposalPointId}>
            Generated {staged.placement!.proposal.family ?? 'HS'}-{String(index + 1).padStart(2, '0')} at plan {point.plan.x}, {point.plan.y}: Published {staged.groupEvidence.mappings.find((mapping) => mapping.path === 'nacMa')?.fact.value ?? 'Unavailable'} {staged.groupEvidence.mappings.find((mapping) => mapping.path === 'nacMa')?.fact.unit ?? ''}.
          </p>)}
        </>}
        {panel && <PanelRatingEvidence entry={panel} ratingOnly />}
        <p><strong>{staged.placement ? 'Generated subtotal' : staged.route.selectedDeviceContributionLabel}: {value(staged.route.selectedDeviceContributionMa)} mA.</strong> {staged.placement ? 'This subtotal covers only the proposed generated devices.' : 'This partial subtotal covers only the explicit targets.'}</p>
        <p><strong>Full route: {value(staged.route.fullRoute?.load.used ?? null)} mA.</strong> Unselected existing route members remain included.</p>
        <p>Full-route loop {value(staged.route.fullRoute?.loop ?? null)} Ω; drop {value(staged.route.fullRoute?.drop ?? null)} V; end {value(staged.route.fullRoute?.end ?? null)} V; margin {value(staged.route.fullRoute?.margin ?? null)} V.</p>
        <p>Per-NAC: {staged.route.perNac.state}; used {value(staged.route.perNac.usedA)} A; rating {value(staged.route.perNac.ratingA)} A; reserve {value(staged.route.perNac.reserveA)} A; remaining {value(staged.route.perNac.remainingA)} A.</p>
        <p>Shared supply: {staged.route.sharedSupply.state}; used {value(staged.route.sharedSupply.usedA)} A; rating {value(staged.route.sharedSupply.ratingA)} A; remaining {value(staged.route.sharedSupply.remainingA)} A.</p>
        <FindingList findings={staged.findings} />
        {advanced && <div className="wizardAdvanced">
          <h4>Exact tuples, mappings and assertions</h4>
          <pre>{JSON.stringify({
            configuration: selectedConfiguration,
            mappings: staged.groupEvidence.mappings,
            assertions: staged.groupEvidence.assertions,
            panel: staged.draft?.panel ?? staged.candidate.panel,
            appliance: staged.draft?.appliance ?? {
              package: staged.candidate.groups[0].package,
              modelId: staged.candidate.groups[0].modelId,
              modelRevision: staged.candidate.groups[0].modelRevision,
            },
            route: staged.draft?.scope ?? staged.candidate.route,
          }, null, 2)}</pre>
          <p>Package digest <code>{appliance.package.digest}</code></p>
          <p>Resolved group digest <code>{staged.groupEvidence.digest}</code></p>
          {staged.placement && <>
            <p>Generated device IDs <code>{staged.placement.deviceIds.join(', ')}</code></p>
            <p>Decision ID <code>{staged.placement.decisionId}</code></p>
            <p>Sealed configuration digest <code>{staged.placement.proposal.resolvedConfiguration.digest}</code></p>
          </>}
        </div>}
        {staged.placement && <p>Placement proposal digest <code data-testid="wizard-placement-proposal-digest">{staged.placement.proposal.inputDigest}</code></p>}
        <p>Candidate digest <code data-testid="wizard-candidate-digest">{staged.candidateDigest}</code></p>
        {staged.restored ? <>
          <p><strong>{staged.restored === 'generated'
            ? 'Persisted generated placement inspection — no new acceptance or draft was created.'
            : 'Persisted Equipment inspection — no new acceptance or draft was created.'}</strong></p>
          <p>Source selection identities: <code data-testid="wizard-restored-selections">{staged.selectionIdentities.map((identity) => identity.selectionId).join(', ')}</code>.</p>
          <p>Recalculated from the current project and retained exact evidence. Choose Back to equipment to stage an explicit new action.</p>
        </> : staged.draft && <p>Acceptance {staged.draft.acceptanceId}; base revision {staged.draft.baseRevision}; candidate timestamp {staged.draft.candidateTimestamp}.</p>}
        <h3>5. Accept</h3>
        <p>{staged.placement
          ? 'Accept adds the reviewed generated devices, explicit NAC assignments, resolved Equipment loads and selections, and exactly one sealed v2 placement decision in one transaction. It preserves existing design properties, routes, and calculation runs.'
          : 'Accept applies only resolved Equipment loads and sealed selections. It preserves design properties and routes and creates no placement decision or calculation run.'}</p>
        {staged.baseProject !== project && <p role="alert">The project changed after staging. Restage from the current saved revision.</p>}
        <div className="row">
          <button className="box" disabled={busy || phase !== 'idle'} onClick={() => { clearDerived(); setStep('equipment') }}>Back to equipment</button>
          {!readOnly && staged.draft && phase === 'outcome-unknown' && <button className="primary" disabled={busy} onClick={() => void acceptStaged(true)}>{busy ? 'Reconciling…' : 'Reconcile acceptance'}</button>}
          {!readOnly && staged.draft && phase !== 'outcome-unknown' && <button className="primary" disabled={!staged.acceptable || saving || busy || phase !== 'idle' || staged.baseProject !== project} onClick={() => void acceptStaged()}>{busy ? 'Accepting…' : staged.placement ? 'Accept placement + equipment' : 'Accept equipment'}</button>}
        </div>
      </section>}

      <div className="row wizardCloseControls">
        {step === 'scope'
          ? <button className="box wide" disabled={busy || !canDismiss} onClick={close}>Cancel wizard</button>
          : <button className="box wide" disabled={busy || !canDismiss} onClick={close}>Reject wizard</button>}
      </div>
    </div>
    </section>
  </>
}
