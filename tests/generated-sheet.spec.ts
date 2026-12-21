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
  const fixture = await syntheticCompletedSheetInput({
    families: ['P'], includePowerSupply: false,
    sheetScale: '0.75', sheetWidthPt: 1800, sheetHeightPt: 900,
  })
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
      import { flushSync } from 'react-dom'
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
      const root = createRoot(globalThis.document.getElementById('root')!)
      const renderSheet = (result, output) => root.render(
        React.createElement(GeneratedSheet, {
          result, pdf: output, filename: 'FA-5 / synthetic: test?',
          comparison: React.createElement('p', null, 'Synthetic comparison evidence'),
        }),
      )
      renderSheet({ scene, findings }, pdf)
      globalThis.showDefectiveSheet = async () => {
        const defectiveInput = structuredClone(input)
        defectiveInput.sheet = { ...defectiveInput.sheet, title: 'X'.repeat(1000) }
        const defectiveResult = await buildGenerationSheet(defectiveInput)
        const defectivePdf = await writeVectorPdf(defectiveResult.scene, defectiveInput.template, defectiveInput.generatedAt)
        renderSheet(defectiveResult, defectivePdf)
        globalThis.defectiveSheetEvidence = {
          findings: defectiveResult.findings,
          sceneDigest: defectiveResult.scene.digest,
          pdfSceneDigest: defectivePdf.sceneDigest,
        }
        globalThis.defectiveSheetReady = true
      }
      globalThis.showMismatchedSheet = () => {
        renderSheet({ scene, findings }, { ...pdf, sceneDigest: '0'.repeat(64) })
        globalThis.mismatchedSheetReady = true
      }
      globalThis.showIntegrityCase = (name) => {
        let changedScene = scene
        let changedPdf = pdf
        if (name === 'mutated-scene') {
          changedScene = structuredClone(scene)
          changedScene.observations.sheet.title = 'Unsealed browser title'
        } else if (name === 'altered-bytes') {
          const bytes = pdf.bytes.slice()
          bytes[Math.floor(bytes.length / 2)] ^= 1
          changedPdf = { ...pdf, bytes }
        } else if (name === 'truncated-bytes') {
          changedPdf = { ...pdf, bytes: pdf.bytes.slice(0, -1) }
        } else if (name === 'wrong-sha256') {
          changedPdf = { ...pdf, sha256: '0'.repeat(64) }
        } else if (name === 'wrong-output-digest') {
          changedPdf = { ...pdf, outputDigest: '0'.repeat(64) }
        } else if (name === 'generator-drift') {
          changedPdf = { ...pdf, generatorVersion: 'studio-vector-pdf@forged' }
        } else if (name === 'pdf-lib-drift') {
          changedPdf = { ...pdf, pdfLibVersion: '0.0.0-forged' }
        }
        renderSheet({ scene: changedScene, findings }, changedPdf)
        globalThis.integrityCaseReady = name
      }
      globalThis.showValidSheetWithPendingEvidence = () => {
        flushSync(() => renderSheet({ scene, findings }, pdf))
        const button = globalThis.document.querySelector('button')
        globalThis.validPendingEvidence = {
          disabled: button?.disabled,
          pendingText: globalThis.document.body.textContent?.includes('Verifying PDF integrity…'),
        }
      }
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
    await expect(page.getByText('No sheet generation issues.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled()

    let downloadCount = 0
    page.on('download', () => { downloadCount += 1 })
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
    expect(downloadCount).toBe(1)

    await page.evaluate(() => (globalThis as any).showDefectiveSheet())
    await page.waitForFunction(() => (globalThis as any).defectiveSheetReady === true)
    const defective: any = await page.evaluate(() => (globalThis as any).defectiveSheetEvidence)
    expect(defective.findings.some((finding: any) => finding.code === 'sheet-element-clipped')).toBe(true)
    expect(defective.pdfSceneDigest).toBe(defective.sceneDigest)
    const defectiveDownload = page.getByRole('button', { name: 'Download PDF', exact: true })
    await expect(defectiveDownload).toBeDisabled()
    await expect(page.getByText('sheet-element-clipped', { exact: true })).toBeVisible()
    await expect(page.getByText('No sheet generation issues.')).toHaveCount(0)
    await defectiveDownload.evaluate(button => (button as HTMLButtonElement).click())
    expect(downloadCount).toBe(1)

    await page.evaluate(() => (globalThis as any).showMismatchedSheet())
    await page.waitForFunction(() => (globalThis as any).mismatchedSheetReady === true)
    const mismatchedDownload = page.getByRole('button', { name: 'Download PDF', exact: true })
    await expect(mismatchedDownload).toBeDisabled()
    await expect(page.getByText('sheet-pdf-scene-mismatch', { exact: true })).toBeVisible()
    await expect(page.getByText('No sheet generation issues.')).toHaveCount(0)
    await mismatchedDownload.evaluate(button => (button as HTMLButtonElement).click())
    expect(downloadCount).toBe(1)

    for (const [name, code] of [
      ['mutated-scene', 'sheet-scene-digest-mismatch'],
      ['altered-bytes', 'sheet-pdf-sha256-mismatch'],
      ['truncated-bytes', 'sheet-pdf-sha256-mismatch'],
      ['wrong-sha256', 'sheet-pdf-sha256-mismatch'],
      ['wrong-output-digest', 'sheet-pdf-output-digest-mismatch'],
      ['generator-drift', 'sheet-pdf-generator-version-mismatch'],
      ['pdf-lib-drift', 'sheet-pdf-lib-version-mismatch'],
    ]) {
      await page.evaluate(caseName => (globalThis as any).showIntegrityCase(caseName), name)
      await page.waitForFunction(caseName => (globalThis as any).integrityCaseReady === caseName, name)
      const guardedDownload = page.getByRole('button', { name: 'Download PDF', exact: true })
      await expect(guardedDownload).toBeDisabled()
      await expect(page.getByText(code, { exact: true })).toBeVisible()
      await expect(page.getByText('No sheet generation issues.')).toHaveCount(0)
      await guardedDownload.evaluate(button => (button as HTMLButtonElement).click())
      expect(downloadCount).toBe(1)
    }

    await page.evaluate(() => (globalThis as any).showValidSheetWithPendingEvidence())
    expect(await page.evaluate(() => (globalThis as any).validPendingEvidence)).toEqual({ disabled: true, pendingText: true })
    const validAgain = page.getByRole('button', { name: 'Download PDF', exact: true })
    await expect(validAgain).toBeEnabled()
    await expect(page.getByText('No sheet generation issues.')).toBeVisible()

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
