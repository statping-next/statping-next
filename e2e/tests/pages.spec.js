// Loads every page and checks that it renders without errors.
const { test, expect, adminState } = require('./fixtures')

test.describe('public pages', () => {
  test('status page lists services', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.service-entry-wrapper').first()).toBeVisible()
    await expect(page.locator('.service-entry-wrapper')).not.toHaveCount(0)
  })

  test('service page', async ({ page }) => {
    const service = await (await page.request.get('/api/services/1')).json()
    await page.goto('/service/1')
    await expect(page.getByRole('heading', { level: 2, name: service.name })).toBeVisible()
    await expect(page.locator('body')).toContainText('Last Checked')
  })

  test('incident history', async ({ page }) => {
    await page.goto('/incidents')
    await expect(page.locator('body')).toContainText(/incident/i)
  })

  test('login page', async ({ page }) => {
    await page.goto('/login')
    await expect(page.locator('#username')).toBeVisible()
  })

  test('unknown page shows not found', async ({ page }) => {
    await page.goto('/no-such-page')
    await expect(page.locator('body')).toContainText(/not found|404/i)
  })

  test('dashboard needs a login', async ({ page }) => {
    await page.goto('/dashboard/services')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('admin pages', () => {
  test.use({ storageState: adminState })

  const pages = [
    '/dashboard/status',
    '/dashboard/services',
    '/dashboard/create_service',
    '/dashboard/edit_service/1',
    '/dashboard/service/1/failures',
    '/dashboard/service/1/checkins',
    '/dashboard/incidents',
    '/dashboard/users',
    '/dashboard/settings',
    '/dashboard/logs',
    '/dashboard/help',
    '/dashboard/api_keys',
    '/dashboard/import',
    '/account',
  ]
  for (const path of pages) {
    test(`loads ${path}`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(path.replace(/\//g, '\\/') + '$'))
      await page.waitForLoadState('networkidle')
      await expect(page.locator('#app, body').first()).not.toBeEmpty()
    })
  }

  test('every settings tab', async ({ page }) => {
    await page.goto('/dashboard/settings')
    const tabs = page.locator('#v-pills-tab a.nav-link[id]')
    const count = await tabs.count()
    expect(count).toBeGreaterThan(5)
    for (let i = 0; i < count; i++) {
      const tab = tabs.nth(i)
      await tab.click()
      await expect(tab).toHaveClass(/active/)
    }
  })
})
