import { useState, useRef, useEffect } from 'react'
import { type Snapshot, type Project, projectSchema } from '../shared/design.ts'
import { useEditorLease } from './useEditorLease.ts'
import { LeaseLost, save } from './ui.tsx'
import type { PackageComparison } from '../shared/upgrades.ts'
import type { PlacementProposal } from '../shared/placement.ts'
import type { PlacementAcceptanceIntent } from '../shared/placementDecisions.ts'

export function useProject(snapshot: Snapshot, dirty: (value: boolean) => void) {
  const [project, set] = useState(snapshot.project)
  const [stored, setStored] = useState(snapshot.project)
  const [error, setError] = useState('')
  const [upgradeFailed, setUpgradeFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(snapshot.revision)
  const [savedAt, setSavedAt] = useState(Date.now())
  const [past, setPast] = useState<Project[]>([])
  const [future, setFuture] = useState<Project[]>([])
  const lease = useEditorLease(snapshot.project.id, snapshot.revision)
  const [pending, offer] = useState(snapshot.interrupted)
  const readOnly = lease.access !== 'editing' || !!pending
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
    dirty(changed || saving)
    if (!changed && !saving) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [changed, saving, dirty])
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
      if (blocked.current || !lease.canEdit()) return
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
    if (atomicSave || atomic.current || pending || !lease.canEdit()) return false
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
    if (atomicSave || atomic.current || !lease.canEdit() || !past.length) return
    setUpgradeFailed(false)
    setError('')
    setFuture([project, ...future])
    set(past.at(-1)!)
    setPast(past.slice(0, -1))
  }
  function redo() {
    if (atomicSave || atomic.current || upgradeFailed || !lease.canEdit() || !future.length) return
    setPast([...past, project])
    set(future[0])
    setFuture(future.slice(1))
  }
  async function acceptUpgrade(next: Project, comparison: PackageComparison) {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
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
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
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
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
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
  async function acceptSurvey(
    next: Project,
    intent: import('../shared/survey.ts').SurveyIntent,
  ): Promise<boolean> {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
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
      if (!changed && !saving) return location.reload()
      if (!upgradeFailed) setError('')
      lease.retry(rev)
    },
    canUndo: !readOnly && !atomicSave && !atomic.current && !!past.length,
    canRedo: !readOnly && !atomicSave && !atomic.current && !!future.length,
    rev,
    savedAt,
    saving: saving || changed,
    error,
    acceptUpgrade,
    acceptPlacement,
    acceptEquipment,
    acceptSurvey,
    upgradeFailed,
    retry: () => {
      if (!upgradeFailed) setError('')
    },
  }
}
