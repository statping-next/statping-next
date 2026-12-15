// End-to-end tests: real browser, real Statping binary, real SQLite database.
// The server is started fresh for each run by scripts/server.sh.
const { defineConfig, devices } = require('@playwright/test')

const port = process.env.E2E_PORT || '18585'
const baseURL = `http://127.0.0.1:${port}`

module.exports = defineConfig({
  testDir: './tests',
  // One shared server and database, so tests run one at a time
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.js/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: 'sh scripts/server.sh',
    url: `${baseURL}/api`,
    env: { E2E_PORT: port },
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
