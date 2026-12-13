import { test as base, expect, type Page } from '@playwright/test'
import { independentOtp } from './totpFixture.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export async function confirmFactor(page: Page, enroll: boolean, owner = false) {
  const scratch = join(process.env.STUDIO_TEST_FOLDER!, 'fixture.tmp')
  let codes: string[] = enroll ? [] : JSON.parse(readFileSync(scratch, 'utf8'))
  const input = page.getByLabel('Verification code')
  await expect(input).toBeVisible()
  if (enroll) await page.getByText('Can’t scan the QR code?', { exact: true }).click()
  const factor = enroll
    ? independentOtp(await page.locator('code.kit').innerText(), Math.floor(Date.now() / 30000))
    : codes.shift()!
  if (!enroll) writeFileSync(scratch, JSON.stringify(codes))
  await input.fill(factor)
  await page.getByRole('button', { name: 'Verify', exact: true }).click()
  if (enroll) {
    const kit = page.locator('pre.kit')
    await kit.waitFor({ state: 'attached' })
    if (owner) codes = (await kit.textContent())!.trim().split('\n').slice(1)
    if (owner) writeFileSync(scratch, JSON.stringify(codes), { mode: 0o600 })
    await page.getByRole('button', { name: 'I saved my kit' }).click()
  }
}
export { expect, type Page }
export async function enter(page: Page) {
  await page.goto('/')
  const setup = (await (await page.request.get('/api/v1/session')).json()).setup
  if (setup) await page.getByLabel('Setup code').fill(process.env.STUDIO_TEST_CODE!)
  await page.getByLabel('Username').fill('StudioAdmin')
  const password = process.env.STUDIO_TEST_PASSWORD!
  await page.getByLabel('Password', { exact: true }).fill(password)
  if (setup) await page.getByLabel('Confirm password').fill(password)
  await page
    .getByRole('button', { name: setup ? 'Create administrator' : 'Sign in', exact: true })
    .click()
  await confirmFactor(page, setup, true)
  await expect(page.getByRole('button', { name: 'New project' })).toBeEnabled()
}
export const test = base.extend({
  baseURL: async ({}, use) => {
    const url = process.env.STUDIO_TEST_URL
    if (!url) throw Error('No isolated Studio test service')
    await use(url)
  },
  page: async ({ page }, use) => {
    await enter(page)
    await use(page)
  },
})
