import { useState } from 'react'
import {
  uid,
  type DevicePath,
  type Floor,
  type Project,
} from '../shared/design.ts'
import type { calculate } from '../shared/electrical.ts'

type Circuit = ReturnType<typeof calculate>['circuits'][number]
type Entry = DevicePath['entries'][number]
type Props = {
  project: Project
  circuits: Circuit[]
  readOnly: boolean
  change: (floor: Floor, next: Floor) => void
}

function decimal(value: string | null, unit = '') {
  if (value === null) return '—'
  const number = Number(value)
  const text = number !== 0 && Math.abs(number) < 0.001
    ? number.toExponential(2)
    : number.toLocaleString('en-US', { maximumFractionDigits: 3 })
  return text + (unit ? ' ' + unit : '')
}

export function DeviceVoltage({ project, circuits, readOnly, change }: Props) {
  const nacs = project.floors.flatMap((floor) => floor.routes
    .filter((route) => route.kind === 'NAC')
    .map((route) => ({ route, floor })))
  const [selectedId, setSelectedId] = useState('')
  const [addDevice, setAddDevice] = useState('')
  const selected = nacs.find(({ route }) => route.id === selectedId) ?? nacs[0]
  if (!selected) {
    return <section className="deviceVoltage" aria-labelledby="device-voltage-heading">
      <h3 id="device-voltage-heading">Device voltage breakdown</h3>
      <p>Draw a NAC route and assign its devices before recording electrical order.</p>
    </section>
  }
  const { route, floor } = selected
  const circuit = route.circuit ?? {}
  const path = circuit.devicePath
  const result = circuits.find((candidate) => candidate.id === route.id)!
  const breakdown = result.deviceVoltage!
  const labels = new Map(project.floors.flatMap((candidateFloor) => candidateFloor.devices
    .map((device) => [device.id, { label: device.label, floor: candidateFloor.name }] as const)))
  const label = (deviceId: string) => labels.get(deviceId)?.label ?? 'Unknown device'
  const available = result.members.filter((device) => !path?.entries.some((entry) => entry.deviceId === device.id))

  function update(nextCircuit: typeof circuit) {
    change(floor, {
      ...floor,
      routes: floor.routes.map((candidate) => candidate === route ? { ...candidate, circuit: nextCircuit } : candidate),
    })
  }
  function updatePath(next: DevicePath) {
    update({ ...circuit, devicePath: next })
  }
  function updateEntry(target: Entry, values: Partial<Entry>) {
    if (!path) return
    updatePath({ ...path, entries: path.entries.map((entry) => entry === target ? { ...entry, ...values } : entry) })
  }
  function move(target: Entry, offset: number) {
    if (!path) return
    const entries = [...path.entries]
    const from = entries.findIndex((entry) => entry === target)
    const to = from + offset
    if (from < 0 || to < 0 || to >= entries.length) return
    entries.splice(from, 1)
    entries.splice(to, 0, target)
    updatePath({ ...path, entries })
  }
  function add() {
    if (!path || !available.some((device) => device.id === addDevice)) return
    updatePath({ ...path, entries: [...path.entries, { deviceId: addDevice, segmentId: uid() }] })
    setAddDevice('')
  }

  return <section className="deviceVoltage" aria-labelledby="device-voltage-heading">
    <h3 id="device-voltage-heading">Device voltage breakdown</h3>
    <p>This separate point-to-point inspection does not replace the far-end lump-sum estimate. Record actual electrical order and preceding one-way conductor lengths explicitly.</p>
    <label>NAC for device voltage breakdown
      <select value={route.id} onChange={(event) => { setSelectedId(event.target.value); setAddDevice('') }}>
        {nacs.map(({ route: candidate, floor: candidateFloor }) =>
          <option key={candidate.id} value={candidate.id}>{candidateFloor.name} · {candidate.label}</option>)}
      </select>
    </label>
    <p data-testid="device-voltage-far-end" className="deviceVoltageFarEnd">
      {decimal(result.drop === null ? null : String(result.drop), 'V')} drop · {decimal(result.end === null ? null : String(result.end), 'V')} end · {decimal(result.margin === null ? null : String(result.margin), 'V')} margin
    </p>
    {!path ? <>
      <p><strong>Device order not recorded</strong>. No device rows are inferred from this older or unconfigured NAC.</p>
      <button type="button" disabled={readOnly} onClick={() => updatePath({ topology: 'radial', entries: [] })}>Create device path</button>
    </> : <>
      <fieldset className="deviceVoltageEditor" disabled={readOnly}>
        <div className="calcFields">
          <label>Device path topology
            <select value={path.topology} onChange={(event) => updatePath({ ...path, topology: event.target.value as DevicePath['topology'] })}>
              <option value="radial">Single radial path</option>
              <option value="branched-or-other">Branched or other</option>
            </select>
          </label>
          <label>Assigned device to add
            <select value={addDevice} onChange={(event) => setAddDevice(event.target.value)}>
              <option value="">Choose an assigned device</option>
              {available.map((device) => <option key={device.id} value={device.id}>{label(device.id)}</option>)}
            </select>
          </label>
          <button type="button" disabled={!addDevice} onClick={add}>Add to path</button>
          <label className="full">Device minimum source · document, revision and pinpoint
            <input maxLength={240} value={circuit.minimumSource ?? ''} onChange={(event) => update({ ...circuit, minimumSource: event.target.value })} />
          </label>
        </div>
        <div className="deviceVoltagePath">
          {path.entries.map((entry, index) => <div className="deviceVoltageEntry" key={entry.deviceId + ':' + entry.segmentId}>
            <strong>{index + 1}. {label(entry.deviceId)}</strong>
            <small>{entry.deviceId} · Segment {entry.segmentId}</small>
            <label>Length before {label(entry.deviceId)} (ft)
              <input type="number" min="0.000001" max="100000000" step="any" value={entry.lengthFt ?? ''} placeholder="Unknown"
                onChange={(event) => updateEntry(entry, { lengthFt: event.target.validity.valid && event.target.value !== '' ? event.target.valueAsNumber : undefined })} />
            </label>
            <div className="deviceVoltageActions">
              <button type="button" disabled={index === 0} onClick={() => move(entry, -1)}>Move {label(entry.deviceId)} earlier</button>
              <button type="button" disabled={index === path.entries.length - 1} onClick={() => move(entry, 1)}>Move {label(entry.deviceId)} later</button>
              <button type="button" onClick={() => updatePath({ ...path, entries: path.entries.filter((candidate) => candidate !== entry) })}>Remove {label(entry.deviceId)} from path</button>
            </div>
          </div>)}
        </div>
      </fieldset>
    </>}

    <dl className="deviceVoltageMeta">
      <div><dt>Source voltage</dt><dd>{decimal(breakdown.sourceV, 'V')}</dd></div>
      <div><dt>Conductor</dt><dd>{breakdown.conductor.description ?? '—'} · {decimal(breakdown.conductor.ohmsPer1000Ft, 'Ω/1000 ft')}</dd></div>
      <div><dt>Documented device minimum</dt><dd>{decimal(breakdown.minimumV, 'V')}</dd></div>
      <div><dt>Minimum provenance</dt><dd>{breakdown.minimumSource?.trim() || '—'}</dd></div>
      <div><dt>Circuit and conductor evidence</dt><dd>{breakdown.conductor.source ?? '—'}</dd></div>
      <div><dt>Assumptions</dt><dd>{breakdown.conductor.assumptions.join(' ')}</dd></div>
    </dl>
    <p data-testid="device-voltage-status"><strong>Status:</strong> {breakdown.status}</p>
    <div className="deviceVoltageTableWrap" data-testid="device-voltage-table">
      <table>
        <caption>Ordered device and preceding-segment voltage inspection</caption>
        <thead><tr>
          <th scope="col">Device / floor / IDs</th><th scope="col">Preceding length</th>
          <th scope="col">Segment load</th><th scope="col">Segment drop</th>
          <th scope="col">Device voltage</th><th scope="col">Documented minimum</th><th scope="col">Margin</th>
        </tr></thead>
        <tbody>{breakdown.rows.map((row) => <tr key={row.deviceId + ':' + row.segmentId}
          data-testid="device-voltage-row" data-device-id={row.deviceId} data-segment-id={row.segmentId}>
          <th scope="row"><strong>{row.deviceLabel}</strong><small>{row.floorName} · {row.deviceId}<br />Segment {row.segmentId}</small></th>
          <td>{decimal(row.segmentLengthFt, 'ft')}</td>
          <td>{decimal(row.segmentLoadmA, 'mA')}</td>
          <td>{decimal(row.segmentDropV, 'V')}</td>
          <td data-testid="device-voltage-value">{decimal(row.deviceV, 'V')}</td>
          <td>{decimal(row.minimumV, 'V')}</td>
          <td data-testid="device-voltage-margin" className={row.belowMinimum === true ? 'negative' : ''}>{decimal(row.marginV, 'V')}</td>
        </tr>)}</tbody>
      </table>
      {breakdown.rows.length === 0 && <p>No explicit device path rows are available.</p>}
    </div>
    <p data-testid="device-voltage-lowest">Lowest margin: {breakdown.lowestMarginDeviceIds.length
      ? breakdown.lowestMarginDeviceIds.map((id) => label(id)).join(', ') + ' · ' + decimal(breakdown.lowestMarginV, 'V') : '—'}</p>
    <p data-testid="device-voltage-failing">Below minimum: {breakdown.status !== 'resolved' ? '—'
      : breakdown.failingDeviceIds.length ? breakdown.failingDeviceIds.map((id) => label(id)).join(', ') : 'None'}</p>
    {breakdown.findings.length > 0 && <ul className="deviceVoltageFindings" data-testid="device-voltage-findings">
      {breakdown.findings.map((finding, index) => <li key={finding.path + ':' + index}>
        <strong>{finding.code}</strong> <code>{finding.path}</code> — {finding.message}
      </li>)}
    </ul>}
  </section>
}
