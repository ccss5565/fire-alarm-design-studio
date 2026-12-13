import { useEffect, useRef, useState } from 'react'
import { uid } from '../shared/design.ts'

type Access = 'checking' | 'editing' | 'occupied' | 'viewer' | 'lost' | 'stale'

export function useEditorLease(id: string, initialRevision: number) {
  const [access, setAccess] = useState<Access>('checking')
  // A duplicated browser tab must never inherit edit access.
  const [attempt, request] = useState(() => ({ revision: initialRevision, editor: uid() }))
  const { editor } = attempt
  const deadline = useRef(0)
  const lose = useRef(() => {})

  useEffect(() => {
    const url = '/api/v1/projects/' + id + '/lease'
    // Transfer only a retired document's lease on reload. A live document
    // never places its ID in storage that a second tab could copy.
    const key = 'studio-retired-' + id
    let previous: string | null = null
    try {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      if (navigation?.type === 'reload') previous = sessionStorage.getItem(key)
      sessionStorage.removeItem(key)
    } catch {
      /* Storage is optional. Expiry still works. */
    }
    const headers = { 'x-studio-editor': editor, 'x-studio-revision': String(attempt.revision) }
    let timer: number
    let stopped = false
    let held = false
    function release() {
      if (!held) return
      held = false
      void fetch(url, { method: 'DELETE', headers, keepalive: true }).catch(() => {})
    }
    function stop(reason: Access) {
      stopped = true
      deadline.current = 0
      window.clearTimeout(timer)
      setAccess(reason)
    }
    lose.current = () => stop('lost')
    async function check(method: 'POST' | 'PUT', retry = false) {
      if (stopped) return
      const started = Date.now()
      try {
        const r = await fetch(url, {
          method,
          headers:
            previous && method === 'POST' ? { ...headers, 'x-studio-previous': previous } : headers,
          signal: AbortSignal.timeout(8000),
        })
        if (r.ok && method === 'POST') held = true
        if (stopped) return release()
        // A page reload can race the old page's keepalive release.
        if (r.status === 423 && retry) {
          timer = window.setTimeout(() => void check('POST'), 300)
          return
        }
        if (!r.ok) {
          stop(
            r.status === 403
              ? 'viewer'
              : r.status === 409
                ? 'stale'
                : r.status === 423 && !held
                  ? 'occupied'
                  : 'lost',
          )
          return
        }
        const { ttl } = await r.json()
        if (stopped) return
        if (!Number.isFinite(ttl) || started + ttl <= Date.now()) throw Error('Expired')
        deadline.current = started + ttl
        setAccess('editing')
        timer = window.setTimeout(() => void check('PUT'), ttl / 3)
      } catch {
        if (!stopped) stop('lost')
      }
    }
    function hide() {
      stop('lost')
      if (held) {
        try {
          sessionStorage.setItem(key, editor)
        } catch {
          /* Release remains best effort. */
        }
      }
      if (held && navigator.sendBeacon(url + '/release', editor)) held = false
      else release()
    }
    function checkExpiry() {
      if (held && deadline.current && Date.now() >= deadline.current) stop('lost')
    }
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', checkExpiry)
    void check('POST', true)
    return () => {
      stopped = true
      deadline.current = 0
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', checkExpiry)
      release()
    }
  }, [id, editor, attempt])

  return {
    access,
    editor,
    canEdit: () => {
      if (deadline.current > Date.now()) return true
      if (deadline.current) lose.current()
      return false
    },
    lost: () => lose.current(),
    retry: (revision: number) => {
      setAccess('checking')
      request({ revision, editor: uid() })
    },
  }
}
