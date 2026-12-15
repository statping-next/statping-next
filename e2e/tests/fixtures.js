// Shared test fixture: every test fails if the page throws a JavaScript
// error, logs a console error, or gets an error response from the API,
// unless the test says it expects it (allowErrors).
const base = require('@playwright/test')

exports.test = base.test.extend({
  // Patterns (strings or RegExps) for errors a test expects to see
  allowErrors: [[], { option: true }],

  page: async ({ page, allowErrors }, use, testInfo) => {
    const problems = []
    const allowed = (text) => allowErrors.some((p) => (p instanceof RegExp ? p.test(text) : text.includes(p)))
    const report = (text) => { if (!allowed(text)) problems.push(text) }

    page.on('pageerror', (err) => report(`page error: ${err.message}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') report(`console error: ${msg.text()}`)
    })
    page.on('response', (res) => {
      const url = new URL(res.url())
      if (url.origin === new URL(testInfo.project.use.baseURL).origin && res.status() >= 400) {
        report(`HTTP ${res.status()} ${res.request().method()} ${url.pathname}`)
      }
    })

    await use(page)

    base.expect(problems, 'errors seen in the browser').toEqual([])
  },
})

exports.expect = base.expect

// Admin login saved by auth.setup.js
exports.adminState = '.auth/admin.json'
