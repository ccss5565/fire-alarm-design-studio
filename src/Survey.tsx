import { useState } from 'react'
import type { Floor, Point, Project } from '../shared/design.ts'
import { symbols, uid } from '../shared/design.ts'
import { canonicalPoint } from '../shared/placement.ts'
import { buildSurveyAcceptance } from '../shared/surveyAcceptance.ts'
import {
  currentSurvey,
  type SurveyDeviceRecord,
  type SurveyDeviceStatus,
  type SurveyIntent,
  type SurveyKind,
  type SurveyPathwayRecord,
} from '../shared/survey.ts'

type Props = {
  project: Project
  floor: Floor
  rev: number
  actor: string
  readOnly: boolean
  advanced: boolean
  staged: Point | null
  stagedPath: Point[]
  clearStaged: () => void
  accept: (next: Project, intent: SurveyIntent) => Promise<boolean>
}

const kindOptions = Object.entries(symbols) as [SurveyKind, string][]

export function Survey({ project, floor, rev, actor, readOnly, advanced, staged, stagedPath, clearStaged, accept }: Props) {
  const [kind, setKind] = useState<SurveyKind>('HS')
  const [model, setModel] = useState('')
  const [address, setAddress] = useState('')
  const [circuitId, setCircuitId] = useState('')
  const [notes, setNotes] = useState('')
  const [verified, setVerified] = useState(false)
  const [pathLabel, setPathLabel] = useState('')
  const [pathNote, setPathNote] = useState('')
  const [pathVerified, setPathVerified] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const section = (() => {
    try {
      return project.survey ? currentSurvey(project.survey) : { devices: [], pathways: [] }
    } catch {
      return { devices: [], pathways: [] }
    }
  })()
  const devices = section.devices.filter((item) => item.content.floorId === floor.id)
  const pathways = section.pathways.filter((item) => item.content.floorId === floor.id)
  // Relocated/demolished marking is a remodel & addition concept: hidden in Simple mode
  // for New construction projects, always available in Advanced or for Existing system.
  const marking = advanced || project.work === 'Existing system'

  async function run(additions: { devices?: SurveyDeviceRecord[]; pathways?: SurveyPathwayRecord[] }) {
    setBusy(true)
    setError('')
    try {
      const built = await buildSurveyAcceptance(project, rev, additions)
      const ok = await accept(built.project, built.intent)
      if (ok) clearStaged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Survey save failed. The staged capture is still available.')
    } finally {
      setBusy(false)
    }
  }

  function saveDevice() {
    if (!staged) return
    const record: SurveyDeviceRecord = {
      recordId: uid(),
      floorId: floor.id,
      at: canonicalPoint(staged),
      kind,
      ...(model.trim() ? { model: model.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(circuitId.trim() ? { circuitId: circuitId.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      confidence: verified ? 'verified' : 'inferred',
      status: 'existing',
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
      supersedes: null,
    }
    void run({ devices: [record] })
  }

  function savePathway() {
    if (stagedPath.length < 2) return
    const record: SurveyPathwayRecord = {
      recordId: uid(),
      floorId: floor.id,
      points: stagedPath.map(canonicalPoint),
      label: pathLabel.trim(),
      ...(pathNote.trim() ? { capacityNote: pathNote.trim() } : {}),
      confidence: pathVerified ? 'verified' : 'inferred',
      status: 'existing',
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
      supersedes: null,
    }
    void run({ pathways: [record] })
  }

  function markDevice(recordId: string, status: SurveyDeviceStatus) {
    const prior = devices.find((item) => item.content.recordId === recordId)
    if (!prior) return
    const record: SurveyDeviceRecord = {
      ...prior.content,
      recordId: uid(),
      status,
      supersedes: prior.content.recordId,
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
    }
    void run({ devices: [record] })
  }

  function demolishPathway(recordId: string) {
    const prior = pathways.find((item) => item.content.recordId === recordId)
    if (!prior) return
    const record: SurveyPathwayRecord = {
      ...prior.content,
      recordId: uid(),
      status: 'demolished',
      supersedes: prior.content.recordId,
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
    }
    void run({ pathways: [record] })
  }

  return (
    <aside className="surveyPanel" aria-label="Existing system survey">
      <h3>Existing system survey</h3>
      {error && <p role="alert">{error}</p>}
      {staged && (
        <form
          aria-label="Survey capture"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) saveDevice()
          }}
        >
          <label>
            Device kind
            <select value={kind} onChange={(event) => setKind(event.target.value as SurveyKind)}>
              {kindOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Model
            <input value={model} onChange={(event) => setModel(event.target.value)} maxLength={240} />
          </label>
          <label>
            Address
            <input value={address} onChange={(event) => setAddress(event.target.value)} maxLength={240} />
          </label>
          <label>
            Circuit ID
            <input value={circuitId} onChange={(event) => setCircuitId(event.target.value)} maxLength={240} />
          </label>
          <label>
            Notes
            <input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} />
          </label>
          <label>
            <input type="radio" checked={!verified} onChange={() => setVerified(false)} />
            Drawing-inferred
          </label>
          <label>
            <input type="radio" checked={verified} onChange={() => setVerified(true)} />
            Verified on-site
          </label>
          <button type="submit" disabled={busy}>Save capture</button>
          <button type="button" disabled={busy} onClick={clearStaged}>Cancel</button>
        </form>
      )}
      {stagedPath.length > 0 && (
        <form
          aria-label="Survey pathway"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy && pathLabel.trim()) savePathway()
          }}
        >
          <label>
            Pathway label
            <input value={pathLabel} onChange={(event) => setPathLabel(event.target.value)} maxLength={240} />
          </label>
          <label>
            Capacity note
            <input value={pathNote} onChange={(event) => setPathNote(event.target.value)} maxLength={1000} />
          </label>
          <label>
            <input type="radio" checked={!pathVerified} onChange={() => setPathVerified(false)} />
            Drawing-inferred
          </label>
          <label>
            <input type="radio" checked={pathVerified} onChange={() => setPathVerified(true)} />
            Verified on-site
          </label>
          <button type="submit" disabled={busy || !pathLabel.trim()}>Save pathway</button>
          <button type="button" disabled={busy} onClick={clearStaged}>Cancel</button>
        </form>
      )}
      {!staged && !stagedPath.length && !devices.length && !pathways.length && (
        <p>Tap the plan to capture an existing device. Use Survey pathway to draw an existing pathway.</p>
      )}
      {devices.length > 0 && (
        <ul aria-label="Surveyed devices">
          {devices.map((item) => (
            <li key={item.content.recordId}>
              <strong>{symbols[item.content.kind]}</strong> · {item.content.model ?? 'Model unknown'} ·{' '}
              {item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'} ·{' '}
              <em>{item.content.status}</em>
              {!readOnly && marking && item.content.status === 'existing' && (
                <>
                  <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'relocated')}>
                    Mark relocated
                  </button>
                  <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'demolished')}>
                    Mark demolished
                  </button>
                </>
              )}
              {!readOnly && marking && item.content.status === 'relocated' && (
                <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'demolished')}>
                  Mark demolished
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {pathways.length > 0 && (
        <ul aria-label="Surveyed pathways">
          {pathways.map((item) => (
            <li key={item.content.recordId}>
              <strong>{item.content.label}</strong> ·{' '}
              {item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'} ·{' '}
              <em>{item.content.status}</em>
              {!readOnly && marking && item.content.status === 'existing' && (
                <button type="button" disabled={busy} onClick={() => demolishPathway(item.content.recordId)}>
                  Mark demolished
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
