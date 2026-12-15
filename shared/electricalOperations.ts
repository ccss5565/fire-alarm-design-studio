import Decimal from 'decimal.js'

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
export type RadialNacDeviceDropInput = {
  sourceV: string | null
  minimumV: string | null
  minimumSource: string | null
  ohmsPer1000Ft: string | null
  topology: 'radial' | 'branched-or-other'
  assignedDeviceIds: string[]
  entries: {
    deviceId: string
    segmentId: string
    lengthFt: string | null
    loadmA: string | null
  }[]
}
export type RadialNacDeviceDropRow = {
  deviceId: string
  segmentId: string
  segmentLengthFt: string | null
  segmentLoadmA: string | null
  segmentDropV: string | null
  deviceV: string | null
  minimumV: string | null
  marginV: string | null
  belowMinimum: boolean | null
}
export type RadialNacDeviceDropValues = {
  rows: RadialNacDeviceDropRow[]
  lowestMarginDeviceIds: string[]
  failingDeviceIds: string[]
  lowestMarginV: string | null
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



const uuidText = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function radialNacDeviceDrop(input: RadialNacDeviceDropInput): TypedResult<RadialNacDeviceDropValues> {
  const findings: CalculationFinding[] = []
  const sourceV = decimalInput(input.sourceV, 'sourceV', true)
  const minimumV = decimalInput(input.minimumV, 'minimumV', true)
  const ohmsPer1000Ft = decimalInput(input.ohmsPer1000Ft, 'ohmsPer1000Ft', true)
  findings.push(...collectFindings(sourceV, minimumV, ohmsPer1000Ft))
  if (typeof input.minimumSource !== 'string' || !input.minimumSource.trim()) {
    findings.push({ code: 'missing-input', path: 'minimumSource', message: 'minimumSource must identify the document, revision and pinpoint for the device minimum.' })
  }
  const entries = input.entries.map((entry, index) => ({
    ...entry,
    length: decimalInput(entry.lengthFt, `entries.${index}.lengthFt`, true),
    load: decimalInput(entry.loadmA, `entries.${index}.loadmA`),
  }))
  for (const entry of entries) findings.push(...collectFindings(entry.length, entry.load))

  const emptyRows = () => entries.map((entry) => ({
    deviceId: entry.deviceId,
    segmentId: entry.segmentId,
    segmentLengthFt: fixed(entry.length.value),
    segmentLoadmA: null,
    segmentDropV: null,
    deviceV: null,
    minimumV: fixed(minimumV.value),
    marginV: null,
    belowMinimum: null,
  }))
  const emptyValues = () => ({
    rows: emptyRows(), lowestMarginDeviceIds: [], failingDeviceIds: [], lowestMarginV: null,
  })
  if (input.topology !== 'radial') {
    findings.push({ code: 'unsupported-condition', path: 'topology', message: 'Only an explicit single radial DC-pair path supports device voltage breakdown.' })
    return { inputs: input, values: emptyValues(), findings, formulaId: 'radial-nac-device-drop@1' }
  }

  let identitiesValid = input.entries.length > 0 && input.assignedDeviceIds.length === input.entries.length
  const assigned = new Set(input.assignedDeviceIds)
  const seenDevices = new Set<string>()
  const seenSegments = new Set<string>()
  if (assigned.size !== input.assignedDeviceIds.length) identitiesValid = false
  entries.forEach((entry, index) => {
    if (!uuidText.test(entry.deviceId) || seenDevices.has(entry.deviceId) || !assigned.has(entry.deviceId)) {
      identitiesValid = false
      findings.push({ code: 'invalid-input', path: `entries.${index}.deviceId`, message: 'Each ordered entry must contain one unique device assigned to this NAC.' })
    }
    if (!uuidText.test(entry.segmentId) || seenSegments.has(entry.segmentId)) {
      identitiesValid = false
      findings.push({ code: 'invalid-input', path: `entries.${index}.segmentId`, message: 'Each preceding segment requires one unique persisted UUID.' })
    }
    seenDevices.add(entry.deviceId)
    seenSegments.add(entry.segmentId)
  })
  if (seenDevices.size !== assigned.size || [...assigned].some((id) => !seenDevices.has(id))) identitiesValid = false
  if (!identitiesValid) {
    findings.push({ code: 'invalid-input', path: 'entries', message: 'Ordered entries must be an exact permutation of the resolved devices assigned to this NAC.' })
    return { inputs: input, values: emptyValues(), findings, formulaId: 'radial-nac-device-drop@1' }
  }

  const segmentLoads = entries.map((_, index) => {
    const downstream = entries.slice(index).map((entry) => entry.load.value)
    return downstream.every((value) => value !== null)
      ? downstream.reduce((total, value) => total!.plus(value!), new CalculationDecimal(0))
      : null
  })
  let cumulativeDrop: InstanceType<typeof CalculationDecimal> | null = new CalculationDecimal(0)
  const rows: RadialNacDeviceDropRow[] = entries.map((entry, index) => {
    const loop = entry.length.value && ohmsPer1000Ft.value
      ? entry.length.value.times(ohmsPer1000Ft.value).div(500)
      : null
    const segmentDrop = loop && segmentLoads[index] ? loop.times(segmentLoads[index]).div(1000) : null
    cumulativeDrop = cumulativeDrop && segmentDrop ? cumulativeDrop.plus(segmentDrop) : null
    const deviceV = sourceV.value && cumulativeDrop ? sourceV.value.minus(cumulativeDrop) : null
    const margin = deviceV && minimumV.value && typeof input.minimumSource === 'string' && input.minimumSource.trim()
      ? deviceV.minus(minimumV.value)
      : null
    return {
      deviceId: entry.deviceId,
      segmentId: entry.segmentId,
      segmentLengthFt: fixed(entry.length.value),
      segmentLoadmA: fixed(segmentLoads[index]),
      segmentDropV: fixed(segmentDrop),
      deviceV: fixed(deviceV),
      minimumV: fixed(minimumV.value),
      marginV: fixed(margin),
      belowMinimum: margin ? margin.isNegative() : null,
    }
  })
  const classificationResolved = rows.length > 0 && rows.every((row) => row.marginV !== null)
  const margins = rows.map((row) => row.marginV === null ? null : new CalculationDecimal(row.marginV))
  const lowest = classificationResolved
    ? margins.reduce((current, value) => current === null || value!.lt(current) ? value : current, null)
    : null
  return {
    inputs: input,
    values: {
      rows,
      lowestMarginDeviceIds: lowest === null ? [] : rows.filter((_, index) => margins[index]!.eq(lowest)).map((row) => row.deviceId),
      failingDeviceIds: classificationResolved ? rows.filter((row) => row.belowMinimum === true).map((row) => row.deviceId) : [],
      lowestMarginV: fixed(lowest),
    },
    findings,
    formulaId: 'radial-nac-device-drop@1',
  }
}
