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

// Test-build-only wrappers run the real algorithms before exposing their actual
// results to one-shot harness gates. Production source and public props remain
// unchanged; the hooks are installed only by PlanGenerationHarness.
function controlledPlanOperations() {
  const asynchronous = [
    { file: 'roomDetection.ts', name: 'detectRooms' },
    { file: 'planScale.ts', name: 'proposePlanScale' },
    { file: 'planScale.ts', name: 'confirmPlanScale' },
    { file: 'roomInference.ts', name: 'createRoomReview' },
    { file: 'roomInference.ts', name: 'reviewRoom' },
  ]
  return {
    name: 'workflow-plan-generation-controlled-promises',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      const file = id.replaceAll('\\', '/').split('/').at(-1)
      let transformed = code
      if (file === 'PlanGenerationWizard.tsx') {
        // Observe the same commit as the rendered controls. Passive effects can
        // lag behind Playwright, especially on hosted Windows.
        const marker = '  function updateDraft('
        if (!code.includes(marker)) throw new Error('Cannot observe wizard draft.')
        transformed = "import { useLayoutEffect as observeDraft } from 'react'\n" +
          code.replace(marker, "  observeDraft(() => (globalThis as any).__planGenerationTestControl?.observe(draft), [draft])\n" + marker)
      }
      for (const operation of asynchronous.filter(candidate => candidate.file === file)) {
        const declaration = `export async function ${operation.name}(`
        if (!transformed.includes(declaration)) throw new Error(`Cannot instrument ${operation.name}.`)
        const original = `${operation.name}OriginalForWorkflowTest`
        transformed = transformed.replace(declaration, `async function ${original}(`) + `\n
export async function ${operation.name}(...args: Parameters<typeof ${original}>): ReturnType<typeof ${original}> {
  const result = await ${original}(...args)
  await (globalThis as any).__planGenerationTestControl?.hold(${JSON.stringify(operation.name)})
  return result
}\n`
      }
      if (file === 'roomInference.ts') {
        const declaration = 'export function buildRoomCrop('
        if (!transformed.includes(declaration)) throw new Error('Cannot instrument buildRoomCrop.')
        transformed = transformed.replace(declaration, 'function buildRoomCropOriginalForWorkflowTest(') + `\n
export function buildRoomCrop(...args: Parameters<typeof buildRoomCropOriginalForWorkflowTest>): ReturnType<typeof buildRoomCropOriginalForWorkflowTest> {
  const result = buildRoomCropOriginalForWorkflowTest(...args)
  ;(globalThis as any).__planGenerationTestControl?.cropBuilt(args[2])
  return result
}\n`
      }
      return transformed === code ? null : transformed
    },
  }
}

async function compileHarness() {
  const outDir = output()
  await build({
    configFile: false,
    root,
    base: '/__workflow-test/',
    logLevel: 'silent',
    define: {
      __VERSION__: JSON.stringify('workflow-test'),
      __BUILD__: JSON.stringify('workflow-test'),
    },
    plugins: [controlledPlanOperations()],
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
