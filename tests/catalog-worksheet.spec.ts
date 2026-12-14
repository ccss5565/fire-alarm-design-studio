import { randomUUID } from 'node:crypto'
import { test, expect, type Page } from './signedIn.ts'
import { contentDigest } from '../shared/canonical.ts'
import { calculationStaleness, currentRunBasis } from '../src/engineeringActions.ts'
import {
  syntheticAppliancePackage,
  syntheticPackage,
} from './fixtures/catalog.mjs'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
const unique = (prefix: string) => `${prefix}.${randomUUID().slice(0, 8)}`

async function api<T = any>(page: Page, path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/catalog' + path, {
    method,
    ...(body === undefined ? {} : {
      headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
      data: JSON.stringify(body),
    }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok()) throw Error(`${response.status()} ${JSON.stringify(result)}`)
  return result as T
}

async function sealed(value: any) {
  const { digest, ...withoutDigest } = value
  return { ...withoutDigest, digest: await contentDigest(withoutDigest) }
}

async function identify(value: any, id: string) {
  value.id = id
  value.sources = [{ ...value.sources[0], packageId: id }]
  const sourceDigest = await contentDigest(value.sources[0])
  for (const model of value.models) {
    for (const fact of model.facts) {
      if (fact.source) fact.source = { ...fact.source, digest: sourceDigest }
    }
  }
  return value
}

