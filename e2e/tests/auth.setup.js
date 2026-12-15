// Logs in once through the real login page and saves the session for the
// tests that need an admin.
const { test, expect, adminState } = require('./fixtures')

test('log in as admin', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#username').fill('admin')
  await page.locator('#password').fill('admin')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/dashboard/)
  await page.context().storageState({ path: adminState })
})
