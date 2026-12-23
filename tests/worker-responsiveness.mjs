// Run after npm run build. Use the emitted worker and real Playwright input
// so the browser can only report an event when the main thread processes it.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { start } from '../server/api.ts'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { onePageVectorPdf, rectangleOperators } from './fixtures/vectorDocuments.mjs'
import { readdirSync, mkdtempSync } from 'node:fs'
const asset = readdirSync('dist/assets').find((name) => name.startsWith('vectorPlan.worker-'))
assert.ok(asset, 'Build the production worker before measuring responsiveness.')
const url = '/assets/' + asset
const root = mkdtempSync(join(tmpdir(), 'fas15-runtime-'))
const app = await start(0, join(root, 'studio.sqlite'), Date.now, crypto.randomUUID())
let browser
try {
  browser = await chromium.launch({ channel: 'chromium' })
  const page = await browser.newPage()
  await page.goto(app.url)
  await page.setContent('<button autofocus style="width:200px;height:120px">Input check</button>')
  for (const count of [3500, 5200]) {
    const bytes = onePageVectorPdf({
      widthPt: 1800,
      heightPt: 1600,
      operators: Array.from({ length: count }, (_, i) =>
        rectangleOperators(10 + (i % 80) * 20, 10 + Math.floor(i / 80) * 20, 14, 14),
      ).join('\n'),
      text: Array.from({ length: 150 }, (_, i) => ({
        x: 10 + Math.floor(i / 15) * 90,
        y: 1320 + (i % 15) * 16,
        size: 7,
        value: 'Label ' + i,
      })),
    })
    await page.evaluate(
      ({ url, bytes }) => {
        const requestId = crypto.randomUUID()
        const ticks = [performance.now()]
        const worker = new Worker(url, { type: 'module' })
        const metrics = (window.metrics = { events: 0, keys: 0, progress: 0, done: false })
        const button = document.querySelector('button')
        button.onpointerdown = (ev) => {
          if (ev.isTrusted && !metrics.done) metrics.events++
        }
        button.onkeydown = (ev) => {
          if (ev.isTrusted && !metrics.done) metrics.keys++
        }
        worker.onerror = () => {
          metrics.done = true
          metrics.error = 'worker error'
        }
        worker.onmessage = (e) => {
          if (e.data.requestId !== requestId || !['progress', 'error', 'result'].includes(e.data.type)) return
          ticks.push(performance.now())
          if (e.data.type === 'progress') {
            metrics.progress++
            return
          }
          metrics.done = true
          metrics.error = e.data.message
          metrics.paths = e.data.result?.paths.length
          metrics.size = e.data.result?.serializedBytes
          metrics.elapsed = ticks.at(-1) - ticks[0]
          metrics.gap = Math.max(...ticks.slice(1).map((v, i) => v - ticks[i]))
          worker.terminate()
        }
        worker.postMessage({
          requestId,
          type: 'extract',
          input: {
            bytes: new Uint8Array(bytes),
            filename: 'synthetic.pdf',
            sourceId: crypto.randomUUID(),
            page: 1,
          },
        })
      },
      { url, bytes: [...bytes] },
    )
    for (let i = 0; i < 150; i++) {
      await page.mouse.click(80, 70)
      await page.keyboard.press('Enter')
      await new Promise((r) => setTimeout(r, 20))
      if (await page.evaluate(() => window.metrics.done)) break
    }
    const result = await page.evaluate(() => window.metrics)
    console.log(browser.version(), count, result)
    assert.ok(result.done, 'Bounded analysis did not finish')
    assert.ok(result.progress > 0 && result.gap <= 500, 'Worker progress gap exceeded 500 ms')
    assert.ok(result.events > 0 && result.keys > 0, 'No trusted pointer or keyboard input during analysis')
    if (count === 3500) {
      assert.equal(result.error, undefined)
      assert.equal(result.paths, count)
      assert.ok(result.size <= 2097152)
    } else {
      assert.match(result.error, /serialized-byte limit exceeded/)
      assert.equal(result.paths, undefined)
    }
  }
} finally {
  try {
    await browser?.close()
  } finally {
    await app.close()
  }
}
