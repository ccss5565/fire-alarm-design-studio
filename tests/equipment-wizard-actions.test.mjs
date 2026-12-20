import test from 'node:test'
import assert from 'node:assert/strict'
import { contentDigest } from '../shared/canonical.ts'
import { stageExistingWizard, stageGeneratedWizard } from '../src/equipmentWizardActions.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { combinedPlacementEquipmentFixture } from './fixtures/placement-decision.mjs'
import {
  syntheticCatalogPackage,
  syntheticMissingRequired,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'

async function stageWithCurrent(value) {
  const fixture = await combinedPlacementEquipmentFixture()
  const pkg = fixture.pkg
  const model = pkg.models.find((candidate) => candidate.id === fixture.model.id)
  const current = model.facts.find((fact) => fact.fieldPath === 'nacCurrent')
  const configuration = model.configurations[0]
  current.value = value
  const { digest: _configurationDigest, ...unsignedConfiguration } = configuration
  configuration.digest = await contentDigest(unsignedConfiguration)
  const { digest: _packageDigest, ...unsignedPackage } = pkg
  pkg.digest = await contentDigest(unsignedPackage)
  const packagePin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
  fixture.project.engineering.catalogPackages = [packagePin]
  const staging = await stageGeneratedWizard({
    project: fixture.project,
    baseRevision: 7,
    roomId: fixture.room.id,
    routeId: fixture.route.routeId,
    panel: {
      package: packagePin,
      modelId: fixture.candidate.panel.modelId,
      modelRevision: fixture.candidate.panel.modelRevision,
    },
    appliance: { package: packagePin, modelId: model.id, modelRevision: model.revision },
    configuration: {
      id: configuration.id,
      revision: configuration.revision,
      digest: configuration.digest,
    },
    packages: [pkg],
    evidence: fixture.evidence,
    actor: fixture.actor,
  })
  return { fixture, staging }
}

function generatedDevices(staging) {
  return staging.previewProject.floors[0].devices.filter((device) =>
    staging.placement.deviceIds.includes(device.id))
}

test('generated staging keeps acceptance identity in the draft and no acceptance result in placement', async () => {
  const { staging } = await stageWithCurrent('61')
  assert.ok(staging.draft.acceptanceId)
  assert.ok(staging.placement)
  assert.equal('acceptance' in staging.placement, false)
  assert.equal(staging.placement.proposal.generatedAt, staging.draft.candidateTimestamp)
})

test('generated staging preserves explicit zero current through preview and route arithmetic', async () => {
  const { staging } = await stageWithCurrent('0')
  const generated = generatedDevices(staging)
  assert.equal(generated.length, staging.placement.deviceIds.length)
  assert.ok(generated.every((device) => device.load.nacMa === 0))
  assert.equal(staging.route.selectedDeviceContributionMa, '0')
  assert.equal(staging.route.fullRoute.load.used, 0)
  assert.equal(staging.route.fullRoute.drop, 0)
  assert.equal(staging.acceptable, true)
})

test('Existing evidence preview leaves missing sourced current absent rather than defaulting it to zero', async () => {
  const fixture = await combinedPlacementEquipmentFixture()
  const pkg = structuredClone(syntheticCatalogPackage)
  const packagePin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
  const deviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa103'
  fixture.project.floors[0].devices = [{
    id: deviceId, label: 'SYNTHETIC missing-current target', kind: 'HS',
    at: { x: 175, y: 175 }, angle: 0, locked: false,
    load: {
      nac: fixture.route.routeId, standby: 0, alarm: 0, aux: 0, other: 0, slcMa: 0, addresses: 0,
      source: 'SYNTHETIC missing-current target · Rev 1',
    },
  }]
  const route = {
    ...fixture.route,
    membershipDigest: await routeMembershipDigest(
      fixture.project, fixture.route.floorId, fixture.route.routeId,
    ),
  }
  const configuration = syntheticMissingRequired.configurations[0]
  const staging = await stageExistingWizard({
    project: fixture.project,
    packages: [pkg],
    actor: fixture.actor,
    draft: {
      acceptanceId: fixture.acceptanceId,
      baseRevision: 7,
      scope: { kind: 'existing', deviceIds: [deviceId], route },
      panel: { package: packagePin, modelId: syntheticPanel.id, modelRevision: syntheticPanel.revision },
      appliance: {
        package: packagePin,
        modelId: syntheticMissingRequired.id,
        modelRevision: syntheticMissingRequired.revision,
      },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      candidateTimestamp: fixture.candidateTimestamp,
    },
  })
  const preview = staging.previewProject.floors[0].devices[0]
  assert.equal('nacMa' in preview.load, false)
  assert.equal(staging.route.selectedDeviceContributionMa, null)
  assert.equal(staging.route.fullRoute.load.used, null)
  assert.equal(staging.route.fullRoute.drop, null)
  assert.equal(staging.acceptable, false)
})
