import { test as base, expect, type Page } from '@playwright/test'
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
  await expect(page.getByRole('button', { name: 'New project' })).toBeEnabled()
}
export const test = base.extend({
  page: async ({ page }, use) => {
    await enter(page)
    await use(page)
  },
})
