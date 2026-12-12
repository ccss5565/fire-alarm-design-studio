import { useState, useRef, useEffect } from 'react'
import { type Snapshot, type Project, projectSchema } from '../shared/design.ts'
import { save } from './ui.tsx'

export function useProject(snapshot: Snapshot, dirty: (value: boolean) => void) {
  const [project, set] = useState(snapshot.project)
  const [stored, setStored] = useState(snapshot.project)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(snapshot.revision)
  const [past, setPast] = useState<Project[]>([])
  const [future, setFuture] = useState<Project[]>([])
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
    if (!changed || saving || error) return
    const t = setTimeout(async () => {
      if (blocked.current) return
      blocked.current = true
      setSaving(true)
      try {
        const result = await save(project, rev)
        setRev(result.revision)
        setStored(project)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Save failed. Export a backup.')
      } finally {
        blocked.current = false
        setSaving(false)
      }
    }, 280)
    return () => clearTimeout(t)
  }, [project, rev, changed, error, saving])
  function edit(next: Project) {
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
    if (!past.length) return
    setFuture([project, ...future])
    set(past.at(-1)!)
    setPast(past.slice(0, -1))
  }
  function redo() {
    if (!future.length) return
    setPast([...past, project])
    set(future[0])
    setFuture(future.slice(1))
  }
  return {
    project,
    edit,
    undo,
    redo,
    canUndo: !!past.length,
    canRedo: !!future.length,
    rev,
    saving: saving || changed,
    error,
    retry: () => setError(''),
  }
}
