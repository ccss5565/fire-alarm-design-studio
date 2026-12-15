import Decimal from 'decimal.js'
import type { Device, Project, Route } from './design.ts'
import {
  radialNacDeviceDrop,
  type CalculationFinding,
  type RadialNacDeviceDropRow,
} from './electricalOperations.ts'

export type DeviceVoltageRow = RadialNacDeviceDropRow & {
  floorId: string
  floorName: string
  deviceLabel: string
}
export type DeviceVoltageResult = {
  formulaId: 'radial-nac-device-drop@1'
  status: 'not-configured' | 'resolved' | 'unresolved' | 'unsupported'
  sourceV: string | null
  minimumV: string | null
  minimumSource: string | null
  conductor: {
    description: string | null
    ohmsPer1000Ft: string | null
    source: string | null
    assumptions: string[]
  }
  rows: DeviceVoltageRow[]
  lowestMarginDeviceIds: string[]
  failingDeviceIds: string[]
  lowestMarginV: string | null
  findings: CalculationFinding[]
}

const numberDecimal = (value: number | undefined) => value === undefined ? null : new Decimal(value).toFixed()
const assumptions = [
  'One explicit DC outgoing/return conductor pair.',
  'Each segment carries its device and every downstream device.',
  'Order and lengths are explicit inputs, never inferred from drawing geometry.',
]

export function projectDeviceVoltage({ project, route, members }: {
  project: Project
  route: Route
  members: Device[]
}): DeviceVoltageResult {
  const circuit = route.circuit ?? {}
  const base = {
    formulaId: 'radial-nac-device-drop@1' as const,
    sourceV: numberDecimal(circuit.volts),
    minimumV: numberDecimal(circuit.minimum),
    minimumSource: circuit.minimumSource ?? null,
    conductor: {
      description: circuit.wire ?? null,
      ohmsPer1000Ft: numberDecimal(circuit.ohms),
      source: circuit.source ?? null,
      assumptions,
    },
  }
  if (!circuit.devicePath) {
    return {
      ...base, status: 'not-configured', rows: [], lowestMarginDeviceIds: [],
      failingDeviceIds: [], lowestMarginV: null, findings: [],
    }
  }
  const contexts = new Map(project.floors.flatMap((candidateFloor) =>
    candidateFloor.devices.map((device) => [device.id, { device, floor: candidateFloor }] as const)))
  const calculated = radialNacDeviceDrop({
    sourceV: base.sourceV,
    minimumV: base.minimumV,
    minimumSource: base.minimumSource,
    ohmsPer1000Ft: base.conductor.ohmsPer1000Ft,
    topology: circuit.devicePath.topology,
    assignedDeviceIds: members.map((device) => device.id),
    entries: circuit.devicePath.entries.map((entry) => ({
      deviceId: entry.deviceId,
      segmentId: entry.segmentId,
      lengthFt: numberDecimal(entry.lengthFt),
      loadmA: numberDecimal(contexts.get(entry.deviceId)?.device.load?.nacMa),
    })),
  })
  const rows = calculated.values.rows.map((row) => {
    const context = contexts.get(row.deviceId)
    return {
      ...row,
      floorId: context?.floor.id ?? '',
      floorName: context?.floor.name ?? 'Unknown floor',
      deviceLabel: context?.device.label ?? 'Unknown device',
    }
  })
  const resolved = calculated.findings.length === 0 && rows.length > 0 && rows.every((row) =>
    row.minimumV !== null && row.marginV !== null && row.belowMinimum !== null)
  return {
    ...base,
    status: circuit.devicePath.topology === 'branched-or-other' ? 'unsupported' : resolved ? 'resolved' : 'unresolved',
    rows,
    lowestMarginDeviceIds: calculated.values.lowestMarginDeviceIds,
    failingDeviceIds: calculated.values.failingDeviceIds,
    lowestMarginV: calculated.values.lowestMarginV,
    findings: calculated.findings.map((finding) => ({
      ...finding, path: `routes.${route.id}.${finding.path}`,
    })),
  }
}
