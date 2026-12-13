import { useState, useRef, useEffect } from 'react'
import { type Snapshot, type Project, projectSchema } from '../shared/design.ts'
import { useEditorLease } from './useEditorLease.ts'
import { LeaseLost, save } from './ui.tsx'

export function useProject(snapshot: Snapshot, dirty: (value: boolean) => void) {
  const [project, set] = useState(snapshot.project)
  const [stored, setStored] = useState(snapshot.project)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(snapshot.revision)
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
    if (pending || !lease.canEdit()) return false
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
    if (!lease.canEdit() || !past.length) return
    setFuture([project, ...future])
    set(past.at(-1)!)
    setPast(past.slice(0, -1))
  }
  function redo() {
    if (!lease.canEdit() || !future.length) return
    setPast([...past, project])
    set(future[0])
    setFuture(future.slice(1))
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
      setError('')
      lease.retry(rev)
    },
    canUndo: !readOnly && !!past.length,
    canRedo: !readOnly && !!future.length,
    rev,
    saving: saving || changed,
    error,
    retry: () => setError(''),
  }
}
