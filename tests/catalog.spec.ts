import { createHash, randomUUID } from 'node:crypto'
import { test, expect, confirmFactor, type Page } from './signedIn.ts'
import { contentDigest } from '../shared/canonical.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const unique = (prefix: string) => `${prefix}.${randomUUID().slice(0, 8)}`
const pdf = Buffer.from('%PDF-1.7\nSynthetic fixture only\n%%EOF')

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

function source(packageId: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'synthetic-doc', packageId, publisher: 'Synthetic Publisher', title: 'Synthetic Ratings',
    documentNumber: 'DOC-1', revision: 'A', publishedAt: null, effectiveAt: null, ecn: null,
    landingUrl: 'https://example.invalid/source', downloadUrl: null, region: 'Test',
    applicability: ['Synthetic Panel A'], originalSha256: null, mediaType: null, byteCount: null,
    attachmentId: null, retrievedAt: '2026-12-13T00:00:00.000Z', retrievalMethod: 'synthetic-fixture',
    lawfulCacheBasis: 'Synthetic test document created for this run', currentnessCheckedAt: null,
    currentness: 'unknown', verification: 'unverified', reviewer: null, reviewReference: null,
    ...overrides,
  }
}

async function content(packageId: string, options: Record<string, any> = {}) {
  const document = source(packageId, options.source)
  const modelId = options.modelId ?? 'synthetic-panel'
  const factId = options.factId ?? 'synthetic-current'
  const incomplete = options.incomplete === true
  const fact = {
    id: factId, revision: 1, subjectId: incomplete ? null : modelId,
    fieldPath: incomplete ? null : 'alarmCurrent', value: incomplete ? null : '0.500',
    unit: incomplete ? null : 'A', conditions: incomplete ? null : { waveform: 'filtered-dc', candela: '15' },
    source: incomplete ? null : { documentId: document.id, revision: document.revision, digest: await contentDigest(document) },
    locator: incomplete ? null : {
      pageLabel: '2', pdfPageIndex: 2, section: null, table: 'Electrical ratings', figure: null,
      row: 'Panel A', column: 'Alarm', note: null,
    },
    excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [],
    extraction: options.extraction ?? 'manual-transcription', verification: options.verification ?? 'unverified',
    verifier: null, verifiedAt: null, reviewNote: null, supersedes: null, supersededBy: null,
  }
  return {
    sources: [document],
    models: [{
      id: modelId, revision: 1, manufacturer: 'Synthetic', family: 'Test Family', model: 'Panel A',
      deviceClass: 'panel', lifecycle: 'unknown', region: 'Test', hardwareRevisions: [], firmwareRevisions: [],
      manualRevisions: ['DOC-1 A'], listingFactIds: [], factIds: [factId], facts: [fact], customOrigin: null,
      verification: options.verification ?? 'unverified',
    }],
    compatibility: [],
  }
}

async function draft(page: Page, packageId: string, value?: any) {
  const created = await api(page, '/drafts', 'POST', {
    kind: 'catalog', packageId, baseRevision: 0, reason: 'Synthetic browser fixture',
  })
  if (!value) return created
  return api(page, `/drafts/${created.id}`, 'PUT', { revision: created.revision, content: value })
}

async function verify(page: Page, value: any, factId = 'synthetic-current', reviewer = 'Reviewer A') {
  return api(page, `/drafts/${value.id}/verify`, 'POST', {
    revision: value.revision, factId, verifier: reviewer, note: 'Compared synthetic value, unit, conditions, and table row',
  })
}

