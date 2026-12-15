import test from 'node:test'
import assert from 'node:assert/strict'
import { batterySample, sample } from '../src/sample.ts'
import { projectSchema } from '../shared/design.ts'
import { calculate } from '../shared/electrical.ts'

test('Juniper Office is an independent synthetic battery worksheet fixture', () => {
  const project = batterySample()
  assert.equal(project.name, 'Juniper Office')
  assert.equal(project.work, 'New construction')
  assert.equal(project.occupancy, 'Office')
  assert.equal(project.floors.length, 1)
  assert.equal(project.floors[0].base, 'office')
  assert.equal(project.floors[0].devices.length, 21)
  assert.equal(project.floors[0].routes.length, 5)
  assert.deepEqual(project.worksheet, {
    standby: 200,
    alarm: 600,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 7,
    charger: 8,
    source: 'Synthetic battery arithmetic fixture; not equipment documentation.',
  })
  for (const device of project.floors[0].devices) {
    assert.deepEqual(device.load, {
      standby: 0,
      alarm: 0,
      source: 'Synthetic zero-load base arithmetic fixture; not equipment data.',
    })
  }
  assert.doesNotThrow(() => projectSchema.parse(project))

  const result = calculate(project)
  assert.equal(result.standbyAh, 4.8)
  assert.equal(result.alarmAh, 0.1)
  assert.equal(result.raw, 4.9)
  assert.equal(result.adjusted, 5.88)
  assert.equal(result.required, 6.468)
  assert.equal(result.batteryRemaining, 0.532)

  const copy = batterySample()
  assert.notEqual(copy.id, project.id)
  assert.notEqual(copy.floors[0].id, project.floors[0].id)
  assert.notEqual(copy.floors[0].devices[0].id, project.floors[0].devices[0].id)
  copy.worksheet.battery = 9
  assert.equal(project.worksheet.battery, 7)

  assert.equal(sample().worksheet, undefined)
  assert.equal(sample(true).worksheet, undefined)
})
