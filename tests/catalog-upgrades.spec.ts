import { randomUUID } from 'node:crypto'
import { test, expect, type Page } from './signedIn.ts'
import { contentDigest } from '../shared/canonical.ts'
import { syntheticAppliancePackage } from './fixtures/catalog.mjs'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })

async function reseal(value: any) {
  const { digest, ...content } = value
  return { ...content, digest: await contentDigest(content) }
}

async function packages() {
  const oldModel = structuredClone(syntheticAppliancePackage.models[0])
  const old = await reseal({ ...syntheticAppliancePackage, id: `synthetic.upgrade.${randomUUID().slice(0, 8)}`, models: [oldModel] })
  old.sources = old.sources.map((source: any) => ({ ...source, packageId: old.id }))
  for (const model of old.models) {
    for (const fact of model.facts) {
      if (fact.source) fact.source.digest = await contentDigest(old.sources[0])
    }
  }
  const oldPackage = await reseal(old)
  const corrected = await reseal({
    ...oldPackage,
    revision: 2,
    models: oldPackage.models.map((model: any) => ({
      ...model,
      revision: 2,
      facts: model.facts.map((fact: any) => ({
        ...fact,
        revision: 2,
        value: '600',
        verifier: 'Reviewer B',
        verifiedAt: '2026-12-13T01:00:00.000Z',
        supersedes: { id: fact.id, revision: fact.revision },
      })),
    })),
  })
  return { oldPackage, corrected }
}

async function rulesFixture() {
  const packageId = `studio.upgrade.${randomUUID().slice(0, 8)}`
  const definition = await reseal({
    id: 'synthetic.continuous', packageId, revision: 1,
    title: 'Synthetic continuous reserve', kind: 'studio-policy',
    operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic Studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: [],
  })
  return reseal({
    kind: 'rules', id: packageId, revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
    reason: 'Project impact browser fixture', rollbackOf: null,
  })
}

async function importPackage(page: Page, value: unknown) {
  const response = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/catalog/packages/import', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify(value),
  })
  expect(response.status()).toBe(200)
}

async function savedProject(page: Page) {
  const id = page.url().split('#')[1]
  const response = await page.request.get(`/api/v1/projects/${id}`)
  expect(response.status()).toBe(200)
  return response.json()
}

test('Project impact cancellation is byte stable and explicit acceptance can be restored through History', async ({ page }) => {
  test.setTimeout(60000)
  const { oldPackage, corrected } = await packages()
  await importPackage(page, oldPackage)
  await importPackage(page, corrected)
  await importPackage(page, await rulesFixture())
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Project impact upgrade')
  await button(page, 'Create project').click()
  await button(page, 'Horn / strobe').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await button(page, 'Calculations').click()
  await button(page, 'Devices · 1').click()
  await page.getByLabel('NAC (mA)').fill('125')
  await page.getByLabel('Model, source, revision and page').fill('Manual source')
  await button(page, 'From catalog').click()
  await page.getByLabel('Catalog package').selectOption(`catalog:${oldPackage.id}:1`)
  await page.getByLabel('Exact catalog model').selectOption('synthetic-hs')
  await page.getByLabel('Intended use').selectOption('NAC')
  await page.getByLabel('Candela setting').fill('15')
  await page.getByLabel('Horn signal setting').fill('continuous')
  await page.getByLabel('Waveform setting').fill('filtered-dc')
  await page.getByLabel('Operating mode setting').fill('audible-visual')
  await page.getByLabel('Synchronization setting').fill('off')
  await page.getByLabel('Voltage setting').fill('24')
  await page.getByLabel('Installed device count').fill('1')
  await button(page, 'Preview exact values').click()
  await button(page, 'Apply selected values').click()
  const initialSaveResponse = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply changes').click()
  const initialSave = await initialSaveResponse
  if (!initialSave.ok()) throw Error(`Initial worksheet save failed: ${initialSave.status()}`)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const beforeSnapshot = await savedProject(page)
  const before = JSON.stringify(beforeSnapshot)

  await button(page, 'Project impact').click()
  await page.getByLabel('Target package revision').selectOption(`catalog:${oldPackage.id}:2`)
  await button(page, 'Stage comparison').click()
  await expect(page.getByText('Proposed revision 2', { exact: true })).toBeVisible()
  await expect(page.getByText(/Original document unavailable/)).toBeVisible()
  await button(page, 'Cancel comparison').click()
  expect(JSON.stringify(await savedProject(page))).toBe(before)

  await button(page, 'Project impact').click()
  await page.getByLabel('Target package revision').selectOption(`catalog:${oldPackage.id}:2`)
  await button(page, 'Stage comparison').click()
  await expect(page.getByText('Proposed revision 2', { exact: true })).toBeVisible()
  await button(page, 'Close').click()
  expect(JSON.stringify(await savedProject(page))).toBe(before)

  await button(page, 'Project impact').click()
  await page.getByLabel('Target package revision').selectOption(`catalog:${oldPackage.id}:2`)
  await button(page, 'Stage comparison').click()
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/') &&
    !!response.request().postData()?.includes('"upgrade"'))
  await button(page, 'Accept upgrade').click()
  expect((await acceptedResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const upgraded = await savedProject(page)
  expect(upgraded.revision).toBe(beforeSnapshot.revision + 1)
  expect(upgraded.project.engineering.catalogPackages[0].revision).toBe(2)
  expect(upgraded.project.engineering.selections[0].content.model.facts[0].value).toBe('600')
  expect(upgraded.project.engineering.calculationRuns).toHaveLength(2)

  await button(page, 'Revision history').click()
  page.once('dialog', (dialog) => dialog.accept())
  const restoreResponse = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, `Restore revision ${beforeSnapshot.revision}`).click()
  // History asks for confirmation before applying the exact historical snapshot.
  expect((await restoreResponse).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const restored = await savedProject(page)
  expect(restored.revision).toBe(beforeSnapshot.revision + 2)
  expect(restored.project.engineering.catalogPackages[0].revision).toBe(1)
  expect(restored.project.engineering.calculationRuns).toHaveLength(1)
})