async function publishCompatibility(page: Page) {
  const packageId = unique('synthetic.pair')
  const value: any = await content(packageId)
  const applianceFact = {
    ...value.models[0].facts[0], id: 'appliance-current', subjectId: 'synthetic-hs',
    fieldPath: 'nacCurrent', value: '500', unit: 'mA',
  }
  value.models.push({
    ...value.models[0], id: 'synthetic-hs', model: 'Appliance B', deviceClass: 'notification-appliance',
    factIds: [applianceFact.id], facts: [applianceFact],
  })
  value.compatibility.push({
    id: 'synthetic-nac-pair', revision: 1, circuitType: 'NAC',
    settings: { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' },
    prohibition: false,
    participants: [
      { role: 'panel', manufacturer: 'Synthetic', model: 'Panel A', modelRevision: 1 },
      { role: 'appliance', manufacturer: 'Synthetic', model: 'Appliance B', modelRevision: 1 },
    ],
    requiredModules: [], endOfLineConditions: [], countLimit: 4,
    currentLimit: { value: '1000', unit: 'mA' },
    factIds: ['synthetic-current', 'appliance-current'], verification: 'source-checked', conflicts: [],
  })
  let saved = await draft(page, packageId, value)
  saved = await verify(page, saved, 'synthetic-current', 'Reviewer A')
  saved = await verify(page, saved, 'appliance-current', 'Reviewer B')
  return api<any>(page, `/drafts/${saved.id}/publish`, 'POST', {
    revision: saved.revision, reason: 'Publish independently read synthetic pairing',
  })
}

async function showDraft(page: Page, id: string) {
  await page.evaluate((draftId) => localStorage.setItem('studio-catalog-active-draft', draftId), id)
  await button(page, 'Catalog').click()
  await button(page, 'Sources & facts').click()
}

test('administrator attaches, checks and publishes a synthetic source without external requests', async ({ page }) => {
  const external: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(process.env.STUDIO_TEST_URL!)) external.push(request.url())
  })
  await button(page, 'Catalog').click()
  await expect(page.getByRole('heading', { name: 'Manufacturer coverage' })).toBeVisible()
  await expect(page.getByText('Potter IPA-4000', { exact: true })).toBeVisible()
  await expect(page.getByText('Research lead', { exact: true }).first()).toBeVisible()
  await expect(button(page, 'Select IPA-4000')).toBeDisabled()
  await button(page, 'Sources & facts').click()
  await button(page, 'New source draft').click()
  await page.getByLabel('Lawful cache basis').fill('Synthetic test document created for this run')
  await page.getByLabel('Official URL').fill('https://example.invalid/official-document')
  expect(external).toEqual([])
  await page.getByLabel('Source PDF').setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: pdf })
  await expect(page.getByText(`${pdf.length} bytes`, { exact: false })).toBeVisible()
  await expect(page.getByText(createHash('sha256').update(pdf).digest('hex'), { exact: true })).toBeVisible()
  await button(page, 'Attach source').click()
  await expect(page.getByText('Original document cached', { exact: true })).toBeVisible()
  await page.getByLabel('Exact model').fill('Synthetic Panel A')
  await page.getByLabel('Alarm current').fill('0.500')
  await page.getByLabel('Page label').fill('2')
  await page.getByLabel('PDF page index').fill('2')
  await page.getByLabel('Table and row').fill('Electrical ratings / Panel A')
  await button(page, 'Mark Source checked').click()
  await page.getByLabel('Source comparison note').fill('Compared synthetic value, unit, conditions, and table row')
  await button(page, 'Confirm source check').click()
  await expect(page.getByText('Source checked', { exact: true })).toBeVisible()
  await page.getByLabel('Publication reason').fill('Publish checked synthetic browser source')
  await button(page, 'Publish revision').click()
  await expect(page.getByText('Published revision 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Source checked', { exact: true })).toBeVisible()
  expect(external).toEqual([])
})

