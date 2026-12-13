import { test, expect } from '@playwright/test'
import { providers } from './fixture-control.ts'

// Failures come from the OpenRouter stand-in, so each one travels through
// Paddock's real usage handler and error response.
test.afterEach(() => providers('reset'))

test('settings show provider spending and recover after a failed refresh', async ({
  page
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/admin')
  const card = page.getByRole('region', { name: 'OpenRouter spending' })
  await expect(card.getByText('$12.3456', { exact: true })).toBeVisible()
  await expect(card.getByText('$3.50', { exact: true })).toBeVisible()
  await expect(card.getByText('$1.25', { exact: true })).toBeVisible()
  await expect(card.getByText('$0.0042', { exact: true })).toBeVisible()
  const response = await page.request.get('/api/admin/usage')
  expect(response.headers()['cache-control']).toBe('no-store')
  expect(await response.json()).toMatchObject({
    total: 12.3456,
    daily: 0.0042
  })
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.screenshot({
    path: '.local/e2e/screenshots/spending-desktop.png',
    fullPage: true
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    )
    .toBe(true)
  await card.scrollIntoViewIfNeeded()
  await page.screenshot({
    path: '.local/e2e/screenshots/spending-mobile.png'
  })

  await providers('openrouter/usage', { status: 503 })
  await card.getByRole('button', { name: 'Refresh spending' }).click()
  await expect(card.getByRole('alert')).toContainText(
    'Showing the last fetched amounts'
  )
  await expect(card.getByRole('alert')).toContainText('unavailable (503)')
  await expect(card.getByText('$12.3456', { exact: true })).toBeVisible()

  await providers('openrouter/usage', {
    status: 200,
    data: {
      usage: 13,
      usage_daily: 0,
      usage_weekly: 0,
      usage_monthly: 0,
      byok_usage: null
    }
  })
  await card.getByRole('button', { name: 'Refresh spending' }).click()
  await expect(card.getByText('$13.00', { exact: true })).toBeVisible()
  await expect(card.getByText('$0.00', { exact: true })).toHaveCount(3)
  await expect(card.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('loading, unavailable and retry states leave the settings usable', async ({
  page
}) => {
  await providers('openrouter/usage', { status: 503 })
  await providers('openrouter/usage/hold')
  await page.goto('/admin')
  const card = page.getByRole('region', { name: 'OpenRouter spending' })
  await expect(card.getByRole('status')).toContainText('Loading spending')
  await expect(
    card.getByRole('button', { name: 'Refresh spending' })
  ).toBeDisabled()
  await providers('openrouter/usage/release')
  await expect(card.getByRole('alert')).toContainText('unavailable (503)')
  await expect(card.getByText('$0.00')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Save settings', exact: true })
  ).toBeEnabled()
  await providers('openrouter/usage', { status: 200 })
  await card.getByRole('button', { name: 'Refresh spending' }).click()
  await expect(card.getByText('$12.3456', { exact: true })).toBeVisible()
  await expect(card.getByRole('alert')).toHaveCount(0)
})
