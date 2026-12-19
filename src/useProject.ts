import { useState, useRef, useEffect } from 'react'
import { type Snapshot, type Project, projectSchema } from '../shared/design.ts'
import { useEditorLease } from './useEditorLease.ts'
import { LeaseLost, save } from './ui.tsx'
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

export function useProject(snapshot: Snapshot, dirty: (value: boolean) => void) {
  const [project, set] = useState(snapshot.project)
  const [stored, setStored] = useState(snapshot.project)
  const wizard = useRef<WizardAcceptanceController | null>(null)
  const initialWizardError = useRef('')
  const wizardStorageKey = `studio-wizard-acceptance-${snapshot.project.id}`
  function persistWizardAcceptance() {
    if (!wizard.current || typeof sessionStorage === 'undefined') return
    try {
      const serialized = wizard.current.serialize()
      if (serialized === undefined) sessionStorage.removeItem(wizardStorageKey)
      else sessionStorage.setItem(wizardStorageKey, serialized)
    } catch {
      // Storage failure must not discard the in-memory retained recovery.
    }
  }
  if (!wizard.current) {
    try {
      const serialized = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(wizardStorageKey)
      wizard.current = serialized
        ? WizardAcceptanceController.rehydrate(
            serialized,
            (phase) => setWizardPhase(phase),
            persistWizardAcceptance,
          )
        : new WizardAcceptanceController((phase) => setWizardPhase(phase), persistWizardAcceptance)
    } catch (cause) {
      initialWizardError.current = `Retained wizard recovery is invalid or corrupt. ${
        cause instanceof Error ? cause.message : 'Preserve the project and diagnose the retained state.'
      }`
      wizard.current = WizardAcceptanceController.integrityBlocked(
        initialWizardError.current,
        (phase) => setWizardPhase(phase),
        persistWizardAcceptance,
      )
    }
  }
  const wizardAcceptance = wizard.current
  const [wizardPhase, setWizardPhase] = useState<WizardAcceptancePhase>(wizardAcceptance.phase)
  const [error, setError] = useState(initialWizardError.current)
  const [upgradeFailed, setUpgradeFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(snapshot.revision)
  const [savedAt, setSavedAt] = useState(Date.now())
  const [past, setPast] = useState<Project[]>([])
  const [future, setFuture] = useState<Project[]>([])
  const lease = useEditorLease(snapshot.project.id, snapshot.revision)
  const [pending, offer] = useState(snapshot.interrupted)
  const wizardRetained = wizardAcceptance.hasRecovery
  const readOnly = lease.access !== 'editing' || !!pending || wizardPhase !== 'idle'
  const sequence = useRef(0)
  async function resolveDraft(apply: boolean) {
    if (!pending || !lease.canEdit()) return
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
    const wizardActive = wizardPhase !== 'idle' || wizardRetained
    dirty(changed || saving || wizardActive)
    if (!changed && !saving && !wizardActive) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [changed, saving, wizardPhase, wizardRetained, dirty])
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
    if (atomicSave || atomic.current || wizardAcceptance.locked || pending || !lease.canEdit()) return false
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
    if (atomicSave || atomic.current || wizardAcceptance.locked || !lease.canEdit() || !past.length) return
    setUpgradeFailed(false)
    setError('')
    setFuture([project, ...future])
    set(past.at(-1)!)
    setPast(past.slice(0, -1))
  }
  function redo() {
    if (atomicSave || atomic.current || wizardAcceptance.locked || upgradeFailed || !lease.canEdit() || !future.length) return
    setPast([...past, project])
    set(future[0])
    setFuture(future.slice(1))
  }
  async function acceptWizard(next: Project, intent: WizardIntent): Promise<boolean> {
    try {
      return await wizardAcceptance.accept(next, intent, {
        before: project,
        revision: rev,
        clean: !changed,
        leaseCurrent: lease.canEdit(),
        available: !pending && !upgradeFailed && !blocked.current && !atomic.current,
        onSuccess: (accepted) => {
          setPast([...past.slice(-39), project])
          setFuture([])
          set(accepted.project)
          setStored(accepted.project)
          setRev(accepted.revision)
          setSavedAt(Date.now())
          setError('')
          setUpgradeFailed(false)
        },
        onError: (message, outcomeUnknown) => {
          setError(outcomeUnknown
            ? `${message} Acceptance outcome is unknown; reconcile the retained draft before editing or restaging.`
            : message)
        },
      }, {
        query: queryAcceptance,
        load: loadCommittedAcceptance,
        save: (candidate, command, revision) => save(candidate, revision, lease.editor, command),
      })
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      throw cause
    }
  }
  async function acceptUpgrade(next: Project, comparison: PackageComparison) {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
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
    if (pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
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
  ): Promise<boolean> {
    if ('acceptanceId' in intent) return acceptWizard(next, intent)
    if (pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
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
  ): Promise<boolean> {
    return acceptWizard(next, intent)
  }
  async function acceptSurvey(
    next: Project,
    intent: import('../shared/survey.ts').SurveyIntent,
  ): Promise<boolean> {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || wizardAcceptance.locked || upgradeFailed) {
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
    edit,
    undo,
    redo,
    readOnly,
    access: lease.access,
    pending,
    resolveDraft,
    retryEditing: () => {
      if (!changed && !saving && !wizardAcceptance.locked && !wizardAcceptance.hasRecovery) {
        return location.reload()
      }
      if (!upgradeFailed && wizardPhase === 'idle') setError('')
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
    acceptSurvey,
    discardWizardAcceptance: (acceptanceId: string) => wizardAcceptance.discard(acceptanceId),
    dismissWizardAcceptance: (acceptanceId: string) => wizardAcceptance.dismiss(acceptanceId),
    wizardPhase,
    canDismissWizard: wizardPhase === 'idle',
    upgradeFailed,
    retry: () => {
      if (!upgradeFailed && wizardPhase === 'idle') setError('')
    },
  }
}
