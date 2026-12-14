import { isCircuit } from '../shared/geometry.ts'
import Decimal from 'decimal.js'
import { lengthFeet, type Project, type Device } from './design.ts'
import { activeScale } from './scales.ts'

type Value = number | null
type Issue = { target: string; label: string; problem: string; exceeded: boolean }

export type CalculationFinding = {
  code: 'missing-input' | 'invalid-input' | 'unsupported-condition'
  path: string
  message: string
}
export type TypedResult<T> = {
  inputs: unknown
  values: T
  findings: CalculationFinding[]
  formulaId: string
}

const CalculationDecimal = Decimal.clone({ precision: 40 })
const canonicalDecimal = /^(?:0|[1-9]\d*)(?:\.\d+)?$/

function decimalInput(value: unknown, path: string, positive = false) {
  if (value === null || value === undefined) {
    return {
      value: null,
      finding: { code: 'missing-input' as const, path, message: `${path} is required.` },
    }
  }
  if (typeof value !== 'string' || !canonicalDecimal.test(value)) {
    return {
      value: null,
      finding: { code: 'invalid-input' as const, path, message: `${path} must be a canonical nonnegative decimal string.` },
    }
  }
  const decimal = new CalculationDecimal(value)
  if (positive && decimal.isZero()) {
    return {
      value: null,
      finding: { code: 'invalid-input' as const, path, message: `${path} must be greater than zero.` },
    }
  }
  return { value: decimal, finding: null }
}

function integerInput(value: unknown, path: string) {
  if (value === null || value === undefined) {
    return {
      value: null,
      finding: { code: 'missing-input' as const, path, message: `${path} is required.` },
    }
  }
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    return {
      value: null,
      finding: { code: 'invalid-input' as const, path, message: `${path} must be a safe nonnegative integer.` },
    }
  }
  return { value, finding: null }
}

function collectFindings(...inputs: { finding: CalculationFinding | null }[]) {
  return inputs.flatMap((input) => input.finding ? [input.finding] : [])
}
const fixed = (value: InstanceType<typeof CalculationDecimal> | null) => value?.toFixed() ?? null

export function batteryCapacity(input: {
  standbyA: string | null
  standbyHours: string | null
  alarmA: string | null
  alarmMinutes: string | null
  factor: string | null
}): TypedResult<{
  standbyAh: string | null
  alarmAh: string | null
  rawAh: string | null
  adjustedAh: string | null
  studioReserveAh: string | null
  requiredAh: string | null
}> {
  const standbyA = decimalInput(input.standbyA, 'standbyA')
  const standbyHours = decimalInput(input.standbyHours, 'standbyHours', true)
  const alarmA = decimalInput(input.alarmA, 'alarmA')
  const alarmMinutes = decimalInput(input.alarmMinutes, 'alarmMinutes', true)
  const factor = decimalInput(input.factor, 'factor', true)
  const standbyAh = standbyA.value && standbyHours.value ? standbyA.value.times(standbyHours.value) : null
  const alarmAh = alarmA.value && alarmMinutes.value ? alarmA.value.times(alarmMinutes.value).div(60) : null
  const rawAh = standbyAh && alarmAh ? standbyAh.plus(alarmAh) : null
  const adjustedAh = rawAh && factor.value ? rawAh.times(factor.value) : null
  const studioReserveAh = adjustedAh?.times('0.1') ?? null
  const requiredAh = adjustedAh && studioReserveAh ? adjustedAh.plus(studioReserveAh) : null
  return {
    inputs: input,
    values: {
      standbyAh: fixed(standbyAh),
      alarmAh: fixed(alarmAh),
      rawAh: fixed(rawAh),
      adjustedAh: fixed(adjustedAh),
      studioReserveAh: fixed(studioReserveAh),
      requiredAh: fixed(requiredAh),
    },
    findings: collectFindings(standbyA, standbyHours, alarmA, alarmMinutes, factor),
    formulaId: 'battery-capacity@1',
  }
}

export function continuousCapacity(input: {
  used: string | null
  limit: string | null
  unit: 'A' | 'mA'
}): TypedResult<{
  used: string | null
  limit: string | null
  reserve: string | null
  usable: string | null
  remaining: string | null
  unit: 'A' | 'mA'
}> {
  const used = decimalInput(input.used, 'used')
  const limit = decimalInput(input.limit, 'limit')
  const findings = collectFindings(used, limit)
  if (input.unit !== 'A' && input.unit !== 'mA') {
    findings.push({ code: 'invalid-input', path: 'unit', message: 'Continuous capacity supports only A or mA.' })
    return {
      inputs: input,
      values: { used: null, limit: null, reserve: null, usable: null, remaining: null, unit: input.unit },
      findings,
      formulaId: 'continuous-capacity@1',
    }
  }
  const reserve = limit.value?.times('0.1') ?? null
  const usable = limit.value && reserve ? limit.value.minus(reserve) : null
  const remaining = usable && used.value ? usable.minus(used.value) : null
  return {
    inputs: input,
    values: {
      used: fixed(used.value),
      limit: fixed(limit.value),
      reserve: fixed(reserve),
      usable: fixed(usable),
      remaining: fixed(remaining),
      unit: input.unit,
    },
    findings,
    formulaId: 'continuous-capacity@1',
  }
}

