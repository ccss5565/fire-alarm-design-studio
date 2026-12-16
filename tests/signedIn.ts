import { test as base, expect, type Page } from '@playwright/test'
import { independentOtp } from './totpFixture.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const serviceScratch = (name: string) => join(
  process.env.STUDIO_TEST_FOLDER!,
  `${name}-${new URL(process.env.STUDIO_TEST_URL!).port}.tmp`,
)

export async function confirmFactor(page: Page, enroll: boolean, owner = false) {
  const scratch = serviceScratch('fixture')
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

const sessionScratch = () => serviceScratch('session')

async function saveAdminSession(page: Page) {
  try {
    const session = await (await page.request.get('/api/v1/session')).json()
    if (session.user?.username === 'StudioAdmin' && session.user.role === 'Admin') {
      writeFileSync(sessionScratch(), JSON.stringify(await page.context().cookies()), { mode: 0o600 })
    }
  } catch {
    // Offline scenarios retain the last valid synthetic session without reading page secrets.
  }
}

async function restoreAdminSession(page: Page) {
  if (!existsSync(sessionScratch())) return false
  await page.context().addCookies(JSON.parse(readFileSync(sessionScratch(), 'utf8')))
  const session = await (await page.request.get('/api/v1/session')).json()
  if (session.user?.username !== 'StudioAdmin' || session.user.role !== 'Admin') {
    await page.context().clearCookies()
    return false
  }
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'New project' })).toBeEnabled()
  return true
}

export async function enter(page: Page) {
  if (await restoreAdminSession(page)) return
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
  await saveAdminSession(page)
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
    await saveAdminSession(page)
  },
})