test('draft verification, conflicts, incomplete pinpoints and original-file limits stay explicit', async ({ page }) => {
  const structuredId = unique('synthetic.structured')
  const structured = await draft(page, structuredId, await content(structuredId, { extraction: 'structured-extraction' }))
  await showDraft(page, structured.id)
  await expect(page.getByText('Unverified', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Derived evidence available', { exact: true })).toBeVisible()
  await expect(page.getByText('Original document unavailable', { exact: true })).toBeVisible()
  await expect(button(page, 'Select Panel A')).toBeDisabled()
  await button(page, 'Close').click()

  const checkedId = unique('synthetic.checked')
  let checked = await draft(page, checkedId, await content(checkedId))
  checked = await verify(page, checked)
  await showDraft(page, checked.id)
  await expect(page.getByText('Source checked', { exact: true })).toBeVisible()
  await page.getByLabel('Alarm current').fill('0.600')
  await expect(page.getByText('Editing invalidates the prior source comparison.', { exact: true })).toBeVisible()
  await button(page, 'Mark Source checked').click()
  await expect(page.getByText('Unverified', { exact: true }).first()).toBeVisible()
  await button(page, 'Close').click()

  const conflictId = unique('synthetic.conflict')
  const conflict = await draft(page, conflictId, await content(conflictId, { verification: 'conflicting' }))
  await showDraft(page, conflict.id)
  await expect(page.getByText('Blocked by conflict', { exact: true })).toBeVisible()
  await expect(button(page, 'Select Panel A')).toBeDisabled()
  await button(page, 'Close').click()

  const incompleteId = unique('synthetic.incomplete')
  const incomplete = await draft(page, incompleteId, await content(incompleteId, { incomplete: true }))
  await showDraft(page, incomplete.id)
  await expect(page.getByText('Incomplete', { exact: true }).first()).toBeVisible()
  await expect(button(page, 'Select Panel A')).toBeDisabled()
  await expect(button(page, 'Mark Source checked')).toBeDisabled()
})

test('a failed publish preserves the exact draft for recovery after reload', async ({ page }) => {
  const packageId = unique('synthetic.missing-original')
  const attachmentId = randomUUID()
  const value = await content(packageId, {
    source: {
      originalSha256: 'c'.repeat(64), mediaType: 'application/pdf', byteCount: 100, attachmentId,
    },
  })
  let saved = await draft(page, packageId, value)
  saved = await verify(page, saved)
  await showDraft(page, saved.id)
  await expect(page.getByText('Original document unavailable', { exact: true })).toBeVisible()
  await expect(page.getByText('Derived evidence available', { exact: true })).toBeVisible()
  await page.getByLabel('Publication reason').fill('Attempt publication with deliberately unavailable original')
  await button(page, 'Publish revision').click()
  await expect(page.getByRole('alert')).toContainText('source bytes are unavailable')
  await page.reload()
  await button(page, 'Catalog').click()
  await button(page, 'Sources & facts').click()
  await expect(page.getByLabel('Exact model')).toHaveValue('Panel A')
  await expect(page.getByLabel('Alarm current')).toHaveValue('0.500')
  await expect(page.getByText('Source checked', { exact: true })).toBeVisible()
  const packages = await api<any[]>(page, '/packages?kind=catalog')
  expect(packages.some((item) => item.id === packageId)).toBe(false)
})

test('a large synthetic PDF supports a manual pinpoint on page 101', async ({ page }) => {
  const large = Buffer.alloc(512 * 1024, 65)
  large.write('%PDF-1.7\nSynthetic large fixture', 0)
  large.write('%%EOF', large.length - 5)
  const packageId = unique('synthetic.page101')
  await button(page, 'Catalog').click()
  await button(page, 'Sources & facts').click()
  await button(page, 'New source draft').click()
  await page.getByLabel('Package ID').fill(packageId)
  await page.getByLabel('Lawful cache basis').fill('Synthetic large document created for this run')
  await page.getByLabel('Source PDF').setInputFiles({ name: 'large-synthetic.pdf', mimeType: 'application/pdf', buffer: large })
  await expect(page.getByText(`${large.length} bytes`, { exact: false })).toBeVisible()
  await button(page, 'Attach source').click()
  await page.getByLabel('Page label').fill('101')
  await page.getByLabel('PDF page index').fill('101')
  await page.getByLabel('Table and row').fill('Electrical ratings / Panel A')
  await button(page, 'Mark Source checked').click()
  await page.getByLabel('Source comparison note').fill('Compared page 101 synthetic table row manually')
  await button(page, 'Confirm source check').click()
  await page.getByLabel('Publication reason').fill('Publish page 101 manual pinpoint')
  await button(page, 'Publish revision').click()
  await expect(page.getByText('Published revision 1', { exact: true })).toBeVisible()
  const published = await api<any>(page, `/packages/catalog/${packageId}/1`)
  expect(published.models[0].facts[0].locator.pageLabel).toBe('101')
  expect(published.models[0].facts[0].locator.pdfPageIndex).toBe(101)
  expect(published.sources[0].byteCount).toBe(large.length)
})

test('read-only users can inspect coverage and packages but cannot mutate sources', async ({ page }) => {
  const username = 'Catalog' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const response = await page.request.post(process.env.STUDIO_TEST_URL + '/api/v1/accounts', {
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: { username, password, role: 'User', create: false, edit: false },
  })
  expect(response.status()).toBe(201)
  await button(page, 'My account').click()
  await button(page, 'Sign out').click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Sign in').click()
  await confirmFactor(page, true)
  await button(page, 'Catalog').click()
  await expect(page.getByRole('heading', { name: 'Manufacturer coverage' })).toBeVisible()
  await button(page, 'Sources & facts').click()
  await expect(page.getByText(/Read-only catalog access/)).toBeVisible()
  await expect(button(page, 'New source draft')).toHaveCount(0)
  await expect(button(page, 'Review history')).toHaveCount(0)
  await button(page, 'Packages').click()
  await expect(button(page, 'New rule package')).toHaveCount(0)
})

test('rule packages publish and import before catalog selection and retain separate review gates', async ({ page }) => {
  const packageId = unique('studio.rules')
  await button(page, 'Catalog').click()
  await button(page, 'Packages').click()
  await button(page, 'New rule package').click()
  await page.getByLabel('Rule package ID').fill(packageId)
  await page.getByLabel('Rule title').fill('Synthetic continuous reserve')
  await page.getByLabel('Rule explanation').fill('Synthetic Studio policy only; no law or manufacturer limit.')
  await button(page, 'Save rule draft').click()
  await page.getByLabel('Publication reason').fill('Publish named synthetic Studio operation')
  await button(page, 'Publish rule revision').click()
  await expect(page.getByText('Published revision 1', { exact: true })).toBeVisible()
  const rules = await api<any>(page, `/packages/rules/${packageId}/1`)
  expect(rules.definitions[0].operation).toBe('continuous-capacity')
  expect(rules.definitions[0].operationVersion).toBe(1)

  const importedId = unique('studio.imported')
  const definition = {
    ...rules.definitions[0], id: 'studio.imported.continuous', packageId: importedId,
    title: 'Independently checked synthetic continuous reserve', digest: 'a'.repeat(64),
  }
  definition.digest = await contentDigest(definition)
  const envelope = {
    kind: 'rules', id: importedId, revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Synthetic independent checker',
    reason: 'Independent synthetic import', rollbackOf: null,
  }
  const imported = { ...envelope, digest: await contentDigest(envelope) }
  await button(page, 'Packages').click()
  const importInput = page.getByLabel('Import package JSON')
  await expect(importInput).toBeEnabled()
  await importInput.setInputFiles({
    name: 'synthetic-rules.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(imported)),
  })
  await expect(page.getByText(`Imported ${importedId} revision 1`, { exact: true })).toBeVisible()
  const pairing = await publishCompatibility(page)
  await button(page, 'Review history').click()
  await page.getByLabel('Exact package revision').selectOption(`catalog:${pairing.id}:1`)
  await expect(page.getByRole('heading', { name: 'G3 source comparisons' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'G4 professional reviews' })).toBeVisible()
  await expect(button(page, 'Reconcile assertion')).toBeDisabled()
  await page.getByLabel('Independent reader A').fill('Reviewer A')
  await page.getByLabel('Independent reading A').fill('Read synthetic panel and appliance rows independently')
  await page.getByLabel('Independent reader B').fill('Reviewer B')
  await page.getByLabel('Independent reading B').fill('Read the same synthetic rows without seeing reading A')
  await page.getByLabel('Reconciliation note').fill('Compared both synthetic readings and found no differences')
  await button(page, 'Reconcile assertion').click()
  await expect(page.getByText('G3 reconciliation recorded', { exact: true })).toBeVisible()
  await page.getByLabel('Exact package revision').selectOption(`rules:${packageId}:1`)
  await page.getByLabel('Review scope').fill('Synthetic rule package only')
  await page.getByLabel('Review decision').fill('reviewed')
  await page.getByLabel('Professional review note').fill('Synthetic operation review; no engineering approval')
  await button(page, 'Record G4 review').click()
  await expect(page.getByText('G4 review recorded', { exact: true })).toBeVisible()
})
