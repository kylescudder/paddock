import path from 'node:path'
import { chmod } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { operator, signIn, workspaceReady } from './sign-in.ts'

// Signs the operator in once through the real sign-in page and saves the
// session for the signed-in journeys. Nothing here is traced or captured.
export default async function setup() {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL,
      extraHTTPHeaders: { 'cf-connecting-ip': '192.0.2.1' }
    })
    const page = await context.newPage()
    await page.goto('/auth/sign-in?redirectTo=%2Fadmin')
    await signIn(page, operator())
    await page.waitForURL('**/admin')
    await workspaceReady(page)
    const state = path.resolve(
      process.env.E2E_ARTIFACT_DIR || '.local/e2e',
      'auth-state.json'
    )
    await context.storageState({ path: state })
    await chmod(state, 0o600)
  } finally {
    await browser.close()
  }
}
