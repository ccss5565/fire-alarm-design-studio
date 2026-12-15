import { makeProject, uid } from '../../shared/design.ts'

export const minimumEvidence = 'Synthetic appliance schedule Rev 1, device table row D1-D3'

export function deviceVoltageProject({ name = 'Device voltage study', configured = true, minimum = 20 } = {}) {
  const project = makeProject(name)
  const floor = project.floors[0]
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 100, confirmed: true }
  const route = {
    id: uid(), label: 'N1', kind: 'NAC', locked: false,
    points: [{ x: 0, y: 0 }, { x: 350, y: 0 }],
    circuit: {
      source: 'Synthetic NAC and conductor schedule Rev 1, N1',
      wire: 'Synthetic copper DC pair', ampacity: 900, limit: 800,
      extra: 0, ohms: 5, volts: 24, minimum, radial: true,
    },
  }
  const specifications = [
    { label: 'D1', nacMa: 100, lengthFt: 100 },
    { label: 'D2', nacMa: 200, lengthFt: 50 },
    { label: 'D3', nacMa: 300, lengthFt: 200 },
  ]
  const devices = specifications.map((specification, index) => ({
    id: uid(), kind: 'HS', angle: 0, label: specification.label,
    at: { x: 100 + index * 20, y: 100 }, locked: false,
    load: {
      source: 'Synthetic appliance schedule Rev 1, ' + specification.label,
      standby: 0, alarm: 0, aux: 0, other: 0,
      nacMa: specification.nacMa, slcMa: 0, addresses: 0, nac: route.id,
    },
  }))
  if (configured) {
    route.circuit.minimumSource = minimumEvidence
    route.circuit.devicePath = {
      topology: 'radial',
      entries: devices.map((device, index) => ({
        deviceId: device.id, segmentId: uid(), lengthFt: specifications[index].lengthFt,
      })),
    }
  }
  floor.devices.push(...devices)
  floor.routes.push(route)
  project.worksheet = {
    source: 'Synthetic worksheet Rev 1', standby: 0, alarm: 0,
    hours: 24, minutes: 5, factor: 1.2, battery: 7, charger: 10,
    supplyLimit: 2000, auxLimit: 100, other: 0, aux: 0,
  }
  return project
}
