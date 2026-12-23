import { test, expect } from './signedIn.ts'
import { loadOwnerSamples } from './fixtures/ownerSamples.mjs'

test('owner upload and production readiness for generation', async ({ page, browser }) => {
  const samples = await loadOwnerSamples()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('New project').click()
  await page.getByLabel('Project name').fill('Private plan verification')
  await button('Create project').click()
  await button('Generate from plan').click()
  const wizard = page.getByTestId('plan-generation-wizard')
  await expect(wizard.getByText(/New construction/)).toBeVisible()
  await wizard.getByLabel('Company name').fill('OnGuard Security Solutions')
  const start = performance.now()
  await wizard.getByTestId('plan-source-input').setInputFiles(samples.sourcePath)
  const alert = wizard.getByRole('alert')
  const scale = wizard.getByTestId('plan-scale-proposal')
  await scale.or(alert).first().waitFor({ timeout: 10000 })
  const elapsed = performance.now() - start
  console.log(browser.version(), 'Source analysis attempt in ms', elapsed)
  expect(elapsed).toBeLessThanOrEqual(10000)
  if (await alert.isVisible()) console.log(await alert.innerText())
  const missing = wizard.getByTestId('equipment-evidence-unavailable')
  if (await missing.isVisible()) console.log(await missing.innerText())
  expect(await scale.isVisible(), 'Resolve PDF analysis before confirming scale').toBe(true)
  await expect(missing, 'Install exact reviewed equipment before Generate').toHaveCount(0)
})
