import { test, expect, type Request } from '@playwright/test'

// Covers the signed-out email-code sign-in form, which is built on the
// TanStack form library: field validation on submit and the send-code request
// to the real Better Auth endpoint. Outside production Paddock has no mail
// provider, so the code is accepted but never delivered.
test.use({
  storageState: { cookies: [], origins: [] },
  extraHTTPHeaders: { 'cf-connecting-ip': '192.0.2.40' }
})

const isSendCode = (request: Request) =>
  request.url().endsWith('/api/auth/email-otp/send-verification-otp')

test('sign-in rejects a malformed email address without requesting a code', async ({
  page
}) => {
  let sendRequests = 0
  page.on('request', (request) => {
    if (isSendCode(request)) sendRequests += 1
  })
  await page.goto('/auth/email-otp')
  await page.waitForLoadState('networkidle')
  await page.locator('#email').fill('owner@')
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await expect(
    page.getByText('Please enter a valid email address')
  ).toBeVisible()
  expect(sendRequests).toBe(0)
})

test('a valid email requests a sign-in code and shows the code step', async ({
  page
}) => {
  await page.goto('/auth/email-otp')
  await page.waitForLoadState('networkidle')
  await page
    .locator('#email')
    .fill(process.env.E2E_USERNAME!.replace(/^./, (c) => c.toUpperCase()))
  const sent = page.waitForResponse((response) =>
    isSendCode(response.request())
  )
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  const response = await sent
  expect(response.status()).toBe(200)
  expect(response.request().postDataJSON()).toEqual({
    email: process.env.E2E_USERNAME,
    type: 'sign-in'
  })
  await expect(
    page.getByRole('button', { name: 'Verify code', exact: true })
  ).toBeVisible()
})