async function catalogFixture() {
  const value: any = structuredClone(syntheticAppliancePackage)
  await identify(value, unique('synthetic.worksheet'))
  value.models.push(...structuredClone(syntheticPackage.models))
  const panel = value.models.at(-1)
  panel.factIds = ['panel-current']
  for (const fact of panel.facts) {
    fact.id = 'panel-current'
    fact.verifier = 'Reviewer B'
    fact.source = { ...fact.source, digest: await contentDigest(value.sources[0]) }
  }
  value.compatibility = [{
    id: 'synthetic-nac-pair', revision: 1, circuitType: 'NAC',
    settings: { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' },
    prohibition: false,
    participants: [
      { role: 'panel', manufacturer: 'Synthetic', model: 'Panel A', modelRevision: 1 },
      { role: 'appliance', manufacturer: 'Synthetic', model: 'Appliance B', modelRevision: 1 },
    ],
    requiredModules: [], endOfLineConditions: [], countLimit: 4,
    currentLimit: { value: '1000', unit: 'mA' },
    factIds: ['synthetic-current', 'panel-current'], verification: 'source-checked', conflicts: [],
  }]
  return sealed(value)
}

async function rulesFixture() {
  const id = unique('studio.worksheet')
  const base = {
    packageId: id, revision: 1, title: 'Synthetic continuous reserve', kind: 'studio-policy',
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
  }
  const definitions = []
  for (const [ruleId, override] of [
    ['synthetic.pass', {}],
    ['synthetic.fail', { threshold: { output: 'remaining', comparison: 'gte', value: '0.4' } }],
    ['synthetic.na', { applicability: { op: 'never' } }],
    ['synthetic.missing', {
      operation: 'battery-capacity',
      inputs: { standbyA: { type: 'decimal', unit: 'A', sourceRequired: false } },
      threshold: { output: 'rawAh', comparison: 'gte', value: '0' },
    }],
    ['synthetic.review', { professionalReview: 'required' }],
  ] as const) {
    definitions.push(await sealed({ ...base, ...override, id: ruleId }))
  }
  return sealed({
    kind: 'rules', id, revision: 1, definitions, codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Synthetic fixture',
    reason: 'Five outcome worksheet fixture', rollbackOf: null,
  })
}

async function newDeviceProject(page: Page, name: string) {
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill(name)
  await button(page, 'Create project').click()
  await button(page, 'Horn / strobe').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await button(page, 'Calculations').click()
  await button(page, 'Devices · 1').click()
}

async function chooseExact(page: Page, catalog: any) {
  await page.getByLabel('Catalog package').selectOption(`catalog:${catalog.id}:1`)
  await page.getByLabel('Exact catalog model').selectOption('synthetic-hs')
  await page.getByLabel('Intended use').selectOption('NAC')
  if (await page.getByLabel('Panel model').locator('option[value="synthetic-panel"]').count()) {
    await page.getByLabel('Panel model').selectOption('synthetic-panel')
  }
  await page.getByLabel('Candela setting').fill('15')
  await page.getByLabel('Horn signal setting').fill('continuous')
  await page.getByLabel('Waveform setting').fill('filtered-dc')
  await page.getByLabel('Operating mode setting').fill('audible-visual')
  await page.getByLabel('Synchronization setting').fill('off')
  await page.getByLabel('Voltage setting').fill('24')
  await page.getByLabel('Installed device count').fill('1')
  await button(page, 'Preview exact values').click()
}

test('exact synthetic catalog application persists evidence, five outcomes, and staleness', async ({ page }) => {
  test.setTimeout(60000)
  const catalog = await catalogFixture()
  const rules = await rulesFixture()
  await api(page, '/packages/import', 'POST', catalog)
  await api(page, '/packages/import', 'POST', rules)
  await newDeviceProject(page, 'Catalog worksheet')
  await button(page, 'Battery & supply').click()
  await page.getByLabel('Other base load (mA)').fill('1000')
  await page.getByLabel('Base auxiliary (mA)').fill('0')
  await page.getByLabel('Supply limit (mA)').fill('2000')
  await button(page, 'Devices · 1').click()
  await page.getByLabel('Device standby (mA)').fill('25')
  await page.getByLabel('Auxiliary (mA)', { exact: true }).fill('0')
  await page.getByLabel('Other output (mA)').fill('0')
  await page.getByLabel('SLC (mA)').fill('0')
  await button(page, 'From catalog').click()
  await chooseExact(page, catalog)
  await expect(page.getByRole('heading', { name: /Appliance B.*revision 1/ })).toBeVisible()
  await expect(page.getByText('500 mA', { exact: true })).toBeVisible()
  await expect(page.getByText(/DOC-1 A/)).toBeVisible()
  await expect(page.getByText(/pageLabel=2/)).toBeVisible()
  await expect(page.getByText(/Compatible · G3/)).toBeVisible()
  await expect(page.getByText(/Original document unavailable/)).toBeVisible()
  await expect(page.getByText(/Fields that will change.*nacMa/)).toBeVisible()
  await button(page, 'Apply selected values').click()
  await expect(page.getByLabel('NAC (mA)')).toHaveValue('500')
  await expect(page.getByLabel('Device standby (mA)')).toHaveValue('25')
  await expect(page.getByLabel('SLC (mA)')).toHaveValue('0')
  await expect(page.getByText(/Mixed by explicit user action/).first()).toBeVisible()
  const saveResponse = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply changes').click()
  const savedResponse = await saveResponse
  if (!savedResponse.ok()) {
    const detail = await savedResponse.text().catch(() => 'response unavailable')
    throw Error(`Save failed with HTTP ${savedResponse.status()}: ${detail}`)
  }
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const id = page.url().split('#')[1]
  const saved = await (await page.request.get(`/api/v1/projects/${id}`)).json()
  expect(saved.project.engineering.selections).toHaveLength(1)
  expect(saved.project.engineering.calculationRuns).toHaveLength(1)
  expect(saved.project.engineering.selections[0].content.appliedFields[0].previousValue).toBeNull()
  await page.reload()
  await button(page, 'Calculations').click()
  await button(page, 'Devices · 1').click()
  await expect(page.getByLabel('NAC (mA)')).toHaveValue('500')
  await expect(page.getByLabel('Device standby (mA)')).toHaveValue('25')
  await button(page, 'Close').click()
  await button(page, 'Review issues').click()
  for (const label of ['Pass', 'Fail', 'Not Applicable', 'Insufficient Information', 'Requires Professional Review']) {
    await expect(page.getByText(new RegExp(`${label}.*1`)).first()).toBeVisible()
  }
  await expect(page.getByText('synthetic.fail', { exact: true })).toBeVisible()
  await button(page, 'Close').click()
  await button(page, 'Calculations').click()
  await button(page, 'Devices · 1').click()
  await page.getByLabel('Other output (mA)').fill('1')
  const editedSave = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply changes').click()
  expect((await editedSave).status()).toBe(200)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const edited = await (await page.request.get(`/api/v1/projects/${id}`)).json()
  expect(edited.project.engineering.calculationRuns).toHaveLength(1)
  expect(edited.project.engineering.calculationRuns[0]).toEqual(saved.project.engineering.calculationRuns[0])
  const editedRun = edited.project.engineering.calculationRuns[0]
  const editedBasis = await currentRunBasis(edited.project, editedRun)
  expect(editedRun.content.inputs.used.value).toBe('1.5')
  expect(editedBasis.inputs.used.value).toBe('1.501')
  const directState = await calculationStaleness(editedRun, editedBasis)
  expect(directState).toBe('stale')
  await button(page, 'Review issues').click()
  await expect(page.getByText('Stale after input edit', { exact: true }).first()).toBeVisible()
})

test('missing facts stay blank and conflicting evidence blocks application', async ({ page }) => {
  test.setTimeout(60000)
  const missing: any = structuredClone(syntheticAppliancePackage)
  await identify(missing, unique('synthetic.incomplete'))
  const missingPackage = await sealed(missing)
  const checkedConflict: any = structuredClone(syntheticAppliancePackage)
  await identify(checkedConflict, unique('synthetic.conflict'))
  const conflictPackage = await sealed(checkedConflict)
  const conflictResponse: any = structuredClone(conflictPackage)
  conflictResponse.models[0].facts.push({
    ...structuredClone(conflictResponse.models[0].facts[0]),
    id: 'synthetic-conflicting-slc', fieldPath: 'slcCurrent', value: '1', unit: 'mA',
    verification: 'conflicting', verifier: null, verifiedAt: null,
  })
  conflictResponse.models[0].factIds.push('synthetic-conflicting-slc')
  const conflictingEvidence = await sealed(conflictResponse)
  await api(page, '/packages/import', 'POST', missingPackage)
  await api(page, '/packages/import', 'POST', conflictPackage)
  await page.route(`**/api/v1/catalog/packages/catalog/${conflictPackage.id}/1`, (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(conflictingEvidence),
  }))
  await newDeviceProject(page, 'Incomplete and conflict')
  await page.getByLabel('NAC (mA)').fill('125')
  await page.getByLabel('Model, source, revision and page').fill('Manual source')
  await button(page, 'From catalog').click()
  await chooseExact(page, conflictPackage)
  await expect(page.getByText('Blocked by conflict', { exact: true }).first()).toBeVisible()
  await expect(button(page, 'Apply selected values')).toBeDisabled()
  await page.getByLabel('Catalog package').selectOption(`catalog:${missingPackage.id}:1`)
  await page.getByLabel('Exact catalog model').selectOption('synthetic-hs')
  await button(page, 'Preview exact values').click()
  await button(page, 'Apply selected values').click()
  await expect(page.getByLabel('NAC (mA)')).toHaveValue('500')
  await expect(page.getByLabel('SLC (mA)')).toHaveValue('')
  await expect(page.getByLabel('Model, source, revision and page')).toHaveValue(/DOC-1 A/)
  await expect(page.getByText(/Previous manual value.*125/)).toBeVisible()
  await expect(page.getByText(/Previous source.*Manual source/)).toBeVisible()
})