export function discreteCapacity(input: {
  used: number | null
  limit: number | null
}): TypedResult<{
  used: number | null
  limit: number | null
  reserve: number | null
  usable: number | null
  remaining: number | null
  unit: 'count'
}> {
  const used = integerInput(input.used, 'used')
  const limit = integerInput(input.limit, 'limit')
  const remainder = limit.value === null ? null : limit.value % 10
  const reserve = limit.value === null || remainder === null
    ? null
    : (limit.value - remainder) / 10 + (remainder === 0 ? 0 : 1)
  const usable = limit.value === null || reserve === null ? null : limit.value - reserve
  const remaining = usable === null || used.value === null ? null : usable - used.value
  return {
    inputs: input,
    values: {
      used: used.value,
      limit: limit.value,
      reserve,
      usable,
      remaining,
      unit: 'count',
    },
    findings: collectFindings(used, limit),
    formulaId: 'discrete-capacity@1',
  }
}

export function radialNacDrop(input: {
  planFt: string | null
  extraFt: string | null
  ohmsPer1000Ft: string | null
  loadmA: string | null
  sourceV: string | null
  minimumV: string | null
  radialConfirmed: boolean
  assignmentsResolved: boolean
}): TypedResult<{
  oneWayFt: string | null
  loopOhms: string | null
  dropV: string | null
  endV: string | null
  marginV: string | null
}> {
  const conditions = [
    !input.radialConfirmed
      ? { code: 'unsupported-condition' as const, path: 'radialConfirmed', message: 'Confirm the far-end radial DC-pair model before calculating.' }
      : null,
    !input.assignmentsResolved
      ? { code: 'unsupported-condition' as const, path: 'assignmentsResolved', message: 'Resolve every device assignment before calculating.' }
      : null,
  ].flatMap((finding) => finding ? [finding] : [])
  if (conditions.length) {
    return {
      inputs: input,
      values: { oneWayFt: null, loopOhms: null, dropV: null, endV: null, marginV: null },
      findings: conditions,
      formulaId: 'radial-nac-drop@1',
    }
  }
  const planFt = decimalInput(input.planFt, 'planFt', true)
  const extraFt = decimalInput(input.extraFt, 'extraFt')
  const ohmsPer1000Ft = decimalInput(input.ohmsPer1000Ft, 'ohmsPer1000Ft', true)
  const loadmA = decimalInput(input.loadmA, 'loadmA')
  const sourceV = decimalInput(input.sourceV, 'sourceV', true)
  const minimumV = decimalInput(input.minimumV, 'minimumV', true)
  const oneWayFt = planFt.value && extraFt.value ? planFt.value.plus(extraFt.value) : null
  const loopOhms = oneWayFt && ohmsPer1000Ft.value ? oneWayFt.times(ohmsPer1000Ft.value).div(500) : null
  const dropV = loopOhms && loadmA.value ? loopOhms.times(loadmA.value).div(1000) : null
  const endV = sourceV.value && dropV ? sourceV.value.minus(dropV) : null
  const marginV = endV && minimumV.value ? endV.minus(minimumV.value) : null
  return {
    inputs: input,
    values: {
      oneWayFt: fixed(oneWayFt),
      loopOhms: fixed(loopOhms),
      dropV: fixed(dropV),
      endV: fixed(endV),
      marginV: fixed(marginV),
    },
    findings: collectFindings(planFt, extraFt, ohmsPer1000Ft, loadmA, sourceV, minimumV),
    formulaId: 'radial-nac-drop@1',
  }
}

// Use decimal arithmetic at rating boundaries. Presentation rounding is separate.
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
const legacyDecimal = (value: Value) => value === null ? null : new Decimal(value).toFixed()
const legacyMilliampsToAmps = (value: Value) => value === null ? null : new Decimal(value).div(1000).toFixed()
const legacyNumber = (value: string | null) => value === null ? null : Number(value)
export function capacity(used: Value, rating?: number, discrete = false) {
  const limit = rating ?? null
  if (discrete) {
    const result = discreteCapacity({ used, limit }).values
    return {
      used: result.used,
      limit: result.limit,
      reserve: result.reserve,
      usable: result.usable,
      remaining: result.remaining,
    }
  }
  const result = continuousCapacity({
    used: legacyDecimal(used),
    limit: legacyDecimal(limit),
    unit: 'A',
  }).values
  return {
    used: legacyNumber(result.used),
    limit: legacyNumber(result.limit),
    reserve: legacyNumber(result.reserve),
    usable: legacyNumber(result.usable),
    remaining: legacyNumber(result.remaining),
  }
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
  const battery = batteryCapacity({
    standbyA: legacyMilliampsToAmps(standby),
    standbyHours: legacyDecimal(w.hours ?? null),
    alarmA: legacyMilliampsToAmps(alarm),
    alarmMinutes: legacyDecimal(w.minutes ?? null),
    factor: legacyDecimal(w.factor ?? null),
  }).values
  const standbyAh = legacyNumber(battery.standbyAh)
  const alarmAh = legacyNumber(battery.alarmAh)
  const raw = legacyNumber(battery.rawAh)
  const adjusted = legacyNumber(battery.adjustedAh)
  const required = legacyNumber(battery.requiredAh)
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
    const radial = radialNacDrop({
      planFt: legacyDecimal(plan),
      extraFt: legacyDecimal(c.extra ?? null),
      ohmsPer1000Ft: legacyDecimal(c.ohms ?? null),
      loadmA: legacyDecimal(load.used),
      sourceV: legacyDecimal(c.volts ?? null),
      minimumV: legacyDecimal(c.minimum ?? null),
      radialConfirmed: nac && c.radial === true,
      assignmentsResolved: !unresolved,
    }).values
    const installed = nac ? legacyNumber(radial.oneWayFt) : sum([plan, c.extra])
    const loop = legacyNumber(radial.loopOhms)
    const drop = legacyNumber(radial.dropV)
    const end = legacyNumber(radial.endV)
    const margin = legacyNumber(radial.marginV)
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
