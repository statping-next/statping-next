// Creating an API key, using it against the API, and deleting it.
const { test, expect, adminState } = require('./fixtures')

test.use({ storageState: adminState })

test('create, use and delete an API key', async ({ page, playwright, baseURL }) => {
  const name = `E2E key ${Date.now()}`
  await page.goto('/dashboard/api_keys')
  await page.locator('form input[type="text"]').first().fill(name)
  await page.locator('form').getByRole('button', { name: /create/i }).click()

  // The key is shown once
  const shown = page.locator('input[readonly]').first()
  await expect(shown).toHaveValue(/^sp_/)
  const key = await shown.inputValue()

  // It works without any browser session
  // An empty session, so only the key can authenticate (otherwise the
  // context would inherit the admin cookie from storageState)
  const anon = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  expect((await anon.get('/api/users')).status(), 'no key, no access').toBe(401)
  const res = await anon.get('/api/users', { headers: { Authorization: `Bearer ${key}` } })
  expect(res.status()).toBe(200)

  // Delete it, after which it stops working
  await page.locator('tr', { hasText: name }).locator('.btn-danger').click()
  const deleted = page.waitForResponse((r) => r.request().method() === 'DELETE' && /\/keys\/\d+$/.test(r.url()))
  await page.locator('.modal').getByRole('button', { name: /revoke api key/i }).click()
  expect((await deleted).status()).toBe(200)
  await expect(page.locator('tr', { hasText: name })).toHaveCount(0)
  const after = await anon.get('/api/users', { headers: { Authorization: `Bearer ${key}` } })
  expect(after.status()).toBe(401)
  await anon.dispose()
})
