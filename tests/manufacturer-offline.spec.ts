import { join } from 'node:path'
import { start } from '../server/api.ts'
import { expect, test, type Page } from './signedIn.ts'
import { combinedPlacementEquipmentFixture } from './fixtures/placement-decision.mjs'
import { syntheticHs15 } from './fixtures/m7-catalog.mjs'
import { buildPlacementEquipmentAcceptance } from '../shared/placementEquipment.ts'

const mainEnvironment = {
  url: process.env.STUDIO_TEST_URL!,
  code: process.env.STUDIO_TEST_CODE!,
  password: process.env.STUDIO_TEST_PASSWORD!,
}
let service: Awaited<ReturnType<typeof start>> | undefined

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const origin = () => process.env.STUDIO_TEST_URL!

test.beforeAll(async () => {
  service = await start(
    0,
    join(process.env.STUDIO_TEST_FOLDER!, 'manufacturer-offline.sqlite'),
    Date.now,
    process.env.STUDIO_TEST_CODE,
    undefined,
    join(process.env.STUDIO_TEST_FOLDER!, 'manufacturer-offline.catalog.sqlite'),
  )
  process.env.STUDIO_TEST_URL = service.url
})

test.afterAll(async () => {
  await service?.close()
  process.env.STUDIO_TEST_URL = mainEnvironment.url
  process.env.STUDIO_TEST_CODE = mainEnvironment.code
  process.env.STUDIO_TEST_PASSWORD = mainEnvironment.password
})

test('combined v2 coverage and rationale replay offline without catalog requests', async ({ page }) => {
  const model = structuredClone(syntheticHs15)
  const coverageRating = model.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt')
  if (!coverageRating) throw new Error('Synthetic coverage fixture is missing its rating.')
  Object.assign(coverageRating, { value: '400', unit: 'sq ft' })
  const fixture = await combinedPlacementEquipmentFixture({ model })
  const accepted = await buildPlacementEquipmentAcceptance(fixture)
  const importedResponse = await page.request.fetch(origin() + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: origin(), 'content-type': 'application/json' },
    data: JSON.stringify({ project: accepted.project }),
  })
  expect(importedResponse.status(), await importedResponse.text()).toBe(200)
  const imported = await importedResponse.json()
  const id = imported.project.id as string
  expect(imported.project.engineering.placementDecisions).toEqual([accepted.decision])

  const catalogRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/catalog/')) catalogRequests.push(request.url())
  })
  await page.goto('/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.locator(`[data-testid="device"][data-id="${fixture.deviceIds[0]}"] text`).first().click()
  await expect(page.locator('.inspector')).toContainText('Sealed placement rationale')
  await button(page, 'Why is this here?').click()
  const rationale = page.getByTestId('placement-rationale')
  await expect(rationale).toContainText('Replay mode: sealed-resolved-configuration.')
  await expect(rationale).toContainText('Saved placement reproduced from sealed evidence.')
  await expect(rationale).toContainText('SYNTHETIC ONLY')
  await expect(rationale).toContainText(fixture.configuration.id)
  await expect(rationale).toContainText(accepted.decision.digest)
  await button(page, 'Close rationale').click()

  const coverageToggle = button(page, 'Coverage')
  if (await coverageToggle.getAttribute('aria-pressed') !== 'true') await coverageToggle.click()
  await expect(coverageToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('coverage-horn-strobe')).toBeVisible()
  const coverage = page.getByTestId('coverage-rectangle')
  await expect(coverage).toHaveCount(1)
  await expect(coverage).toHaveAttribute('data-device-id', fixture.deviceIds[0])
  await expect(coverage).toHaveAttribute('data-coverage-sq-ft', '400')
  await expect(coverage).toHaveAttribute('data-coverage-unit', 'sq ft')
  expect(catalogRequests).toEqual([])
})
