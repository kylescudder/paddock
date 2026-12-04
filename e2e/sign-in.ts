import {
  expect,
  type Browser,
  type Page,
  type TestInfo
} from '@playwright/test'

export const operator = () => ({
  email: process.env.E2E_USERNAME!,
  password: process.env.E2E_PASSWORD!
})
export const outsider = () => ({
  email: process.env.E2E_OUTSIDER_USERNAME!,
  password: process.env.E2E_OUTSIDER_PASSWORD!
})

// Fills the real Better Auth password form. Callers wait for the outcome.
export async function signIn(
  page: Page,
  user: { email: string; password: string }
) {
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: /^sign in$/i }).click()
}

export const workspaceReady = (page: Page) =>
  expect(
    page.getByRole('heading', { name: 'Keep the collection moving.' })
  ).toBeVisible({ timeout: 15000 })

// A fresh, signed-out browser context. Each caller passes its own client
// address so Better Auth's per-address sign-in limits never couple tests.
export const signedOutContext = (
  browser: Browser,
  _info: TestInfo,
  clientIp: string
) =>
  browser.newContext({
    baseURL: process.env.E2E_BASE_URL,
    storageState: { cookies: [], origins: [] },
    extraHTTPHeaders: { 'cf-connecting-ip': clientIp }
  })

export const hasSessionCookie = async (page: Page) =>
  (await page.context().cookies()).some((cookie) =>
    cookie.name.includes('session_token')
  )
