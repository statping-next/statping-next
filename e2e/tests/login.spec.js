// Logging in and out through the real login page.
const { test, expect } = require('./fixtures')

test('wrong password is refused', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#username').fill('admin')
  await page.locator('#password').fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})

test('sign in is disabled until both fields are filled', async ({ page }) => {
  await page.goto('/login')
  const button = page.getByRole('button', { name: 'Sign in' })
  await expect(button).toBeDisabled()
  await page.locator('#username').fill('admin')
  await expect(button).toBeDisabled()
  await page.locator('#password').fill('admin')
  await expect(button).toBeEnabled()
})

test('log in and log out', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#username').fill('admin')
  await page.locator('#password').fill('admin')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/dashboard\/status/)

  await page.getByRole('button', { name: 'Logout' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === 'statping_auth' && c.value)).toBe(false)
  await page.goto('/dashboard/services')
  await expect(page).toHaveURL(/\/login/)
})
