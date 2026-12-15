// Creating, editing and deleting a service and a group through the dashboard.
const { test, expect, adminState } = require('./fixtures')

test.use({ storageState: adminState })

const api = async (page, path) => (await page.request.get(path)).json()

test('create, edit and delete a service', async ({ page, baseURL }) => {
  const name = `E2E service ${Date.now()}`

  // Create: an HTTP check against the test server itself, so it is online
  // without needing the internet
  await page.goto('/dashboard/create_service')
  await page.locator('#name').fill(name)
  await page.locator('#service_type').selectOption('http')
  await page.locator('#service_url').fill(`${baseURL}/api`)
  await page.getByRole('button', { name: /create service/i }).click()
  await expect(page).toHaveURL(/\/dashboard\/services$/)
  await expect(page.getByText(name)).toBeVisible()

  let service = (await api(page, '/api/services')).find((s) => s.name === name)
  expect(service, 'service saved').toBeTruthy()
  expect(service.domain).toBe(`${baseURL}/api`)

  // It shows on the public status page and gets checked
  await page.goto('/')
  await expect(page.getByText(name)).toBeVisible()
  await expect.poll(async () => (await api(page, `/api/services/${service.id}`)).online, { timeout: 20_000 }).toBe(true)

  // Edit
  await page.goto(`/dashboard/edit_service/${service.id}`)
  await expect(page.locator('#name')).toHaveValue(name)
  await page.locator('#name').fill(`${name} edited`)
  await page.getByRole('button', { name: /update service/i }).click()
  await expect(page).toHaveURL(/\/dashboard\/services$/)
  service = await api(page, `/api/services/${service.id}`)
  expect(service.name).toBe(`${name} edited`)

  // Delete, through the confirmation dialog
  const row = page.locator('tr', { hasText: `${name} edited` })
  await row.getByRole('button').last().click()
  await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
  await expect(page.getByText(`${name} edited`)).toHaveCount(0)
  expect((await api(page, '/api/services')).find((s) => s.id === service.id)).toBeUndefined()
})

test('create and delete a group', async ({ page }) => {
  const name = `E2E group ${Date.now()}`
  await page.goto('/dashboard/services')
  await page.locator('#title').fill(name)
  await page.getByRole('button', { name: /create group/i }).click()
  await expect(page.locator('tr', { hasText: name })).toBeVisible()
  const group = (await api(page, '/api/groups')).find((g) => g.name === name)
  expect(group, 'group saved').toBeTruthy()

  await page.locator('tr', { hasText: name }).locator('.btn-danger').click()
  await page.locator('.modal').getByRole('button', { name: /delete/i }).click()
  await expect(page.locator('tr', { hasText: name })).toHaveCount(0)
  expect((await api(page, '/api/groups')).find((g) => g.id === group.id)).toBeUndefined()
})
