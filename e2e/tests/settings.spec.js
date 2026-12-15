// Saving settings, dark mode, and the theme editor.
const { test, expect, adminState } = require('./fixtures')

test.use({ storageState: adminState })

test('change the site name', async ({ page }) => {
  const core = await (await page.request.get('/api')).json()
  const name = `Statping E2E ${Date.now()}`
  await page.goto('/dashboard/settings')
  await page.locator('#project').fill(name)
  await page.locator('#save_core').click()
  await expect.poll(async () => (await (await page.request.get('/api')).json()).name).toBe(name)
  await page.goto('/')
  await expect(page).toHaveTitle(new RegExp(name))

  // Put it back
  await page.goto('/dashboard/settings')
  await page.locator('#project').fill(core.name)
  await page.locator('#save_core').click()
  await expect.poll(async () => (await (await page.request.get('/api')).json()).name).toBe(core.name)
})

test('dark mode is kept after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to Dark Mode' }).click()
  await expect(page.locator('.dark-theme').first()).toBeVisible()
  await page.reload()
  await expect(page.locator('.dark-theme').first()).toBeVisible()
  await page.getByRole('button', { name: /switch to light mode/i }).click()
  await expect(page.locator('.dark-theme')).toHaveCount(0)
})

test('theme editor: create, edit and delete custom styles', async ({ page }) => {
  await page.goto('/dashboard/settings')
  await page.locator('#v-pills-style-tab').click()
  await page.locator('#enable_assets').click()

  // The code editors load with the theme's SCSS
  const editor = page.locator('.CodeMirror').first()
  await expect(editor).toBeVisible()
  await expect(editor).toContainText('$')

  // Type into the first editor and save
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\n// e2e-marker\n')
  await page.locator('#save_assets').click()
  await expect.poll(async () => (await (await page.request.get('/api/theme')).json()).variables).toContain('e2e-marker')

  // Remove the custom styles again
  await page.locator('#delete_assets').click()
  await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
  await expect(page.locator('#enable_assets')).toBeVisible()
})
