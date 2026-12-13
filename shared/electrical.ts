import { isCircuit } from '../shared/geometry.ts'
import Decimal from 'decimal.js'
import { lengthFeet, type Project, type Device } from './design.ts'
import { activeScale } from './scales.ts'

type Value = number | null
type Issue = { target: string; label: string; problem: string; exceeded: boolean }
// Use decimal arithmetic at rating boundaries. Presentation rounding is separate.
const product = (a: number, b: number, divisor = 1) =>
  new Decimal(a).times(b).dividedBy(divisor).toNumber()
function sum(values: (number | undefined | null)[]): Value {
  let total = new Decimal(0)
  for (const value of values) {
    if (value == null) return null
    total = total.plus(value)
  }
  return total.toNumber()
}
const difference = (a?: Value, b?: Value) =>
  a == null || b == null ? null : new Decimal(a).minus(b).toNumber()
export function capacity(used: Value, rating?: number, discrete = false) {
  const limit = rating ?? null
  const reserve = limit === null ? null : discrete ? Math.ceil(limit / 10) : product(limit, 1, 10)
  const usable = difference(limit, reserve)
  return { used, limit, reserve, usable, remaining: difference(usable, used) }
}
export type Capacity = ReturnType<typeof capacity>

export function calculate(project: Project) {
  const w = project.worksheet ?? {}
  const issues: Issue[] = []
  const issue = (target: string, label: string, problem: string, exceeded = false) =>
    issues.push({ target, label, problem, exceeded })
  function checkLimit(c: Capacity, target: string, label: string, what: string) {
    if (c.remaining !== null && c.remaining < 0)
      issue(
        target,
        label,
        what +
          (c.limit! < c.used! ? ' exceeds the entered rating.' : ' uses the 10% expansion reserve.'),
        true,
      )
  }
  const devices = project.floors.flatMap((f) => f.devices.map((device) => ({ device, floor: f.name })))
  const routes = project.floors.flatMap((f) =>
    f.routes.filter(isCircuit).map((route) => ({ route, floor: f })),
  )
  const types = new Map(routes.map(({ route }) => [route.id, route.kind]))
  const linked = new Map<string, Device[]>()
  const uncertain = new Set<string>()
  const loads = devices.map(({ device }) => device.load)
  const standby = sum([w.standby, ...loads.map((l) => l?.standby)])
  const alarm = sum([w.alarm, ...loads.map((l) => l?.alarm)])
  const standbyAh = standby !== null && w.hours ? product(standby, w.hours, 1000) : null
  const alarmAh = alarm !== null && w.minutes ? product(alarm, w.minutes, 60000) : null
  const raw = sum([standbyAh, alarmAh])
  const adjusted = raw !== null && w.factor ? product(raw, w.factor) : null
  const required = adjusted === null ? null : product(adjusted, 1.1)
  const batteryRemaining = difference(w.battery, required)
  const aux = capacity(sum([w.aux, ...loads.map((l) => l?.aux)]), w.auxLimit)
  const supply = capacity(
    sum([aux.used, w.other, ...loads.flatMap((l) => [l?.other, l?.nacMa, l?.slcMa])]),
    w.supplyLimit,
  )
  const base = (message: string, exceeded = false) =>
    issue('battery', 'Battery & supply', message, exceeded)
  if (w.standby == null || w.alarm == null) base('Enter base standby and alarm current.')
  if (!w.hours || !w.minutes || !w.factor) base('Enter both durations and the adjustment factor.')
  if (!w.battery || !w.charger) base('Enter selected battery and charger maximum.')
  if (!w.source?.trim()) base('Record the basis for durations, ratings and adjustment with revisions.')
  if (w.other == null || w.aux == null || !w.auxLimit || !w.supplyLimit)
    base('Enter base output loads and supply limits.')
  if (batteryRemaining !== null && batteryRemaining < 0)
    base('Selected battery falls below the estimate with reserve.', true)
  if (w.charger != null && ((w.battery ?? 0) > w.charger || (required ?? 0) > w.charger))
    base('Battery selection or estimate exceeds the entered charger maximum.', true)
  checkLimit(aux, 'battery', 'Auxiliary power', 'Auxiliary load')
  checkLimit(supply, 'battery', 'Power supply', 'Supply load')
  for (const { device: d, floor } of devices) {
    const l = d.load ?? {}
    const problem = (text: string) => issue(d.id, floor + ' · ' + d.label, text)
    if (!l.source?.trim()) problem('Add the device model, source and revision.')
    if ([l.standby, l.alarm, l.aux, l.other, l.nacMa, l.slcMa, l.addresses].some((v) => v == null))
      problem('Complete each current and address count. Use zero only when known.')
    for (const kind of ['NAC', 'SLC'] as const) {
      const id = kind === 'NAC' ? l.nac : l.slc
      const current = kind === 'NAC' ? l.nacMa : l.slcMa
      const unknown = current == null || (kind === 'SLC' && l.addresses == null)
      const needed = (current ?? 0) > 0 || (kind === 'SLC' && (l.addresses ?? 0) > 0)
      if (id && types.get(id) === kind) {
        const group = linked.get(id) ?? []
        group.push(d)
        linked.set(id, group)
      } else if (id || needed || unknown) {
        uncertain.add(kind)
        if (id || needed) problem('Choose an existing ' + kind + ' route or correct the load.')
      }
    }
  }
  const circuits = routes.map(({ route: r, floor: f }) => {
    const label = f.name + ' · ' + r.label
    const warn = (msg: string, exceeded = false) => issue(r.id, label, msg, exceeded)
    const c = r.circuit ?? {},
      nac = r.kind === 'NAC'
    const members = linked.get(r.id) ?? []
    const unresolved = uncertain.has(r.kind) || !members.length
    const load = capacity(
      unresolved ? null : sum(members.map((d) => (nac ? d.load?.nacMa : d.load?.slcMa))),
      c.limit,
    )
    const addresses = capacity(
      nac || unresolved ? null : sum(members.map((d) => d.load?.addresses)),
      c.addresses,
      true,
    )
    const plan = activeScale(f, r.points)?.confirmed === true ? lengthFeet(f, r.points) || null : null
    const installed = sum([plan, c.extra])
    const loop = nac && c.radial && installed !== null && c.ohms ? product(installed, c.ohms, 500) : null
    const drop = loop !== null && load.used !== null ? product(loop, load.used, 1000) : null
    const end = difference(c.volts, drop),
      margin = difference(end, c.minimum)
    const wireRemaining = difference(c.ampacity, load.used)
    if (uncertain.has(r.kind)) warn('Resolve missing ' + r.kind + ' inputs or assignments on Devices.')
    if (!members.length) warn('Assign devices to this circuit on Devices.')
    if (!c.limit || (!nac && !c.addresses)) warn('Enter the circuit limits.')
    if (!c.source?.trim() || !c.wire?.trim() || !c.ampacity)
      warn('Identify the conductor, allowable current and source revision.')
    if (plan === null || plan === 0) warn('Confirm a nonzero plan length within one calibrated area.')
    if (c.extra == null) warn('Enter extra one-way length for rises, drops and slack.')
    if (nac && (!c.radial || !c.ohms || !c.volts || !c.minimum))
      warn('Confirm the radial model and supply resistance and voltage inputs.')
    if (nac && c.minimum && c.volts && c.minimum > c.volts)
      warn('Minimum voltage exceeds source voltage.', true)
    else if (margin !== null && margin < 0) warn('End voltage below the entered minimum.', true)
    if (wireRemaining !== null && wireRemaining < 0) warn('Load exceeds entered conductor rating.', true)
    checkLimit(load, r.id, label, 'Circuit current')
    if (!nac) checkLimit(addresses, r.id, label, 'Address count')
    return {
      id: r.id,
      label,
      kind: r.kind,
      members,
      plan,
      installed,
      load,
      addresses,
      loop,
      drop,
      end,
      margin,
      wireRemaining,
    }
  })
  if (!routes.length)
    issue('circuits', 'Circuits', 'Draw routes and assign loads to evaluate NAC or SLC limits.')
  const state = issues.some((i) => !i.exceeded)
    ? 'Insufficient Information'
    : 'Requires Professional Review'
  return {
    state,
    issues,
    standby,
    alarm,
    standbyAh,
    alarmAh,
    raw,
    adjusted,
    required,
    batteryRemaining,
    aux,
    supply,
    circuits,
  }
}
