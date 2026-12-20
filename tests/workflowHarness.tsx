import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Equipment } from '../src/Equipment.tsx'
import { Placement, PlacementRationale } from '../src/Placement.tsx'
import { Sheet, type Tool } from '../src/Sheet.tsx'
import { Modal } from '../src/ui.tsx'
import { useProject } from '../src/useProject.ts'
import { uid, type Device, type Point, type Snapshot } from '../shared/design.ts'
import '../src/style.css'

const parameters = new URLSearchParams(location.search)
const mode = parameters.get('mode') === 'equipment' ? 'equipment' : 'placement'
const projectId = parameters.get('id')!

function Workspace({ snapshot, actor }: { snapshot: Snapshot; actor: string }) {
  const store = useProject(snapshot, () => {}, actor)
  const project = store.project
  const floor = project.floors[0]
  const [open, setOpen] = useState(() =>
    mode === 'equipment' || !project.engineering?.placementDecisions?.length)
  const [selected, pick] = useState('')
  const [tool, setTool] = useState<Tool>('Select')
  const [advanced, setAdvanced] = useState(false)
  const [rationale, showRationale] = useState(false)
  const [rename, setRename] = useState(false)
  const [name, setName] = useState(floor.name)
  const selectedDevice = floor.devices.find((device) => device.id === selected)
  const placementDecision = selectedDevice && project.engineering?.placementDecisions?.find((decision) =>
    decision.content.devices.some((device) => device.deviceId === selectedDevice.id))

  useEffect(() => {
    if (mode !== 'placement' || !open) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open])

  function place(at: Point) {
    if (!['H', 'HS'].includes(tool)) return
    const kind = tool as Device['kind']
    let number = 1
    while (floor.devices.some((device) => device.label === `${kind}-${String(number).padStart(2, '0')}`)) number += 1
    store.edit({
      ...project,
      floors: project.floors.map((candidate) => candidate.id === floor.id ? {
        ...candidate,
        devices: [...candidate.devices, {
          id: uid(), kind, at, angle: 0, locked: false,
          label: `${kind}-${String(number).padStart(2, '0')}`,
        }],
      } : candidate),
    })
  }

  const sheet = <Sheet
    readOnly={store.readOnly}
    floor={floor}
    tool={tool}
    selected={selected}
    points={[]}
    layers={{ plan: true, devices: true, routes: true, rooms: true, walls: true, restrictions: true }}
    advanced={advanced}
    pick={pick}
    place={place}
    change={(changed) => store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === changed.id ? changed : candidate) })}
  />

  return <main className="studio">
    <nav className="toolbar">
      <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>Simple</button>
      <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>Advanced</button>
      <button aria-label="Undo" disabled={!store.canUndo} onClick={store.undo}>Undo</button>
      <button aria-label="Redo" disabled={!store.canRedo} onClick={store.redo}>Redo</button>
      <button aria-label="Rename floor" disabled={store.readOnly} onClick={() => { setName(floor.name); setRename(true) }}>Rename floor</button>
      <button>{floor.name}</button>
      <button aria-label="Heat detector" disabled={store.readOnly} onClick={() => setTool(tool === 'H' ? 'Select' : 'H')}>Heat detector</button>
      <button aria-label="Horn / strobe" disabled={store.readOnly} onClick={() => setTool(tool === 'HS' ? 'Select' : 'HS')}>Horn / strobe</button>
      {mode === 'placement' && <button aria-label="Place devices" onClick={() => setOpen(true)}>Place devices</button>}
      {mode === 'equipment' && <button aria-label="Equipment" onClick={() => setOpen(true)}>Equipment</button>}
      {!store.readOnly && <span>{store.saving ? 'Saving…' : 'Saved'}</span>}
      {store.error && <p role="alert">{store.error}</p>}
    </nav>
    <div className="work"><div className="canvas">
      {mode === 'placement' && open ? <Placement
        project={project}
        floor={floor}
        revision={store.rev}
        actor={actor}
        advanced={advanced}
        readOnly={store.readOnly}
        saving={store.saving}
        selectedRoom=""
        close={() => setOpen(false)}
        edit={store.edit}
        accept={store.acceptPlacement}
        accepted={pick}
      >{(ghosts) => <Sheet
        readOnly={store.readOnly}
        floor={floor}
        tool={tool}
        selected={selected}
        points={[]}
        layers={{ plan: true, devices: true, routes: true, rooms: true, walls: true, restrictions: true }}
        advanced={advanced}
        pick={pick}
        place={place}
        change={(changed) => store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === changed.id ? changed : candidate) })}
        {...ghosts}
      />}</Placement> : sheet}
      {selectedDevice && <section className="inspector">
        <h3>{selectedDevice.label}</h3>
        {placementDecision && <button onClick={() => showRationale(true)}>Why is this here?</button>}
      </section>}
    </div></div>
    {mode === 'equipment' && open && <Modal title="Equipment" close={() => setOpen(false)}>
      <Equipment
        project={project}
        rev={store.rev}
        actor={actor}
        readOnly={store.readOnly}
        advanced={advanced}
        close={() => setOpen(false)}
        accept={store.acceptEquipment}
      />
    </Modal>}
    {rationale && selectedDevice && <PlacementRationale
      project={project}
      deviceId={selectedDevice.id}
      replayed={true}
      replayMode="legacy-accepted-output"
      close={() => showRationale(false)}
    />}
    {rename && <Modal title="Rename floor" close={() => setRename(false)}>
      <label>Floor name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button onClick={() => {
        if (store.edit({ ...project, floors: project.floors.map((candidate) => candidate.id === floor.id ? { ...candidate, name } : candidate) })) setRename(false)
      }}>Save name</button>
    </Modal>}
  </main>
}

function Harness() {
  const [state, setState] = useState<{ snapshot: Snapshot; actor: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    void Promise.all([
      fetch(`/api/v1/projects/${projectId}`).then((response) => response.json()),
      fetch('/api/v1/session').then((response) => response.json()),
    ]).then(([snapshot, session]) => setState({ snapshot, actor: session.user.id }))
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Harness loading failed'))
  }, [])
  if (error) return <p role="alert">{error}</p>
  return state ? <Workspace key={`${state.snapshot.id}:${state.snapshot.revision}`} {...state} /> : <p>Loading…</p>
}

createRoot(document.getElementById('root')!).render(<Harness />)
