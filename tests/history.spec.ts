import { test, expect, confirmFactor } from './signedIn.ts'
test('restore as a new revision and verify a project archive', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('New project').click()
  await page.getByLabel('Project name').fill('Revision example')
  await button('Create project').click()
  await button('Smoke detector').click()
  await page.getByTestId('sheet').click({ position: { x: 176, y: 154 } })
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(page.locator('.save')).toHaveText('Saved')
  await button('Revision history').click()
  await expect(page.getByRole('dialog')).toContainText('StudioAdmin')
  await page.screenshot({ path: 'artifacts/history.png' })
  page.once('dialog', (d) => d.accept())
  await button('Restore revision 1').click()
  await expect(page.getByTestId('device')).toHaveCount(0)
  await expect(page.locator('.save')).toHaveText('Saved')
  await button('Revision history').click()
  await expect(page.getByRole('dialog')).toContainText('Revision 3 (open)')
  await expect(button('Restore revision 2')).toBeEnabled()
  await page.keyboard.press('Escape')
  await button('My account').click()
  await button('Project backups').click()
  await button('Back up now').click()
  await expect(page.getByRole('dialog')).toContainText('Backup verified.')
})

test('signing back in after session loss offers the interrupted edit without rewriting the saved revision', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('New project').click()
  await page.getByLabel('Project name').fill('Session recovery')
  await button('Create project').click()
  await button('Smoke detector').click()
  const api = '/api/v1/projects/' + new URL(page.url()).hash.slice(1)
  await page.route(api, (route) =>
    route.request().method() === 'PUT' ? route.fulfill({ status: 401, body: '{}' }) : route.continue(),
  )
  const staged = page.waitForResponse((r) => r.url().endsWith('/draft') && r.status() === 200)
  await page.getByTestId('sheet').click({ position: { x: 130, y: 145 } })
  await staged
  await expect(page.locator('.save')).toHaveText('Unsaved')
  await page.unroute(api)
  await page.evaluate(async () => {
    await fetch('/api/v1/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
    window.dispatchEvent(new Event('focus'))
  })
  await expect(button('Sign in')).toBeVisible()
  await page.getByLabel('Username').fill('StudioAdmin')
  await page.getByLabel('Password', { exact: true }).fill(process.env.STUDIO_TEST_PASSWORD!)
  await button('Sign in').click()
  await confirmFactor(page, false)
  await expect(button('Recover edit')).toBeEnabled()
  await expect(page.getByTestId('device')).toHaveCount(0)
  await button('Recover edit').click()
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(page.locator('.save')).toHaveText('Saved')
  await page.reload()
  await expect(page.getByTestId('device')).toHaveCount(1)
  await expect(button('Recover edit')).toHaveCount(0)
})
