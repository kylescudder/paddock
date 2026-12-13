import { test, expect, type Page } from '@playwright/test'
import {
  hasSessionCookie,
  operator,
  outsider,
  signIn,
  signedOutContext,
  workspaceReady
} from './sign-in.ts'

// These journeys type fixture passwords; keep them out of failure traces.
test.use({ trace: 'off' })

// Owner-only API calls a signed-out visitor might attempt. Mutations carry
// this site's Origin so that only the missing session can refuse them.
async function expectWorkspaceApiSignedOut(page: Page, baseURL: string) {
  for (const path of ['/api/admin/me', '/api/admin/status', '/api/admin/usage'])
    expect((await page.request.get(path)).status(), path).toBe(401)
  const mutations: [string, string, unknown][] = [
    ['POST', '/api/admin/sync', {}],
    ['POST', '/api/admin/generate', { eventId: '2026-singapore' }],
    ['POST', '/api/admin/studio/2026-singapore/approve', {}],
    ['POST', '/api/admin/settings', {}]
  ]
  for (const [method, path, data] of mutations)
    expect(
      (
        await page.request.fetch(path, {
          method,
          data,
          headers: { Origin: baseURL }
        })
      ).status(),
      `${method} ${path}`
    ).toBe(401)
  const session = await page.request.get('/api/auth/get-session')
  expect(await session.json()).toBeNull()
}

const signInPage = (url: URL) =>
  url.pathname === '/auth/sign-in' &&
  url.searchParams.get('redirectTo') === '/admin'

test('an address that is no longer allowed cannot sign in, even with the right password', async ({
  browser,
  baseURL
}, info) => {
  const context = await signedOutContext(browser, info, '192.0.2.10')
  try {
    const page = await context.newPage()
    await page.goto('/auth/sign-in?redirectTo=%2Fadmin')
    const attempt = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/sign-in/email')
    )
    await signIn(page, outsider())
    expect((await attempt).status()).toBe(403)
    await expect(
      page.getByText('This account does not have access.')
    ).toBeVisible()
    await expect(page).toHaveURL(signInPage)
    await expect(
      page.getByRole('heading', { name: 'Keep the collection moving.' })
    ).toHaveCount(0)
    expect(await hasSessionCookie(page)).toBe(false)
    await page.screenshot({
      path: '.local/e2e/screenshots/former-member-refused.png',
      fullPage: true
    })
    await expectWorkspaceApiSignedOut(page, baseURL!)
    // The workspace itself still sends them back to sign in.
    await page.goto('/admin')
    await expect(page).toHaveURL(signInPage)
    expect(await hasSessionCookie(page)).toBe(false)
  } finally {
    await context.close()
  }
})

test('a wrong password is refused without starting a session', async ({
  browser
}, info) => {
  const context = await signedOutContext(browser, info, '192.0.2.11')
  try {
    const page = await context.newPage()
    await page.goto('/auth/sign-in?redirectTo=%2Fadmin')
    const attempt = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/sign-in/email')
    )
    await signIn(page, {
      email: operator().email,
      password: 'not-the-fixture-password'
    })
    expect((await attempt).status()).toBe(401)
    await expect(page.getByText(/invalid email or password/i)).toBeVisible()
    await expect(page).toHaveURL(signInPage)
    expect(await hasSessionCookie(page)).toBe(false)
    expect((await page.request.get('/api/admin/me')).status()).toBe(401)
  } finally {
    await context.close()
  }
})

test('the workspace sends signed-out owners to sign in, returns them afterwards and keeps them signed in', async ({
  browser,
  baseURL
}, info) => {
  const context = await signedOutContext(browser, info, '192.0.2.12')
  try {
    const page = await context.newPage()
    await page.goto('/admin')
    await expect(page).toHaveURL(signInPage, { timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: 'Welcome back.' })
    ).toBeVisible()
    await expectWorkspaceApiSignedOut(page, baseURL!)

    await signIn(page, operator())
    await page.waitForURL('**/admin')
    await workspaceReady(page)
    expect(await hasSessionCookie(page)).toBe(true)
    expect((await page.request.get('/api/admin/me')).status()).toBe(200)
    await page.reload()
    await workspaceReady(page)
    expect((await page.request.get('/api/admin/me')).status()).toBe(200)
  } finally {
    await context.close()
  }
})

test('signing out ends the session on the server, not just in the browser', async ({
  browser,
  playwright,
  baseURL
}, info) => {
  const context = await signedOutContext(browser, info, '192.0.2.13')
  try {
    const page = await context.newPage()
    await page.goto('/auth/sign-in?redirectTo=%2Fadmin')
    await signIn(page, operator())
    await page.waitForURL('**/admin')
    await workspaceReady(page)
    const cookies = await context.cookies()
    expect(
      cookies.some((cookie) => cookie.name.includes('session_token'))
    ).toBe(true)

    await page.getByRole('button', { name: 'Account', exact: true }).click()
    const signedOut = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/sign-out')
    )
    await page.getByRole('menuitem', { name: /sign out/i }).click()
    expect((await signedOut).status()).toBe(200)
    await expect.poll(() => hasSessionCookie(page)).toBe(false)
    await page.goto('/admin')
    await expect(page).toHaveURL(signInPage)

    // Replaying the old cookie is refused: the server deleted the session.
    const replay = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: {
        Cookie: cookies.map(({ name, value }) => `${name}=${value}`).join('; ')
      }
    })
    try {
      expect((await replay.get('/api/admin/me')).status()).toBe(401)
    } finally {
      await replay.dispose()
    }
  } finally {
    await context.close()
  }
})
