import { isCircuit } from '../shared/geometry.ts'
import { useRef, useState } from 'react'
import { BatteryMedium, ChevronRight, TriangleAlert, Check } from 'lucide-react'
import { type Project, type Floor, type Device, type Route, symbols } from '../shared/design.ts'
import { calculate, type Capacity } from '../shared/electrical.ts'
import { Modal } from './ui.tsx'
import { CatalogSelection } from './CatalogSelection.tsx'
import { DeviceVoltage } from './DeviceVoltage.tsx'
import type { Engineering } from '../shared/engineering.ts'
import './calculations.css'

const fmt = (n: number | null | undefined, u = '') => {
  if (n == null) return '—'
  const v =
    n !== 0 && Math.abs(n) < 0.001
      ? n.toExponential(2)
      : n.toLocaleString('en-US', {
          minimumFractionDigits: u === 'Ah' ? 2 : 0,
          maximumFractionDigits: 3,
        })
  return v + (u ? ' ' + u : '')
}
function Limit({ name, value: c, unit = 'mA' }: { name: string; value: Capacity; unit?: string }) {
  return (
    <div className="calcLimit">
      <strong>
        {name} <small>({unit})</small>
      </strong>
      {(
        [
          ['Used', c.used],
          ['Limit', c.limit],
          ['Reserved', c.reserve],
          ['Usable', c.usable],
          ['Remaining', c.remaining],
        ] as const
      ).map(([label, n]) => (
        <span key={label} className={n !== null && n < 0 ? 'negative' : ''}>
          <small>{label}</small>
          {fmt(n)}
        </span>
      ))}
    </div>
  )
}
function fields<T extends object>(obj: T, set: (next: T) => void) {
  function update(key: keyof T, value: number | string | undefined) {
    set({ ...obj, [key]: value })
  }
  function number(key: keyof T, label: string, min = 0, integer = false) {
    return (
      <label>
        {label}
        <input
          type="number"
          step={integer ? 1 : 'any'}
          min={min}
          max={key === 'factor' ? 10000 : 1e8}
          value={(obj[key] as number | undefined) ?? ''}
          placeholder="Unknown"
          onChange={(e) =>
            update(
              key,
              e.target.validity.valid && e.target.value !== '' ? e.target.valueAsNumber : undefined,
            )
          }
        />
      </label>
    )
  }
  function text(key: keyof T, label: string) {
    return (
      <label className="full">
        {label}
        <input
          maxLength={240}
          value={(obj[key] as string | undefined) ?? ''}
          onChange={(e) => update(key, e.target.value)}
        />
      </label>
    )
  }
  return { number, text }
}
type Props = {
  project: Project
  rev: number
  saving: boolean
  readOnly: boolean
  advanced: boolean
  actor: string
  close: () => void
  apply: (p: Project) => boolean
}
export function Calculations({ project, rev, saving, readOnly, advanced, actor, close, apply }: Props) {
  const [p, set] = useState(project)
  const [catalogFor, setCatalogFor] = useState('')
  const [tab, select] = useState('battery')
  const [invalid, setInvalid] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  const edited = project !== p
  const w = p.worksheet ?? {}
  const { number, text } = fields<NonNullable<Project['worksheet']>>(w, (worksheet) =>
    set({ ...p, worksheet }),
  )
  const result = calculate(p)
  const { issues, circuits } = result
  const failures = issues.filter((i) => i.exceeded).length
  const devices = p.floors.flatMap((f) => f.devices.map((d) => ({ d, f })))
  const routes = p.floors.flatMap((f) =>
    f.routes.filter(isCircuit).map((r) => ({ r, f })),
  )
  const engineering = p.engineering as Engineering | undefined
  const selections = engineering?.selections ?? []
  function deviceProvenance(device: Device) {
    const relevant = selections.filter((selection) => selection.content.target.kind === 'device' &&
      selection.content.target.id === device.id && selection.content.appliedFields.length)
    if (relevant.some((selection) => selection.content.model.verification === 'conflicting' ||
      selection.content.model.facts.some((fact) => fact.verification === 'conflicting'))) return 'Blocked by conflict'
    if (!relevant.length) return 'Manual'
    const sourced = new Set(relevant.flatMap((selection) => selection.content.appliedFields.map((field) => field.path)))
    const manual = Object.entries(device.load ?? {}).some(([key, value]) =>
      typeof value === 'number' && !sourced.has(key))
    return manual ? 'Mixed by explicit user action' : 'Catalog-derived'
  }
  const provenance = devices.map(({ d }) => deviceProvenance(d))
  const worksheetProvenance = provenance.includes('Blocked by conflict') ? 'Blocked by conflict'
    : provenance.includes('Mixed by explicit user action') ? 'Mixed by explicit user action'
      : provenance.includes('Catalog-derived') ? 'Catalog-derived' : 'Manual'
  function change(f: Floor, next: Floor) {
    set({ ...p, floors: p.floors.map((v) => (v === f ? next : v)) })
  }
  function go(key: string, target?: string) {
    select(key)
    requestAnimationFrame(() => {
      if (body.current) body.current.scrollTop = 0
      if (target) document.getElementById('row-' + target)?.focus()
    })
  }
  function cancel() {
    if (!edited || window.confirm('Discard your worksheet changes?')) close()
  }
  const tabs = [
    ['battery', 'Battery & supply'],
    ['devices', 'Devices · ' + devices.length],
    ['circuits', 'Circuits · ' + circuits.length],
    ['issues', 'Issues · ' + issues.length],
  ]
  return (
    <Modal title="Calculations" close={cancel}>
      <div className="calc">
        <div className="calcMeta">
          <span>
            {p.name} · {saving ? 'Unsaved' : 'Rev ' + rev}
            {edited ? ' · Editing' : ''}
          </span>
          <button onClick={() => go('issues')}>
            <TriangleAlert />
            <b>{result.state}</b>
            {failures > 0 && (
              <b className="negative">
                {failures} limit{failures === 1 ? '' : 's'} exceeded
              </b>
            )}
          </button>
        </div>
        <div className="calcReadout" aria-live="polite">
          <div>
            <small>
              <BatteryMedium />
              Battery estimate
            </small>
            <strong data-testid="estimate">{fmt(result.required, 'Ah')}</strong>
          </div>
          <div>
            <small>Standby</small>
            <strong>{fmt(result.standby, 'mA')}</strong>
          </div>
          <div>
            <small>Alarm</small>
            <strong>{fmt(result.alarm, 'mA')}</strong>
          </div>
          <div>
            <small>Battery remaining</small>
            <strong className={(result.batteryRemaining ?? 0) < 0 ? 'negative' : ''}>
              {fmt(result.batteryRemaining, 'Ah')}
            </strong>
          </div>
        </div>
        <nav aria-label="Calculation sections">
          {tabs.map(([key, label]) => (
            <button key={key} aria-pressed={key === tab} onClick={() => go(key)}>
              {label}
            </button>
          ))}
        </nav>
        <div
          className="calcBody"
          ref={body}
          onChange={(e) => setInvalid(!!e.currentTarget.querySelector('input:invalid'))}
        >
          <fieldset disabled={readOnly} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <div hidden={tab !== 'battery'}>
              <h3>Battery sizing</h3>
              <p>
                Enter the base load for one battery bank, excluding every symbol on the drawing. Add each
                symbol’s contribution on Devices. Leave unknowns blank.
              </p>
              <div className="calcFields">
                {number('standby', 'Base standby (mA)')}
                {number('alarm', 'Base alarm (mA)')}
                {number('hours', 'Standby (hours)', 0.000001)}
                {number('minutes', 'Alarm (minutes)', 0.000001)}
                {number('factor', 'Adjustment factor', 1)}
                {number('battery', 'Selected battery (Ah)', 0.000001)}
                {number('charger', 'Charger maximum (Ah)', 0.000001)}
                {text(
                  'source',
                  'Basis for durations, adjustment and ratings · document, revision and page',
                )}
              </div>
              <p>
                Studio adds 10% for expansion after your adjustment. Verify all inputs against the
                applicable requirements and equipment documents.
              </p>
              {advanced && (
                <div className="calcMath">
                  <b>Standby mA × hours ÷ 1,000 + alarm mA × minutes ÷ 60,000</b>
                  <div>
                    {fmt(result.standbyAh, 'Ah')} + {fmt(result.alarmAh, 'Ah')} → {fmt(result.raw, 'Ah')}{' '}
                    × {fmt(w.factor)} → {fmt(result.adjusted, 'Ah')} adjusted × 1.10 →{' '}
                    {fmt(result.required, 'Ah')}
                  </div>
                </div>
              )}
              <h3>Power supply & auxiliary output</h3>
              <p>
                Use simultaneous output loads on a single supply. Enter each load once in its own
                category. Battery currents are separate.
              </p>
              <div className="calcFields">
                {number('other', 'Other base load (mA)')}
                {number('aux', 'Base auxiliary (mA)')}
                {number('supplyLimit', 'Supply limit (mA)', 0.000001)}
                {number('auxLimit', 'Auxiliary limit (mA)', 0.000001)}
              </div>
              <Limit name="Power supply" value={result.supply} />
              <Limit name="Auxiliary" value={result.aux} />
              {advanced && (
                <p>
                  Supply load = other + auxiliary + NAC + SLC. Each output retains 10% of its entered
                  capacity for expansion. Countable reserves round up.
                </p>
              )}
            </div>
            <div hidden={tab !== 'devices'}>
              <h3>Device contributions</h3>
              <p>
                {devices.length
                  ? 'Enter total battery currents for each state and separate output loads. Use zero only for a known zero. Assign each nonzero circuit load to its route.'
                  : 'Place devices on your drawing to enter individual loads. Symbols have no assumed ratings.'}
              </p>
              {devices.map(({ d, f }) => {
                const load = d.load ?? {}
                function update(next: Device['load']) {
                  change(f, {
                    ...f,
                    devices: f.devices.map((v) => (v === d ? { ...d, load: next } : v)),
                  })
                }
                const field = fields<NonNullable<Device['load']>>(load, update)
                function route(kind: 'NAC' | 'SLC') {
                  const key = kind === 'NAC' ? 'nac' : 'slc'
                  const selected = load[key] ?? ''
                  const options = routes.filter(({ r }) => r.kind === kind)
                  return (
                    <label>
                      {kind} assignment
                      <select
                        value={selected}
                        onChange={(e) => update({ ...load, [key]: e.target.value || undefined })}
                      >
                        <option value="">Unassigned</option>
                        {selected && !options.some(({ r }) => r.id === selected) && (
                          <option value={selected}>Missing route</option>
                        )}
                        {options.map(({ r, f }) => (
                          <option key={r.id} value={r.id}>
                            {f.name} · {r.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                }
                return (
                  <div className="calcItem" tabIndex={-1} key={d.id} id={'row-' + d.id}>
                    <strong>
                      {f.name} · {d.label}
                    </strong>{' '}
                    <small>{symbols[d.kind]} · {deviceProvenance(d)}</small>
                    <button type="button" className="box" onClick={() => setCatalogFor(d.id)}>From catalog</button>
                    <div className="calcFields">
                      {field.number('standby', 'Device standby (mA)')}
                      {field.number('alarm', 'Device alarm (mA)')}
                      {field.number('aux', 'Auxiliary (mA)')}
                      {field.number('other', 'Other output (mA)')}
                      {field.number('nacMa', 'NAC (mA)')}
                      {route('NAC')}
                      {field.number('slcMa', 'SLC (mA)')}
                      {route('SLC')}
                      {field.number('addresses', 'SLC addresses', 0, true)}
                      {field.text('source', 'Model, source, revision and page')}
                    </div>
                    {selections.filter((selection) => selection.content.target.kind === 'device' &&
                      selection.content.target.id === d.id).at(-1)?.content.appliedFields.map((field) => (
                        <small className="catalogPrevious" key={field.factId}>
                          {field.previousValue !== null && <>Previous manual value: {field.previousValue} · </>}
                          {field.previousSource && <>Previous source: {field.previousSource} · </>}
                          Source fact: {field.factId}
                        </small>
                      ))}
                    {catalogFor === d.id && (
                      <CatalogSelection
                        project={p}
                        target={{ kind: 'device', id: d.id }}
                        actor={actor}
                        close={() => setCatalogFor('')}
                        applied={set}
                      />
                    )}
                  </div>
                )
              })}
            </div>

            <div hidden={tab !== 'circuits'}>
              <h3>Circuits & conductors</h3>
              <p>
                {routes.length
                  ? 'Each route represents one independent circuit in this worksheet. Assign loads on Devices and verify the actual wiring separately.'
                  : 'Draw SLC and NAC routes in Advanced mode. Confirm each scale, then assign devices.'}
              </p>
              {routes.map(({ r, f }, i) => {
                const c = r.circuit ?? {},
                  v = circuits[i]
                function update(next: Route['circuit']) {
                  change(f, {
                    ...f,
                    routes: f.routes.map((a) => (a === r ? { ...a, circuit: next } : a)),
                  })
                }
                const field = fields<NonNullable<Route['circuit']>>(c, update)
                return (
                  <div key={r.id} tabIndex={-1} id={'row-' + r.id} className="calcItem">
                    <strong>
                      {v.label} · {r.kind}
                    </strong>
                    <p>
                      Plan length <b>{fmt(v.plan, 'ft')}</b> · Estimated one-way run{' '}
                      <b>{fmt(v.installed, 'ft')}</b> · {v.members.length} assigned
                    </p>
                    {advanced && (
                      <p>
                        {v.members
                          .map(
                            (d) =>
                              d.label +
                              ' ' +
                              fmt(r.kind === 'NAC' ? d.load?.nacMa : d.load?.slcMa, 'mA'),
                          )
                          .join(' + ')}
                      </p>
                    )}
                    <div className="calcFields">
                      {field.number('limit', 'Circuit limit (mA)', 0.000001)}
                      {r.kind === 'SLC' && field.number('addresses', 'Address capacity', 1, true)}
                      {field.number('extra', 'Extra one-way length (ft)')}
                      {field.number('ampacity', 'Wire limit (mA)', 0.000001)}
                      {field.text('wire', 'Selected conductor · gauge, material and type')}
                      {field.text('source', 'Circuit and wire sources, revisions and pages')}
                    </div>
                    <Limit name={r.kind} value={v.load} />
                    {r.kind === 'SLC' ? (
                      <Limit name="SLC addresses" value={v.addresses} unit="count" />
                    ) : (
                      <>
                        <label className="layer">
                          <input
                            type="checkbox"
                            checked={!!c.radial}
                            onChange={(e) => update({ ...c, radial: e.target.checked })}
                          />
                          Model one DC radial pair with the full load at the end
                        </label>
                        <div className="calcFields">
                          {field.number('ohms', 'Conductor Ω / 1,000 ft', 0.000001)}
                          {field.number('volts', 'Source minimum (V)', 0.000001)}
                          {field.number('minimum', 'Device minimum (V)', 0.000001)}
                        </div>
                        <p>
                          Voltage drop <b>{fmt(v.drop, 'V')}</b> · End voltage <b>{fmt(v.end, 'V')}</b> ·
                          Margin{' '}
                          <b className={(v.margin ?? 0) < 0 ? 'negative' : ''}>{fmt(v.margin, 'V')}</b>
                        </p>
                        {advanced && (
                          <div className="calcMath">
                            Loop Ω = 2 × one-way ft × Ω per 1,000 ft ÷ 1,000 = {fmt(v.loop, 'Ω')}. Drop =
                            load in mA × loop Ω ÷ 1,000. End voltage = source − drop.
                          </div>
                        )}
                      </>
                    )}
                    <p>
                      Conductor current remaining{' '}
                      <b className={(v.wireRemaining ?? 0) < 0 ? 'negative' : ''}>
                        {fmt(v.wireRemaining, 'mA')}
                      </b>
                      . Verify wire suitability independently.
                    </p>
                  </div>
                )
              })}
            </div>
          </fieldset>
          <div hidden={tab !== 'circuits'}>
            <DeviceVoltage project={p} circuits={circuits} change={change} readOnly={readOnly} />
          </div>
          <div hidden={tab !== 'issues'}>
            <h3>Review inputs and limits</h3>
            <p>
              Choose an issue to open its inputs. A dash means the value is unavailable. Verify sources,
              jurisdiction, equipment compatibility and actual wiring before relying on any estimate.
            </p>
            {[...issues]
              .sort((a, b) => Number(b.exceeded) - Number(a.exceeded))
              .map((i, n) => (
                <button
                  className={'calcIssue ' + (i.exceeded ? 'negative' : '')}
                  key={n}
                  onClick={() =>
                    go(
                      i.target === 'battery'
                        ? 'battery'
                        : devices.some(({ d }) => d.id === i.target)
                          ? 'devices'
                          : 'circuits',
                      i.target,
                    )
                  }
                >
                  <strong>{i.label}</strong>
                  <span>{i.problem}</span>
                  <ChevronRight />
                </button>
              ))}
          </div>
        </div>
        <footer>
          <small>
            {readOnly
              ? 'Read-only. Close to check editing access.'
              : invalid
                ? 'Correct the highlighted inputs before applying.'
                : `${worksheetProvenance} · Professional review required`}
          </small>
          <button
            className="primary"
            disabled={readOnly || !edited || invalid}
            onClick={() => {
              if (apply(p)) close()
            }}
          >
            <Check />
            Apply changes
          </button>
        </footer>
      </div>
    </Modal>
  )
}
