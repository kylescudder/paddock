import path from 'node:path'
import { defineConfig } from '@playwright/test'

// Started by e2e/run.ts, which provides the disposable database, fixture
// users, provider stand-ins and the production build.
const root = path.resolve(import.meta.dirname, '..')
const artifacts = path.resolve(
  root,
  process.env.E2E_ARTIFACT_DIR || '.local/e2e'
)
const baseURL = process.env.E2E_BASE_URL
if (!baseURL) throw new Error('Run the browser suite with: bun run test:e2e')

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // A committed test.only would silently drop the rest of the suite.
  forbidOnly: !!process.env.CI,
  globalSetup: './global-setup.ts',
  outputDir: path.join(artifacts, 'test-results'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(artifacts, 'results.json') }],
    ['html', { outputFolder: path.join(artifacts, 'report'), open: 'never' }]
  ],
  use: {
    baseURL,
    // The operator's session, created through the real sign-in page.
    storageState: path.join(artifacts, 'auth-state.json'),
    trace: 'retain-on-failure'
  },
  webServer: {
    cwd: root,
    // The production entry point serving the production build.
    command: 'bun run start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 60000
  }
})
