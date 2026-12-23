import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  ChevronLeft,
  CircleHelp,
  FolderOpen,
  Plus,
  Search,
  Files,
  ArrowRight,
  HardDrive,
  TriangleAlert,
  Building2,
  FileText,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import './style.css'
import {
  makeProject,
  uid,
  projectSchema,
  type Project,
  type Summary,
  type Snapshot,
} from '../shared/design.ts'
import { Preview } from './Plan.tsx'
import { batterySample, sample } from './sample.ts'
import { api, Modal, save } from './ui.tsx'
import { Gate, AccountButton, type Account } from './Accounts.tsx'
import { Editor } from './Editor.tsx'
import { Catalog } from './Catalog.tsx'
import { clearWizardRecovery } from './wizardRecoveryStore.ts'

const office = location.protocol === 'https:'
const examples = [sample(), sample(true), batterySample()]
function App({ user }: { user: Account }) {
  useEffect(() => () => {
    void clearWizardRecovery(user.id).catch(() => {})
  }, [user.id])
  const [prefs, setPrefs] = useState({
    advanced: user.role === 'Admin' && localStorage.getItem('studio-mode') === 'advanced',
    door: '38.28',
    coverage: false,
  })
  const { advanced, coverage } = prefs
  async function updatePrefs(next: typeof prefs) {
    setPrefs(next)
    try {
      const response = await fetch('/api/v1/preferences', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(next),
        keepalive: true,
      })
      if (!response.ok) throw Error()
      if (user.role === 'Admin') localStorage.removeItem('studio-mode')
    } catch {
      alert('Could not save preferences. Your changes apply to this window only.')
    }
  }
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [saved, setSaved] = useState<Summary[]>([])
  const [dialog, setDialog] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const file = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(() => makeProject(''))
  const [dirty, setDirty] = useState(false)
  const [wizardActive, setWizardActive] = useState(false)
  const [initialPlanGeneration, setInitialPlanGeneration] = useState(false)
  function open(s: Snapshot, generateFromPlan = false) {
    history.replaceState(null, '', '#' + s.project.id)
    setSnapshot(s)
    setInitialPlanGeneration(generateFromPlan && s.project.work === 'New construction')
    setDialog('')
    setDirty(false)
    setQuery('')
  }
  async function load(id = '') {
    setBusy(true)
    setError('')
    try {
      if (id) open(await api('/' + id))
      else setSaved(await api())
    } catch {
      setError(
        id
          ? 'Project unavailable. Return to Projects and try again.'
          : 'Studio unavailable. Reconnect to open or save projects.',
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    fetch('/api/v1/preferences')
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.advanced === 'boolean') setPrefs({ coverage: false, ...data })
        else if (user.role === 'Admin' && localStorage.getItem('studio-mode')) void updatePrefs(prefs)
      })
      .catch(() => {})
      .finally(() => void load(location.hash.slice(1)))
  }, [])
  async function create(p: Project, generateFromPlan = false) {
    if (busy || !user.create) return
    setBusy(true)
    setError('')
    try {
      const project = projectSchema.parse({ ...p, id: uid() })
      const meta = await save(project, 0)
      open({ ...meta, project }, generateFromPlan)
    } catch {
      setError('Unable to create project. Check the file format, name and connection.')
    } finally {
      setBusy(false)
    }
  }
  async function importHistorical(project: Project) {
    if (busy || !user.create) return
    setBusy(true)
    setError('')
    try {
      open(await api('/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ project }),
      }))
    } catch {
      setError('Unable to import historical evidence. Check the file, connection and evidence integrity.')
    } finally {
      setBusy(false)
    }
  }
  const shown = saved.filter((s) =>
    (s.name + ' ' + s.address).toLowerCase().includes(query.toLowerCase()),
  )
  function home() {
    if (dirty && !confirm('This draft has unsaved changes. Leave before saving? Recent edits may be lost.')) return
    history.replaceState(null, '', location.pathname)
    setSnapshot(undefined)
    setDirty(false)
    void load()
  }
  return (
    <>
      <header className="top">
        <button className="brand" aria-label="Projects" title="Projects" onClick={home}>
          <img src="/mark.svg" alt="" />
          <span>
            Fire Alarm <b>Design Studio</b>
          </span>
        </button>
        {snapshot && (
          <>
            <span className="divider" />
            <button className="crumb" onClick={home} title="Back to projects">
              <ChevronLeft />
              <span>{snapshot.project.name}</span>
            </button>
          </>
        )}
        <div className="spacer" />
        <div className="switch">
          {['Simple', 'Advanced'].map((m, i) => (
            <button
              key={m}
              aria-pressed={advanced === !!i}
              onClick={() => {
                void updatePrefs({ ...prefs, advanced: !!i })
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {snapshot && (
          <button
            className="box coverageToggle"
            aria-pressed={coverage}
            disabled={wizardActive}
            onClick={() => void updatePrefs({ ...prefs, coverage: !coverage })}
          >
            Coverage
          </button>
        )}
        <button className="box" onClick={() => setDialog('catalog')}>Catalog</button>
        <AccountButton user={user} dirty={dirty} />
        <button title="Help & about" aria-label="Help" onClick={() => setDialog('help')}>
          <CircleHelp />
        </button>
      </header>
      {snapshot ? (
        <Editor
          door={prefs.door}
          setDoor={(door) => void updatePrefs({ ...prefs, door })}
          key={snapshot.project.id}
          snapshot={snapshot}
          advanced={advanced}
          coverage={coverage}
          actor={user.id}
          role={user.role}
          dirty={setDirty}
          setWizardActive={setWizardActive}
          initialPlanGeneration={initialPlanGeneration}
        />
      ) : (
        <main className="home">
          <div className="title">
            <div>
              <h1>Projects</h1>
              <p>
                {user.create
                  ? 'Open a project or start a new design.'
                  : 'Open a saved project in this workspace.'}
              </p>
            </div>
            {user.create && (
              <div className="actions">
                {!busy && (
                  <input
                    ref={file}
                    hidden
                    type="file"
                    accept=".fads"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (!f) return
                      try {
                        if (f.size > 24 * 1024 * 1024) throw Error()
                        const data = projectSchema.parse(JSON.parse(await f.text()))
                        const copy = { ...data, name: data.name.slice(0, 90) + ' (copy)' }
                        if (data.engineering) await importHistorical(copy)
                        else await create(copy)
                      } catch {
                        setError('Choose a valid .fads backup up to 24 MiB.')
                      }
                    }}
                  />
                )}
                <button className="box" disabled={busy} onClick={() => file.current?.click()}>
                  <FolderOpen />
                  Open backup
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => {
                    setDraft(makeProject(''))
                    setDialog('new')
                    setError('')
                  }}
                >
                  <Plus />
                  New project
                </button>
              </div>
            )}
          </div>
          {error && dialog !== 'new' && (
            <div className="error">
              {error}
              <button onClick={home}>Retry</button>
            </div>
          )}
          {(saved.length > 0 || busy) && (
            <section className="recent">
              <div className="row">
                <h2>Recent projects</h2>
                <div className="spacer" />
                <label className="search">
                  <Search />
                  <input
                    placeholder="Search projects"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </div>
              <div className="table">
                {shown.map((s) => (
                  <button key={s.id} disabled={busy} onClick={() => load(s.id)}>
                    <span className="boxicon">
                      <FileText />
                    </span>
                    <strong>{s.name}</strong>
                    <span>{s.work}</span>
                    <span>
                      {s.count} {s.count === 1 ? 'floor' : 'floors'}
                    </span>
                    <span>{new Date(s.updated).toLocaleDateString()}</span>
                    <ArrowRight />
                  </button>
                ))}
                {!shown.length && <p>{busy ? 'Opening workspace…' : 'No matching projects'}</p>}
              </div>
            </section>
          )}
          {user.create ? (
            <section>
              <div className="row">
                <h2>Sample projects</h2>
                <span className="hint">Opens an editable copy</span>
              </div>
              <div className="examples">
                {examples.map((p) => (
                  <button className="example" key={p.id} disabled={busy} onClick={() => create(p)}>
                    <div className="thumb">
                      <div>
                        <Preview floor={p.floors[0]} />
                      </div>
                      <span>
                        <Files /> Sample
                      </span>
                    </div>
                    <div className="caption">
                      <div>
                        <h3>{p.name}</h3>
                        <p>
                          {p.work} · {p.occupancy}
                        </p>
                      </div>
                      <ArrowUpRight />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <p className="notice">
              {user.edit
                ? 'Open a saved project to edit.'
                : 'Read-only account. Open a saved project to view or export it.'}
            </p>
          )}
          <footer>
            <span>
              <HardDrive />
              {office ? 'Office workspace' : 'Local workspace'}
            </span>
            <span>v{__VERSION__} · Pre-production · Synthetic data only</span>
          </footer>
        </main>
      )}
      {dialog === 'new' && (
        <Modal title="New project" close={() => setDialog('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void create(draft)
            }}
          >
            <label>
              Project name
              <input
                autoFocus
                required
                maxLength={100}
                placeholder="e.g. Central Office"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label>
              Installation
              <select
                value={draft.work}
                onChange={(e) => setDraft({ ...draft, work: e.target.value as Project['work'] })}
              >
                <option>New construction</option>
                <option>Existing system</option>
              </select>
            </label>
            {(['address', 'jurisdiction', 'occupancy'] as const).map((k) => (
              <label key={k}>
                {k === 'address'
                  ? 'Site address'
                  : k === 'jurisdiction'
                    ? 'Jurisdiction'
                    : 'Building use'}
                <input
                  maxLength={120}
                  placeholder="Optional"
                  value={draft[k]}
                  onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
            <p className="notice">
              <Building2 />
              Use synthetic data only. Plans and scale can be added in the workspace.
            </p>
            {error && <p className="error">{error}</p>}
            <button className="primary" disabled={busy || !draft.name.trim()}>
              Create project
            </button>
            <button
              type="button"
              className="box wide"
              disabled={busy || !draft.name.trim() || draft.work !== 'New construction'}
              title={draft.work === 'New construction'
                ? 'Create the project and open guided plan generation'
                : 'Guided plan generation is available only for New construction'}
              onClick={() => void create(draft, true)}
            >
              Generate from plan
            </button>
          </form>
        </Modal>
      )}
      {dialog === 'catalog' && <Catalog user={user} close={() => setDialog('')} />}
      {dialog === 'help' && (
        <Modal title="Fire Alarm Design Studio" close={() => setDialog('')}>
          <p>
            Version {__VERSION__} · Build {__BUILD__} ·{' '}
            {office ? 'Office development' : 'Local development'}
          </p>
          <p className="notice">
            <TriangleAlert />
            Drafting with synthetic data only. No verified calculations, compliance checks or
            professional approvals.
          </p>
          <h3>Calculations</h3>
          <p>
            Choose Calculations in either mode. Start with your battery inputs and assign individual
            loads under Devices. Open Issues for missing values or exceeded limits. Apply changes to save
            the worksheet with your project.
          </p>
          <h3>Drawing basics</h3>
          <p>
            Open a sample or create a project. Import a plan, then choose Calibrate and click the two
            ends of a known dimension. Enter its distance in inches.
          </p>
          <p>
            Pick a symbol to place it. Select an item to move, label, lock or delete it. Choose Draw
            route and mark each bend, then Finish. Advanced mode adds device labels and route options.
          </p>
          <p>
            Use the wheel to zoom, Space to pan, Esc to cancel and Ctrl+Z to undo. Export a project
            backup before leaving this computer. Saved revisions live in this workspace.
          </p>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <Gate>{(user) => <App key={user.id} user={user} />}</Gate>,
)
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Offline assets unavailable'))
