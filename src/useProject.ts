import { useState, useRef, useEffect } from 'react'
import { type Snapshot, type Project, projectSchema } from '../shared/design.ts'
import { useEditorLease } from './useEditorLease.ts'
import { useGenerationInspection } from './CommittedGeneration.tsx'
import { api, LeaseLost, save } from './ui.tsx'
import type { PackageComparison } from '../shared/upgrades.ts'
import type { PlacementProposal } from '../shared/placement.ts'
import type { PlacementAcceptanceIntent } from '../shared/placementDecisions.ts'
import {
  loadCommittedAcceptance,
  queryAcceptance,
  WizardAcceptanceController,
  type WizardAcceptancePhase,
  type WizardIntent,
} from './acceptanceRecovery.ts'
import {
  createWizardRecoveryWriter,
  disposeWizardRecoveryWriter,
  loadWizardRecovery,
  saveWizardRecovery,
  type WizardRecoveryWriter,
} from './wizardRecoveryStore.ts'

export type WizardRecoveryState = 'loading' | 'ready' | 'unavailable'

export function useProject(snapshot: Snapshot, dirty: (value: boolean) => void, accountId: string) {
  const [project, set] = useState(snapshot.project)
  const [stored, setStored] = useState(snapshot.project)
  const inspection = useGenerationInspection(stored)
  const [recovering, setRecovering] = useState(false)
  const [, refreshRecovery] = useState(0)
  const [wizardRecoveryState, setWizardRecoveryState] = useState<WizardRecoveryState>('loading')
  const wizard = useRef<WizardAcceptanceController | null>(null)
  const recoveryWriter = useRef<WizardRecoveryWriter | null>(null)
  const recoveryWriterIdentity = useRef('')
  const writerIdentity = JSON.stringify([accountId, snapshot.project.id])
  let persistenceWriter = recoveryWriter.current
  if (!persistenceWriter || recoveryWriterIdentity.current !== writerIdentity) {
    if (persistenceWriter) void disposeWizardRecoveryWriter(persistenceWriter)
    persistenceWriter = createWizardRecoveryWriter(accountId, snapshot.project.id)
    recoveryWriter.current = persistenceWriter
    recoveryWriterIdentity.current = writerIdentity
  }
  const activePersistenceWriter: WizardRecoveryWriter = persistenceWriter
  async function persistWizardAcceptance() {
    try {
      if (!wizard.current) throw new Error('Wizard recovery is not initialized.')
      await saveWizardRecovery(accountId, snapshot.project.id, wizard.current.serialize(), activePersistenceWriter)
    } catch (cause) {
      if (recoveryWriter.current === activePersistenceWriter) setWizardRecoveryState('unavailable')
      throw cause
    }
  }
  if (!wizard.current) {
    wizard.current = WizardAcceptanceController.integrityBlocked(
      'Wizard recovery is still loading.',
      (phase) => setWizardPhase(phase),
      persistWizardAcceptance,
    )
  }
  const wizardAcceptance = wizard.current
  const [wizardPhase, setWizardPhase] = useState<WizardAcceptancePhase>(wizardAcceptance.phase)
  const [error, setError] = useState('')
  const [upgradeFailed, setUpgradeFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(snapshot.revision)
  const [savedAt, setSavedAt] = useState(Date.now())
  const [past, setPast] = useState<Project[]>([])
  const [future, setFuture] = useState<Project[]>([])
  const lease = useEditorLease(snapshot.project.id, snapshot.revision)
  const [pending, offer] = useState(snapshot.interrupted)
  const recoveryReady = wizardRecoveryState === 'ready' && !inspection?.blocked
  const recovery = wizardAcceptance.generationRecovery
  const wizardRetained = wizardAcceptance.hasRecovery
  const readOnly = recovering || !!recovery || lease.access !== 'editing' || !!pending || wizardPhase !== 'idle' || !recoveryReady
  useEffect(() => {
    let active = true
    async function restore() {
      try {
        const serialized = await loadWizardRecovery(accountId, snapshot.project.id)
        if (!active) return
        const restored = serialized
          ? WizardAcceptanceController.rehydrate(
              serialized,
              (phase) => setWizardPhase(phase),
              persistWizardAcceptance,
            )
          : new WizardAcceptanceController((phase) => setWizardPhase(phase), persistWizardAcceptance)
        wizard.current = restored
        setWizardPhase(restored.phase)
        setError('')
        setWizardRecoveryState('ready')
      } catch (cause) {
        if (!active) return
        const detail = cause instanceof Error ? cause.message : 'Preserve the project and diagnose the retained state.'
        const message = detail.includes('Reload recovery unavailable')
          ? detail
          : `Retained wizard recovery is invalid or corrupt. ${detail} Reload recovery unavailable; do not reload this project.`
        wizard.current = WizardAcceptanceController.integrityBlocked(
          message,
          (phase) => setWizardPhase(phase),
          persistWizardAcceptance,
        )
        setWizardPhase('outcome-unknown')
        setError(message)
        setWizardRecoveryState('unavailable')
      }
    }
    void restore()
    return () => {
      active = false
      void disposeWizardRecoveryWriter(activePersistenceWriter)
    }
  }, [snapshot.project.id, accountId])
  const sequence = useRef(0)
  async function resolveDraft(apply: boolean) {
    if (!pending || !recoveryReady || recovering || !lease.canEdit()) return
    if (apply && (wizardAcceptance.locked || recovery)) return
    if (apply) {
      if (pending.revision !== rev) return
      setPast([project])
      set(pending.project)
    } else {
      try {
        const r = await fetch('/api/v1/projects/' + project.id + '/draft', {
          method: 'DELETE',
          headers: { 'x-studio-editor': lease.editor },
        })
        if (!r.ok) throw Error()
      } catch {
        alert('Could not discard the pending edit. Check editing access.')
        return
      }
    }
    offer(undefined)
  }
  const changed = project !== stored
  const blocked = useRef(false)
  const atomic = useRef(false)
  const [atomicSave, setAtomicSave] = useState(false)
  useEffect(() => {
    const wizardActive = !recoveryReady || wizardPhase !== 'idle' || wizardRetained
    dirty(changed || saving || wizardActive)
    if (!changed && !saving && !wizardActive) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [changed, saving, wizardPhase, wizardRetained, recoveryReady, dirty])
  useEffect(() => {
    if (readOnly || !changed || saving || error) return
    // Recovery is best effort. An independent revision check protects newer saves.
    const controller = new AbortController()
    void fetch('/api/v1/projects/' + project.id + '/draft', {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-studio-editor': lease.editor,
        'x-studio-sequence': String(++sequence.current),
      },
      body: JSON.stringify({ project, revision: rev }),
      signal: controller.signal,
    }).catch(() => {})
    const t = setTimeout(async () => {
      if (blocked.current || wizardAcceptance.locked || !lease.canEdit()) return
      blocked.current = true
      setSaving(true)
      try {
        const result = await save(project, rev, lease.editor)
        setRev(result.revision)
        setStored(project)
        setSavedAt(Date.now())
      } catch (e) {
        if (e instanceof LeaseLost) return lease.lost()
        setError(e instanceof Error ? e.message : 'Save failed. Export a backup.')
      } finally {
        blocked.current = false
        setSaving(false)
      }
    }, 280)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [project, rev, changed, error, saving, readOnly])
  function edit(next: Project) {
    if (upgradeFailed) {
      alert('The upgrade was not saved. Undo it before editing or staging a fresh comparison.')
      return false
    }
    if (readOnly || atomicSave || atomic.current || wizardAcceptance.locked || !recoveryReady || pending || !lease.canEdit()) return false
    if (!projectSchema.safeParse(next).success) {
      alert('Invalid change. Check names, coordinates and project limits.')
      return false
    }
    setPast([...past.slice(-39), project])
    setFuture([])
    set(next)
    return true
  }
  function undo() {
    if (readOnly || atomicSave || atomic.current || wizardAcceptance.locked || !recoveryReady || !lease.canEdit() || !past.length) return
    setUpgradeFailed(false)
    setError('')
    setFuture([project, ...future])
    set(past.at(-1)!)
    setPast(past.slice(0, -1))
  }
  function redo() {
    if (readOnly || atomicSave || atomic.current || wizardAcceptance.locked || !recoveryReady || upgradeFailed || !lease.canEdit() || !future.length) return
    setPast([...past, project])
    set(future[0])
    setFuture(future.slice(1))
  }
  function reportWizardError(message: string, outcomeUnknown: boolean) {
    setError(outcomeUnknown
      ? `${message} Acceptance outcome is unknown; reconcile the retained draft before editing or restaging.`
      : message)
  }
  function finishWizardRecovery(action: boolean): boolean {
    if (action) void wizardAcceptance.flushRecovery(reportWizardError).catch(() => {})
    return action
  }
  async function finishWizardRecoveryBeforeClose(action: boolean): Promise<boolean> {
    if (!action) return false
    try {
      await wizardAcceptance.flushRecovery(reportWizardError)
      return true
    } catch {
      return false
    }
  }
  async function acceptWizard(
    next: Project,
    intent: WizardIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ): Promise<boolean> {
    if (!recoveryReady) throw new Error('Wizard recovery is not ready. Preserve this window and do not reload.')
    try {
      const accepted = await wizardAcceptance.accept(next, intent, {
        before: project,
        revision: rev,
        clean: !changed,
        leaseCurrent: lease.canEdit(),
        available: recoveryReady && !pending && !upgradeFailed && !blocked.current && !atomic.current,
        onSuccess: (accepted) => {
          setPast([...past.slice(-39), project])
          setFuture([])
          set(accepted.project)
          setStored(accepted.project)
          setRev(accepted.revision)
          setSavedAt(Date.now())
          setError('')
          setUpgradeFailed(false)
          onAccepted?.(accepted)
        },
        onError: reportWizardError,
      }, {
        query: queryAcceptance,
        load: loadCommittedAcceptance,
        save: (candidate, command, revision) => save(candidate, revision, lease.editor, command),
      })
      if (intent.kind === 'generation' && accepted) {
        if (!await finishWizardRecoveryBeforeClose(wizardAcceptance.dismiss(intent.acceptanceId))) return false
        setError('')
        refreshRecovery(value => value + 1)
      }
      return accepted
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      throw cause
    }
  }
  async function recoverGeneration(discard = false) {
    if (!recovery || recovering || !recoveryReady || wizardPhase === 'pending') return false
    setRecovering(true)
    try {
      if (discard) {
        const cleared = await finishWizardRecoveryBeforeClose(wizardAcceptance.discard(recovery.intent.acceptanceId))
        if (cleared) setError('')
        return cleared
      }
      // After a restart the open project can already be the committed revision.
      // Restore its actual prior snapshot for Undo without applying generation again.
      let previous: Snapshot | undefined
      if (rev === recovery.intent.baseRevision + 1) {
        const base = await api('/' + project.id + '/' + recovery.intent.baseRevision)
        if (base.revision !== recovery.intent.baseRevision || base.project.id !== project.id) {
          throw new Error('The original generation revision could not be verified.')
        }
        previous = { ...base, project: projectSchema.parse(base.project) }
      }
      const accepted = await acceptWizard(recovery.next, recovery.intent)
      if (accepted && previous) {
        setPast([previous.project])
        setFuture([])
      }
      return accepted
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reconcile the saved plan.')
      return false
    } finally {
      setRecovering(false)
    }
  }

  async function acceptUpgrade(next: Project, comparison: PackageComparison) {
    if (readOnly || !recoveryReady || pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
      throw Error('Save the current project and resolve editing access before accepting an upgrade.')
    }
    if (comparison.projectRevision !== rev || !projectSchema.safeParse(next).success) {
      throw Error('This comparison is no longer valid. Stage it against the current saved revision.')
    }
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    setUpgradeFailed(false)
    setPast([...past.slice(-39), project])
    setFuture([])
    set(next)
    try {
      const result = await save(next, rev, lease.editor, {
        kind: comparison.kind,
        packageId: comparison.packageId,
        fromRevision: comparison.oldPin.revision,
        toRevision: comparison.newPin.revision,
        fromDigest: comparison.oldPin.digest,
        toDigest: comparison.newPin.digest,
      })
      setRev(result.revision)
      setStored(next)
      setSavedAt(Date.now())
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setUpgradeFailed(true)
      setError(cause instanceof Error ? cause.message : 'Upgrade save failed. Export a backup.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
  async function acceptPlacement(
    next: Project,
    proposal: PlacementProposal,
    intent: PlacementAcceptanceIntent,
  ): Promise<boolean> {
    if (readOnly || !recoveryReady || pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
      throw new Error('Save the current project and resolve editing access before accepting placement.')
    }
    if (proposal.baseRevision !== rev || !projectSchema.safeParse(next).success) {
      throw new Error('This placement proposal is no longer current. Regenerate it from the saved project.')
    }
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    try {
      const result = await save(next, rev, lease.editor, intent)
      setPast([...past.slice(-39), project])
      setFuture([])
      set(next)
      setStored(next)
      setRev(result.revision)
      setSavedAt(Date.now())
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Placement save failed. The proposal is still available.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
  async function acceptEquipment(
    next: Project,
    intent: import('../shared/equipment.ts').EquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ): Promise<boolean> {
    if ('acceptanceId' in intent) return acceptWizard(next, intent, onAccepted)
    if (readOnly || !recoveryReady || pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
      throw new Error('Save the current project and resolve editing access before applying equipment.')
    }
    if (intent.baseRevision !== rev || !projectSchema.safeParse(next).success) {
      throw new Error('This equipment preview is no longer current. Restage it from the saved project.')
    }
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    try {
      const result = await save(next, rev, lease.editor, intent)
      setPast([...past.slice(-39), project])
      setFuture([])
      set(next)
      setStored(next)
      setRev(result.revision)
      setSavedAt(Date.now())
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Equipment save failed. The equipment preview is still available.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
  async function acceptPlacementEquipment(
    next: Project,
    intent: import('../shared/placementEquipment.ts').PlacementEquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ): Promise<boolean> {
    return acceptWizard(next, intent, onAccepted)
  }
  async function saveGenerationSetup(next: Project, revision: number): Promise<Snapshot> {
    if (readOnly || !recoveryReady || pending || !lease.canEdit() || changed || saving || blocked.current ||
        wizardAcceptance.locked || upgradeFailed || revision !== rev) {
      throw new Error('Save the current project and resolve editing access before saving plan setup.')
    }
    if (!projectSchema.safeParse(next).success) throw new Error('The plan setup project is invalid.')
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    try {
      const result = await save(next, rev, lease.editor)
      setPast([...past.slice(-39), project])
      setFuture([])
      set(next)
      setStored(next)
      setRev(result.revision)
      setSavedAt(Date.now())
      setError('')
      return result
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Plan setup save failed.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
  async function acceptGeneration(
    next: Project,
    intent: import('../shared/generation.ts').GenerationIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ): Promise<boolean> {
    return acceptWizard(next, intent, onAccepted)
  }
  async function acceptSurvey(
    next: Project,
    intent: import('../shared/survey.ts').SurveyIntent,
  ): Promise<boolean> {
    if (readOnly || !recoveryReady || pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
      throw new Error('Save the current project and resolve editing access before saving survey evidence.')
    }
    if (intent.baseRevision !== rev || !projectSchema.safeParse(next).success) {
      throw new Error('This survey capture is no longer current. Restage it from the saved project.')
    }
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    try {
      const result = await save(next, rev, lease.editor, intent)
      setPast([...past.slice(-39), project])
      setFuture([])
      set(next)
      setStored(next)
      setRev(result.revision)
      setSavedAt(Date.now())
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Survey save failed. The staged capture is still available.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
  return {
    project,
    inspection: changed ? undefined : inspection,
    recovery, recoverGeneration, recovering,
    edit,
    undo,
    redo,
    readOnly,
    access: lease.access,
    pending,
    resolveDraft,
    retryEditing: () => {
      if (recoveryReady && !changed && !saving && !wizardAcceptance.locked && !wizardAcceptance.hasRecovery) {
        return location.reload()
      }
      if (recoveryReady && !upgradeFailed && wizardPhase === 'idle') setError('')
      lease.retry(rev)
    },
    canUndo: !readOnly && !atomicSave && !atomic.current && !!past.length,
    canRedo: !readOnly && !atomicSave && !atomic.current && !!future.length,
    rev,
    savedAt,
    saving: saving || changed || wizardPhase !== 'idle',
    error,
    acceptUpgrade,
    acceptPlacement,
    acceptEquipment,
    acceptPlacementEquipment,
    saveGenerationSetup,
    acceptGeneration,
    acceptSurvey,
    discardWizardAcceptance: (acceptanceId: string) => finishWizardRecovery(wizardAcceptance.discard(acceptanceId)),
    dismissWizardAcceptance: (acceptanceId: string) => finishWizardRecovery(wizardAcceptance.dismiss(acceptanceId)),
    completeWizardAcceptance: (acceptanceId: string) => finishWizardRecoveryBeforeClose(wizardAcceptance.dismiss(acceptanceId)),
    wizardPhase,
    wizardRecoveryState,
    canDismissWizard: recoveryReady && wizardPhase === 'idle',
    upgradeFailed,
    retry: () => {
      if (recoveryReady && !upgradeFailed && wizardPhase === 'idle') setError('')
    },
  }
}
