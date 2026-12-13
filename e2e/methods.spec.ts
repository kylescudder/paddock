import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test, expect, request } from '@playwright/test'

// Values for the dynamic segments of server route file names.
const samples: Record<string, string> = {
  $eventId: '2026-singapore',
  $versionId: '1',
  $session: 'race',
  $season: '2026',
  $slug: 'singapore',
  $file: 'background.png',
  $: 'missing'
}
const methodOrder = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']

// Every server-only route file, with the methods its handlers object names.
// Reading the files means a new route is covered without editing this test.
function serverRoutes() {
  const root = path.resolve('src/routes')
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.gen.ts'))
    .map((file) => ({
      file,
      source: readFileSync(path.join(root, file), 'utf8')
    }))
    .filter(({ source }) => source.includes('handlers:'))
    .map(({ file, source }) => {
      const handled = [
        ...source.matchAll(/\b(GET|HEAD|POST|PUT|PATCH|DELETE)\s*:/g)
      ].map((match) => match[1])
      if (handled.includes('GET') && !handled.includes('HEAD'))
        handled.push('HEAD')
      return {
        file,
        url: `/${file
          .replace(/\.ts$/, '')
          .split(path.sep)
          .map((part) => samples[part] ?? part)
          .join('/')}`,
        allow: methodOrder.filter((method) => handled.includes(method))
      }
    })
}

test('server routes refuse methods they do not handle instead of returning the app page', async ({
  page
}) => {
  const signedOut = await request.newContext({
    baseURL: process.env.E2E_BASE_URL,
    storageState: { cookies: [], origins: [] }
  })
  const routes = serverRoutes()
  expect(routes.length).toBeGreaterThan(20)

  for (const route of routes) {
    const response = await signedOut.fetch(route.url, { method: 'PATCH' })
    // Only the start of the body, so a failure doesn't print a whole page.
    const body = (await response.text()).slice(0, 200)
    if (route.file === `api${path.sep}$.ts`) {
      // Unknown /api paths stay a JSON 404 whatever the method.
      expect.soft(response.status(), `PATCH ${route.url}`).toBe(404)
      expect.soft(body, `PATCH ${route.url}`).toContain('Endpoint not found.')
      continue
    }
    expect.soft(response.status(), `PATCH ${route.url}`).toBe(405)
    expect
      .soft(response.headers()['allow'], `Allow for ${route.url}`)
      .toBe(route.allow.join(', '))
    expect.soft(body, `PATCH ${route.url}`).toContain('Method not allowed.')
  }

  // The case that used to render the app page with 200: a PUT to the POST-only
  // settings route, sent by the signed-in owner with this site's Origin.
  const put = await page.request.put('/api/admin/settings', {
    headers: { Origin: process.env.E2E_BASE_URL! },
    data: { autoGenerate: true }
  })
  expect(put.status()).toBe(405)
  expect(put.headers()['allow']).toBe('POST')
  expect(await put.json()).toEqual({ error: 'Method not allowed.' })
  const sync = await page.request.get('/api/admin/sync')
  expect(sync.status()).toBe(405)
  expect(sync.headers()['allow']).toBe('POST')

  // Methods a route does handle still reach it.
  expect((await signedOut.get('/api/health')).status()).toBe(200)
  expect((await signedOut.head('/api/health')).status()).toBe(200)
  expect((await signedOut.get('/api/admin/me')).status()).toBe(401)
  expect(
    (
      await signedOut.post('/api/admin/settings', {
        headers: { Origin: process.env.E2E_BASE_URL! },
        data: {}
      })
    ).status()
  ).toBe(401)
  await signedOut.dispose()
})
