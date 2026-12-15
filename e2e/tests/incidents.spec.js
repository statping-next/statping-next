// Announcements and incidents on the dashboard's Incidents page.
const { test, expect, adminState } = require('./fixtures')

test.use({ storageState: adminState })

const api = async (page, path) => (await page.request.get(path)).json()

test('create and delete an announcement', async ({ page }) => {
  const title = `E2E announcement ${Date.now()}`
  await page.goto('/dashboard/incidents')
  await page.getByTitle('Create Announcement').click()
  const dialog = page.locator('.incidents-modal-content')
  await dialog.locator('#title').fill(title)
  await dialog.locator('#description').fill('Planned work for the end-to-end tests')
  await dialog.locator('button[type="submit"]').first().click()
  await expect(page.getByText(title)).toBeVisible()
  const message = (await api(page, '/api/messages')).find((m) => m.title === title)
  expect(message, 'announcement saved').toBeTruthy()

  await page.locator('tr', { hasText: title }).locator('.btn-danger').click()
  await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
  await expect(page.getByText(title)).toHaveCount(0)
  expect((await api(page, '/api/messages')).find((m) => m.id === message.id)).toBeUndefined()
})

test('create and delete an incident', async ({ page }) => {
  const title = `E2E incident ${Date.now()}`
  await page.goto('/dashboard/incidents')
  await page.getByTitle('Create Incident').click()
  const dialog = page.locator('.incidents-modal-content')
  await dialog.locator('select').first().selectOption({ index: 1 })
  await dialog.locator('input[type="text"]').first().fill(title)
  await dialog.locator('textarea').fill('Something is broken, for the end-to-end tests')
  await dialog.locator('button[type="submit"]').click()
  const card = page.locator('.card', { hasText: title }).last()
  await expect(card).toBeVisible()

  // Active incidents appear on the public status page (the history page
  // lists archived ones)
  await page.goto('/')
  await expect(page.getByText(title)).toBeVisible()

  await page.goto('/dashboard/incidents')
  await card.getByTitle(/delete/i).click()
  await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
  await expect(page.getByText(title)).toHaveCount(0)
})
