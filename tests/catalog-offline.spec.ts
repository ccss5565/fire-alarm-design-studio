import { test, expect, type Page } from './signedIn.ts'
import { makeProject, uid, type Project } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'
import { syntheticHornStrobe } from './fixtures/catalog.mjs'
import { readFile } from 'node:fs/promises'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function historicalFixture(name: string) {
  const project = makeProject(name)
  project.sources = [{
    id: uid(), name: 'synthetic-archived-plan.pdf', type: 'pdf',
    base64: Buffer.from('%PDF-synthetic archived plan').toString('base64'),
  }]
  project.floors[0] = { ...project.floors[0], devices: [syntheticHornStrobe()] }
  const { engineering, run, catalogPackage } = await sealedSourcedCalculationRun(project, 'Fixture')
  return { project: { ...project, engineering } as Project, run, catalogPackage }
}

async function importThroughApi(page: Page, project: Project) {
  const origin = process.env.STUDIO_TEST_URL!
  const response = await page.request.post(origin + '/api/v1/projects/import', {
    headers: { origin }, data: { project },
  })
  expect(response.status()).toBe(200)
  return response.json()
}

async function blockInternetAndCatalog(page: Page) {
  const external: string[] = []
  const catalog: string[] = []
  const local = process.env.STUDIO_TEST_URL!
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === local && !url.pathname.startsWith('/api/v1/catalog')) {
      return route.continue()
    }
    if (url.origin === local) catalog.push(url.href)
    else external.push(url.href)
    return route.abort('internetdisconnected')
  })
  return { external, catalog }
}

test('internet and catalog absence still permits open replay reload and unchanged-evidence save', async ({ page }) => {
  const blocked = await blockInternetAndCatalog(page)
  const fixture = await historicalFixture('Offline saved evidence')
  const imported = await importThroughApi(page, fixture.project)
  await page.goto('/#' + imported.project.id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByText(/Saved calculations reproduced from sealed evidence/)).toBeVisible()
  await expect(page.getByText(/Original manufacturer documents and prior approvals are not transferred/)).toBeVisible()

  await btn(page, 'Smoke detector').click()
  await page.getByTestId('sheet').click({ position: { x: 200, y: 180 } })
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const saved = await (await page.request.get('/api/v1/projects/' + imported.project.id)).json()
  const expectedEngineering = fixture.project.engineering as Engineering
  expect(saved.revision).toBe(2)
  expect(saved.project.engineering.calculationRuns).toEqual(expectedEngineering.calculationRuns)
  expect(saved.project.engineering.selections).toEqual(expectedEngineering.selections)
  expect(saved.project.sources).toEqual(fixture.project.sources)
  expect(blocked.external).toEqual([])
  expect(blocked.catalog).toEqual([])
})

test('browser offline emulation preserves only the shell and reports the local service unavailable', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Local service unavailable/)).toBeVisible()
})

test('fads historical copies retain aliases sources and seals while changed pins require packages', async ({ page }) => {
  const blocked = await blockInternetAndCatalog(page)
  const fixture = await historicalFixture('Offline historical')
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({
    name: 'historical.fads', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture.project)),
  })
  await expect(page.getByText(/Saved calculations reproduced from sealed evidence/)).toBeVisible()
  const firstId = page.url().split('#')[1]
  expect(firstId).not.toBe(fixture.project.id)
  const first = await (await page.request.get('/api/v1/projects/' + firstId)).json()
  expect(first.project.engineering.historicalWorksheetIds).toEqual([fixture.project.id])
  expect(first.project.engineering.selections[0].content.target.id).toBe(fixture.project.id)
  expect(first.project.engineering.calculationRuns[0].digest).toBe(fixture.run.digest)
  expect(first.project.sources).toEqual(fixture.project.sources)
  expect(first.project.engineering.selections[0].content.sources[0].attachmentId).toBeNull()

  await btn(page, 'Projects').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'historical-second.fads', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(first.project)),
  })
  await expect(page.getByText(/Saved calculations reproduced from sealed evidence/)).toBeVisible()
  const secondId = page.url().split('#')[1]
  const second = await (await page.request.get('/api/v1/projects/' + secondId)).json()
  expect(second.project.engineering.historicalWorksheetIds).toEqual([fixture.project.id, firstId])
  expect(second.project.engineering.calculationRuns).toEqual(first.project.engineering.calculationRuns)
  expect(second.project.floors).toEqual(first.project.floors)

  await btn(page, 'Export').click()
  const downloading = page.waitForEvent('download')
  await btn(page, 'Project backup').click()
  const download = await downloading
  const exported = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(exported.engineering.calculationRuns[0].digest).toBe(fixture.run.digest)

  const leaseRequest = page.waitForRequest((request) =>
    request.url().endsWith('/api/v1/projects/' + secondId + '/lease') && request.method() === 'POST')
  await page.reload()
  const editor = (await leaseRequest).headers()['x-studio-editor']
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const changed = {
    ...second.project,
    engineering: {
      ...second.project.engineering,
      catalogPackages: [{ ...second.project.engineering.catalogPackages[0], digest: 'a'.repeat(64) }],
    },
  }
  const rejected = await page.request.put('/api/v1/projects/' + secondId, {
    headers: { origin: process.env.STUDIO_TEST_URL!, 'x-studio-editor': editor },
    data: { revision: 1, project: changed },
  })
  expect(rejected.status()).toBe(503)
  expect((await (await page.request.get('/api/v1/projects/' + secondId)).json()).revision).toBe(1)
  expect(blocked.external).toEqual([])
  expect(blocked.catalog).toEqual([])
})
