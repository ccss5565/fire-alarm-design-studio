import { createHash, randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import { test, expect } from '@playwright/test'
import { syntheticCompletedSheetInput } from './fixtures/plan-generation.mjs'

const root = process.cwd()
const encoder = new TextEncoder()

test('real Chromium renders the shared scene and downloads exact PDF bytes without a project write', async ({ page }) => {
  test.setTimeout(90000)
  page.on('pageerror', error => console.error('TASK11_BROWSER_ERROR', error.stack ?? error.message))
  page.on('console', message => {
    if (message.type() === 'error') console.error('TASK11_CONSOLE_ERROR', message.text())
  })
  page.on('requestfailed', request => console.error('TASK11_REQUEST_FAILED', request.url(), request.failure()?.errorText))
  const fixture = await syntheticCompletedSheetInput()
  const isolatedProject = {
    schema: 1 as const,
    id: randomUUID(),
    name: 'SYNTHETIC sheet no-write control',
    address: '', jurisdiction: 'Synthetic jurisdiction', occupancy: 'Commercial', work: 'New construction',
    sources: [],
    floors: [{
      id: randomUUID(), name: 'Control floor', base: 'blank' as const, width: 1000, height: 1000,
      scale: null, devices: [], routes: [],
    }],
    engineering: { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] },
  }
  // The pre-existing authentication/storage baseline is outside Task 11. Keep
  // this presentation test isolated with a browser-routed saved-project store.
  let saved: { project: typeof isolatedProject; revision: number } | undefined
  await page.route(process.env.STUDIO_TEST_URL + '/api/v1/projects/*', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST' && path === '/api/v1/projects/import') {
      const body = JSON.parse(request.postData() ?? '{}')
      saved = { project: body.project, revision: 1 }
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(saved) })
      return
    }
    if (request.method() === 'GET' && saved && path === `/api/v1/projects/${saved.project.id}`) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(saved) })
      return
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Not found"}' })
  })
  await page.goto(process.env.STUDIO_TEST_URL!)
  const imported = await page.evaluate(async ({ base, project }) => {
    const response = await fetch(base + '/api/v1/projects/import', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project }),
    })
    return { status: response.status, body: await response.json() }
  }, { base: process.env.STUDIO_TEST_URL!, project: isolatedProject })
  expect(imported.status).toBe(201)
  const before = imported.body
  const projectWrites: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.origin === process.env.STUDIO_TEST_URL && url.pathname.startsWith('/api/v1/projects') && request.method() !== 'GET') {
      projectWrites.push(`${request.method()} ${url.pathname}`)
    }
  })

  const harness = join(root, 'artifacts', `generated-sheet-browser-${process.pid}-${randomUUID()}`)
  let server: ViteDevServer | undefined
  try {
    await mkdir(harness, { recursive: true })
    await writeFile(join(harness, 'input.json'), JSON.stringify(fixture))
    const importPath = (path: string) => {
      const value = relative(harness, join(root, path)).replaceAll('\\', '/')
      return value.startsWith('.') ? value : `./${value}`
    }
    await writeFile(join(harness, 'index.html'), '<!doctype html><html><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>')
    await writeFile(join(harness, 'main.tsx'), `
      import React from 'react'
      import { createRoot } from 'react-dom/client'
      import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
      import { buildGenerationSheet } from '${importPath('shared/sheetScene.ts')}'
      import { writeVectorPdf } from '${importPath('shared/vectorPdf.ts')}'
      import { GeneratedSheet } from '${importPath('src/GeneratedSheet.tsx')}'
      GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href
      const input = await (await fetch('./input.json')).json()
      const originalProject = JSON.stringify(input.project)
      const { scene, findings } = await buildGenerationSheet(input)
      const pdf = await writeVectorPdf(scene, input.template, input.generatedAt)
      let binary = ''
      for (const byte of pdf.bytes) binary += String.fromCharCode(byte)
      const loading = getDocument({ data: pdf.bytes.slice(), isEvalSupported: false })
      const document = await loading.promise
      const page = await document.getPage(1)
      const text = await page.getTextContent()
      const operators = await page.getOperatorList()
      const readback = {
        view: page.view,
        text: text.items.map(item => item.str).join('\\n'),
        vectorOperators: operators.fnArray.filter(fn => fn === 91).length,
      }
      await loading.destroy()
      createRoot(globalThis.document.getElementById('root')!).render(
        React.createElement(GeneratedSheet, {
          scene, pdf, findings, filename: 'FA-5 / synthetic: test?',
          comparison: React.createElement('p', null, 'Synthetic comparison evidence'),
        }),
      )
      globalThis.generatedSheetEvidence = {
        scene, findings, readback,
        pdf: { sha256: pdf.sha256, sceneDigest: pdf.sceneDigest, outputDigest: pdf.outputDigest,
          generatorVersion: pdf.generatorVersion, pdfLibVersion: pdf.pdfLibVersion,
          byteLength: pdf.bytes.byteLength, base64: btoa(binary) },
        inputProjectUnchanged: originalProject === JSON.stringify(input.project),
      }
      globalThis.generatedSheetReady = true
    `)
    server = await createServer({
      root,
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 0, strictPort: false },
    })
    await server.listen()
    const address = server.httpServer!.address()
    if (!address || typeof address === 'string') throw Error('Temporary sheet harness has no TCP port')
    await page.goto(`http://127.0.0.1:${address.port}/${harness.slice(root.length + 1).replaceAll('\\', '/')}/index.html`)
    await page.waitForFunction(() => (globalThis as any).generatedSheetReady === true)

    const evidence: any = await page.evaluate(() => (globalThis as any).generatedSheetEvidence)
    expect(evidence.findings).toEqual([])
    expect(evidence.inputProjectUnchanged).toBe(true)
    expect(evidence.readback.view).toEqual([0, 0, 2160, 3024])
    expect(evidence.readback.vectorOperators).toBeGreaterThan(0)
    expect(evidence.readback.text).toContain(fixture.sheet.identifier)
    expect(evidence.readback.text).toContain(fixture.sheet.title)
    expect(evidence.pdf.sceneDigest).toBe(evidence.scene.digest)
    expect(evidence.pdf.generatorVersion).toBe('studio-vector-pdf@1')
    expect(evidence.pdf.pdfLibVersion).toBe('1.17.1')

    const svg = page.getByRole('img', { name: new RegExp(fixture.sheet.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
    await expect(svg).toBeVisible()
    await expect(svg).toHaveAttribute('viewBox', '0 0 2160 3024')
    await expect(svg).toHaveAttribute('data-scene-digest', evidence.scene.digest)
    await expect(svg.locator('g[data-layer-id]')).toHaveCount(7)
    const expectedIds = evidence.scene.layers.flatMap((layer: any) => layer.elements.map((element: any) => element.id)).sort()
    const actualIds = await svg.locator('[data-element-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-element-id')).sort())
    expect(actualIds).toEqual(expectedIds)
    await expect(page.getByText('Synthetic comparison evidence')).toBeVisible()

    const downloadEvent = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
    const download = await downloadEvent
    expect(download.suggestedFilename()).toMatch(/^FA-5.*\.pdf$/)
    expect(download.suggestedFilename()).not.toMatch(/[\\/:*?"]/)
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    if (stream) for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const downloaded = Buffer.concat(chunks)
    const expected = Buffer.from(evidence.pdf.base64, 'base64')
    expect(downloaded.equals(expected)).toBe(true)
    expect(createHash('sha256').update(downloaded).digest('hex')).toBe(evidence.pdf.sha256)

    await page.goto(process.env.STUDIO_TEST_URL!)
    const after = await page.evaluate(async ({ base, id }) => {
      const response = await fetch(base + `/api/v1/projects/${id}`)
      return { status: response.status, body: await response.json() }
    }, { base: process.env.STUDIO_TEST_URL!, id: before.project.id })
    expect(after.status).toBe(200)
    expect(after.body.revision).toBe(before.revision)
    expect(after.body.project).toEqual(before.project)
    expect(projectWrites).toEqual([])
    expect(encoder.encode(JSON.stringify(evidence.scene)).byteLength).toBeLessThanOrEqual(2 * 1024 * 1024)
  } finally {
    await server?.close()
    await rm(harness, { recursive: true, force: true })
  }
})
