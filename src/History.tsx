import { useState, useEffect } from 'react'
import { api, Modal, download } from './ui.tsx'
import type { Project } from '../shared/design.ts'
type Row = {
  revision: number
  updated: string
  name: string
  author: string
  floors: number
  devices: number
  routes: number
}
export function History({
  id,
  rev,
  locked,
  close,
  restore,
}: {
  id: string
  rev: number
  locked: boolean
  close: () => void
  restore: (p: Project) => void
}) {
  const [rows, list] = useState<Row[]>([])
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  useEffect(() => {
    void api('/' + id + '/history')
      .then(list)
      .catch(() => fail('Could not load saved revisions.'))
  }, [id])
  async function select(revision: number, copy: boolean) {
    wait(true)
    try {
      const { project } = await api('/' + id + '/' + revision)
      if (copy) download('Revision-' + revision + '.fads', JSON.stringify(project))
      else if (
        !locked &&
        confirm('Restore revision ' + revision + ' as a new edit? All saved revisions will be kept.')
      )
        restore(project)
    } catch {
      fail('Revision unavailable. Check your connection and access.')
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title="Revision history" close={close}>
      <p>Last 100 saved revisions. Restore adds a revision and preserves the earlier work.</p>
      {error && <p className="error">{error}</p>}
      {rows.map((row) => (
        <article className="revision" key={row.revision}>
          <strong>
            Revision {row.revision}
            {rev === row.revision ? ' (open)' : ''}
          </strong>
          <p>
            {row.name} · {row.floors} floors · {row.devices} devices · {row.routes} routes
          </p>
          <small>
            {row.author} · {new Date(row.updated).toLocaleString()}
          </small>
          <div>
            <button className="box" disabled={busy} onClick={() => select(row.revision, true)}>
              Download copy
            </button>
            {rev !== row.revision && (
              <button
                className="box"
                disabled={busy || locked}
                onClick={() => select(row.revision, false)}
              >
                Restore revision {row.revision}
              </button>
            )}
          </div>
        </article>
      ))}
    </Modal>
  )
}
type Status = {
  success: number
  failure: number
  hours: number
  keep: number
  running: boolean
  destination: string
  keyPath: string
}
export function Backups({ back }: { back: () => void }) {
  const [data, show] = useState<Status>()
  const [busy, wait] = useState(false)
  const [message, say] = useState('')
  async function load(now?: boolean) {
    wait(true)
    say('')
    try {
      const res = await fetch(
        '/api/v1/backups',
        now === undefined
          ? {}
          : {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ hours: data?.hours, keep: data?.keep, now }),
            },
      )
      if (!res.ok) throw Error()
      const next = await res.json()
      show(next)
      if (now !== undefined && !next.failure) say(now ? 'Backup verified.' : 'Schedule saved.')
    } catch {
      say('Could not access backups. Check the service, folder and settings.')
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <>
      <button className="box" onClick={back}>
        Back
      </button>
      <p>
        Encrypted project backups include saved revisions and original plans. Accounts and permissions
        stay on this installation.
      </p>
      {data && (
        <>
          <p>
            Last verified backup
            <br />
            <strong>{data.success ? new Date(data.success).toLocaleString() : 'None yet'}</strong>
          </p>
          {!!data.failure && (
            <p className="error" role="alert">
              Backup failed at {new Date(data.failure).toLocaleString()}. Check free space and folder
              access.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void load((e.nativeEvent as SubmitEvent).submitter?.id === 'now')
            }}
          >
            <label>
              Hours between backups (0 pauses)
              <input
                required
                type="number"
                min="0"
                max="720"
                value={data.hours}
                onChange={(e) => show({ ...data, hours: Number(e.target.value) })}
              />
            </label>
            <label>
              Copies to keep
              <input
                required
                type="number"
                min="1"
                max="90"
                value={data.keep}
                onChange={(e) => show({ ...data, keep: Number(e.target.value) })}
              />
            </label>
            <p>
              Runs while Studio is open. Older copies beyond the limit are removed after a verified
              backup.
            </p>
            <button className="box" disabled={busy}>
              Save schedule
            </button>
            <button className="primary" disabled={busy} id="now">
              Back up now
            </button>
          </form>
        </>
      )}
      <p role="status">{busy ? 'Checking backups...' : message}</p>
      {data && (
        <details>
          <summary>Location and recovery</summary>
          <p>Backup folder</p>
          <code className="kit">{data.destination}</code>
          <p>
            After the first backup, keep a separate offline copy of this key file. Without it the archive
            cannot be restored.
          </p>
          <code className="kit">{data.keyPath}</code>
        </details>
      )}
    </>
  )
}
