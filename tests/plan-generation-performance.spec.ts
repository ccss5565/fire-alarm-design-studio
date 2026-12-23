import { test, expect } from './signedIn.ts'
import { independentPlans, syntheticVectorDocument } from './fixtures/vectorDocuments.mjs'
import { installWorkflowHarness } from './workflowHarness.ts'

test('cold worker extracts the bounded public plan while controls remain responsive', async ({
  page,
  browser,
}) => {
  await installWorkflowHarness(page)
  await page.goto(process.env.STUDIO_TEST_URL + '/__workflow-test?mode=performance')
  await page.waitForFunction(() => typeof (globalThis as any).extractInWorker === 'function')
  const fixture = syntheticVectorDocument()
  const metrics = await page.evaluate(
    async (input) => {
      const button = document.createElement('button')
      document.body.append(button)
      let clicks = 0,
        keys = 0,
        workers = 0
      button.onpointerdown = () => {
        clicks++
      }
      button.onkeydown = () => {
        keys++
      }
      const WorkerClass = window.Worker
      window.Worker = class extends WorkerClass {
        constructor(path: string | URL, opts?: WorkerOptions) {
          super(path, opts)
          workers++
        }
      }
      const ticks: number[] = [performance.now()]
      const timer = setInterval(() => {
        button.dispatchEvent(new PointerEvent('pointerdown'))
        button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      }, 10)
      const result = await (globalThis as any).extractInWorker({
        ...input,
        bytes: new Uint8Array(input.bytes),
        onProgress: () => ticks.push(performance.now()),
      })
      ticks.push(performance.now())
      clearInterval(timer)
      return {
        paths: result.paths.length,
        labels: result.text.length,
        elapsed: ticks.at(-1)! - ticks[0],
        gap: Math.max(...ticks.slice(1).map((v, i) => v - ticks[i])),
        workers,
        keys,
        clicks,
      }
    },
    { ...fixture, bytes: [...fixture.bytes] },
  )
  console.log('Worker timing', browser.version(), metrics)
  expect(metrics).toMatchObject({ paths: 500, labels: 150, workers: 1 })
  expect(metrics.elapsed).toBeLessThanOrEqual(2000)
  expect(metrics.gap).toBeLessThanOrEqual(500)
  expect(metrics.clicks).toBeGreaterThan(0)
  expect(metrics.keys).toBeGreaterThan(0)
})
test('production wizard loads a vector plan with the packaged PDF worker', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('New project').click()
  await page.getByLabel('Project name').fill('Public vector check')
  await button('Create project').click()
  await button('Generate from plan').click()
  await page.getByTestId('plan-source-input').setInputFiles({
    name: 'public-plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(independentPlans()[0].variants[0].bytes),
  })
  await expect(page.getByTestId('plan-scale-proposal')).toBeVisible()
})
