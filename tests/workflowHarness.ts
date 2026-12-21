import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { expect, type Page } from './signedIn.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = () => resolve(process.env.STUDIO_TEST_FOLDER!, 'workflow-harness')
let compiled: Promise<string> | undefined
const installed = new WeakSet<Page>()

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

async function compileHarness() {
  const outDir = output()
  await build({
    configFile: false,
    root,
    base: '/__workflow-test/',
    logLevel: 'silent',
    worker: {
      plugins: () => [{
        name: 'workflow-pdf-worker-configuration',
        transform(code, id) {
          if (!id.includes('vectorPlan.worker')) return null
          return `import { GlobalWorkerOptions as WorkflowPdfOptions } from 'pdfjs-dist';\nimport WorkflowPdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';\nWorkflowPdfOptions.workerSrc = WorkflowPdfWorker;\n${code}`
        },
      }],
    },
    define: {
      __VERSION__: JSON.stringify('workflow-test'),
      __BUILD__: JSON.stringify('workflow-test'),
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      rollupOptions: {
        input: resolve(root, 'tests/workflowHarness.tsx'),
        output: {
          entryFileNames: 'harness.js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: (asset) => asset.name?.endsWith('.css')
            ? 'harness.css'
            : 'assets/[name]-[hash][extname]',
        },
      },
    },
  })
  return outDir
}

export async function installWorkflowHarness(page: Page) {
  if (installed.has(page)) return
  compiled ??= compileHarness().catch((error) => {
    compiled = undefined
    throw error
  })
  const outDir = await compiled
  await page.route(/\/__workflow-test(?:\?.*)?$/, (route) => route.fulfill({
    status: 200,
    contentType: 'text/html; charset=utf-8',
    body: '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Workflow component test harness</title><link rel="stylesheet" href="/__workflow-test/harness.css"></head><body><div id="root"></div><script type="module" src="/__workflow-test/harness.js"></script></body></html>',
  }))
  await page.route(/\/__workflow-test\/.+/, async (route) => {
    const pathname = new URL(route.request().url()).pathname
    const relative = decodeURIComponent(pathname.slice('/__workflow-test/'.length))
    const file = resolve(outDir, relative)
    if (file !== outDir && !file.startsWith(outDir + sep)) {
      return route.fulfill({ status: 403, body: 'Forbidden' })
    }
    const body = await readFile(file).catch(() => null)
    if (!body) return route.fulfill({ status: 404, body: 'Not found' })
    return route.fulfill({
      status: 200,
      contentType: contentTypes[extname(file)] ?? 'application/octet-stream',
      body,
    })
  })
  installed.add(page)
}

export async function openWorkflowHarness(page: Page, mode: 'equipment' | 'placement', id: string) {
  await installWorkflowHarness(page)
  await page.goto(`/__workflow-test?mode=${mode}&id=${encodeURIComponent(id)}`)
  // A reload transfers the previous document's lease without a timed delay.
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  if (mode === 'equipment') await expect(page.getByLabel('Equipment selection')).toBeVisible()
  else await expect(page.getByTestId('placement-panel')).toBeVisible()
}
