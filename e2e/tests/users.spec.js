// Creating a user, logging in as them, and deleting them.
const { test, expect, adminState } = require('./fixtures')

test.describe('as admin', () => {
  test.use({ storageState: adminState })

  test('create a user who can log in, then delete them', async ({ page, browser }) => {
    const username = `e2e${Date.now()}`
    await page.goto('/dashboard/users')
    await page.locator('#username').fill(username)
    await page.locator('#email').fill(`${username}@example.test`)
    await page.locator('#password').fill('e2e-password')
    await page.locator('#password_confirm').fill('e2e-password')
    await page.getByRole('button', { name: /create user/i }).click()
    await expect(page.locator('tr', { hasText: username })).toBeVisible()

    // A non-admin user lands on their account page, not the dashboard
    const other = await browser.newContext()
    const userPage = await other.newPage()
    await userPage.goto('/login')
    await userPage.locator('#username').fill(username)
    await userPage.locator('#password').fill('e2e-password')
    await userPage.getByRole('button', { name: 'Sign in' }).click()
    await expect(userPage).toHaveURL(/\/account/)
    await other.close()

    await page.locator('tr', { hasText: username }).locator('.btn-danger').click()
    await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
    await expect(page.locator('tr', { hasText: username })).toHaveCount(0)
  })
})
