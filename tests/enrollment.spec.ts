import { test, expect } from '@playwright/test'
import { start } from '../server/api.ts'
import { independentOtp } from './totpFixture.ts'

test('blocked cookies create no account and interrupted enrollment resumes', async ({
  page,
  request,
}) => {
  const app = await start(0, ':memory:', Date.now, 'browser-cookie-test')
  try {
    let blocked = true
    await page.route('**/api/v1/**', async (route) => {
      const response = await route.fetch()
      const headers = { ...response.headers() }
      if (blocked) {
        delete headers['set-cookie']
        await page.context().clearCookies()
      }
      await route.fulfill({ response, headers })
    })
    await page.goto(app.url)
    await expect(page.getByRole('heading', { name: 'Allow cookies to continue' })).toBeVisible()
    await expect(page.getByText(app.url, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create administrator' })).toHaveCount(0)
    const session = await (await request.get(app.url + '/api/v1/session')).json()
    expect(session.setup).toBe(true)

    blocked = false
    await page.getByRole('button', { name: 'Check again' }).click()
    await page.getByLabel('Setup code').fill('browser-cookie-test')
    await page.getByLabel('Username').fill('Owner')
    await page.getByLabel('Password', { exact: true }).fill('synthetic-password-123')
    await page.getByLabel('Confirm password').fill('synthetic-password-123')
    const setupResponse = page.waitForResponse((response) => response.url().endsWith('/setup'))
    await page.getByRole('button', { name: 'Create administrator' }).click()
    expect((await setupResponse).status()).toBe(202)

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await expect(page.getByText(/If administrator setup was interrupted/)).toBeVisible()
    await page.getByLabel('Username').fill('Owner')
    await page.getByLabel('Password', { exact: true }).fill('synthetic-password-123')
    const loginResponse = page.waitForResponse((response) => response.url().endsWith('/login'))
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const challenge = await (await loginResponse).json()
    await page
      .getByLabel('Verification code')
      .fill(independentOtp(challenge.secret, Math.floor(Date.now() / 30000)))
    await page.getByRole('button', { name: 'Verify', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Save your recovery kit' })).toBeVisible()
    await page.getByRole('button', { name: 'I saved my kit' }).click()
    await expect(page.getByRole('button', { name: 'New project' })).toBeVisible()
  } finally {
    await app.close()
  }
})
