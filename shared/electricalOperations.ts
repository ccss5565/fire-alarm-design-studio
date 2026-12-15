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

