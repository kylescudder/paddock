import { test, expect } from '@playwright/test'

test('an unknown URL answers 404 with a way back to the collection', async ({
  page
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // The e2e server answers every session request with a signed-in owner. The
  // gallery is public, so signed-out visitors see the same page.
  await page.setViewportSize({ width: 1440, height: 1000 })
  const response = await page.goto('/no-such-lap')
  expect(response?.status()).toBe(404)
  await expect(
    page.getByRole('heading', { name: 'This lap doesn’t exist.', level: 1 })
  ).toBeVisible()
  await page.screenshot({
    path: '.local/not-found/desktop.png',
    fullPage: true
  })
  await page.getByRole('link', { name: 'Return to the collection' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole('heading', {
      name: 'Race weekends, beautifully covered.',
      level: 1
    })
  ).toBeVisible()
  expect(errors).toEqual([])
})
