import { makeProject, uid, type Device, type Route, type Project } from '../shared/design.ts'
export function sample(clinic = false): Project {
  const p = makeProject(clinic ? 'Oakwood Clinic' : 'Meridian Commons')
  p.work = clinic ? 'Existing system' : 'New construction'
  p.occupancy = clinic ? 'Medical office' : 'Office'
  const floor = p.floors[0]
  floor.name = clinic ? 'Main floor' : 'Level 1'
  floor.base = clinic ? 'clinic' : 'office'
  const pts: [Device['kind'], number, number][] = [
    ['S', 165, 160],
    ['S', 352, 160],
    ['S', 545, 160],
    ['S', 740, 160],
    [clinic ? 'S' : 'H', 930, 160],
    ['S', 240, 323],
    ['S', 545, 323],
    ['S', 860, 323],
    ['S', 190, 465],
    ['S', 437, 465],
    ['S', 730, 465],
    ['H', 945, 465],
    ['F', 90, 356],
    ['F', 1010, 356],
    ['F', 485, 580],
    ['P', 360, 400],
    ['HS', 280, 292],
    ['HS', 650, 292],
    ['HS', 968, 292],
    ['V', 90, 438],
    ['HS', 811, 438],
  ]
  floor.devices = pts.map(([kind, x, y], i) => ({
    kind,
    at: { x, y },
    id: uid(),
    angle: 0,
    locked: false,
    label: kind + '-' + String(i + 1).padStart(2, '0'),
  }))
  const path = (kind: Route['kind'], coords: number[][], n: number): Route => ({
    kind,
    id: uid(),
    label: kind + '-' + n,
    locked: false,
    points: coords.map(([x, y]) => ({ x, y })),
  })
  floor.routes = [
    path(
      'SLC',
      [
        [360, 400],
        [360, 323],
        [109, 323],
        [109, 160],
        [999, 160],
        [999, 323],
        [415, 323],
        [415, 400],
        [360, 400],
      ],
      1,
    ),
    path(
      'SLC',
      [
        [360, 400],
        [360, 465],
        [119, 465],
        [119, 548],
        [997, 548],
        [997, 465],
        [360, 465],
      ],
      2,
    ),
    path(
      'NAC',
      [
        [360, 400],
        [360, 344],
        [280, 344],
        [280, 292],
        [968, 292],
      ],
      1,
    ),
    path(
      'NAC',
      [
        [360, 400],
        [360, 438],
        [90, 438],
      ],
      2,
    ),
    path(
      'NAC',
      [
        [360, 400],
        [605, 400],
        [605, 438],
        [811, 438],
      ],
      3,
    ),
  ]
  if (clinic) {
    floor.routes = floor.routes.filter((_, i) => i !== 1 && i !== 3)
    floor.devices = floor.devices.filter((d) => d.kind !== 'H' && d.kind !== 'V' && d.at.y !== 465)
  }
  return p
}

export function batterySample(): Project {
  const p = sample()
  p.name = 'Juniper Office'
  p.floors[0].devices = p.floors[0].devices.map((device) => ({
    ...device,
    load: {
      standby: 0,
      alarm: 0,
      source: 'Synthetic zero-load base arithmetic fixture; not equipment data.',
    },
  }))
  p.worksheet = {
    standby: 200,
    alarm: 600,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 7,
    charger: 8,
    source: 'Synthetic battery arithmetic fixture; not equipment documentation.',
  }
  return p
}
