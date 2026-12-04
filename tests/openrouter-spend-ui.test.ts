import { afterEach, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OpenRouterSpend } from '../src/components/OpenRouterSpend.tsx'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

// The browser suite always runs with the OpenRouter stand-in configured, so
// the unconfigured state is checked here without a second server.
test('without an OpenRouter key settings explain how to view spending and never request it', () => {
  let requests = 0
  globalThis.fetch = (async () => {
    requests++
    return Response.json({})
  }) as unknown as typeof fetch
  const html = renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(OpenRouterSpend, { configured: false })
    )
  )
  expect(html).toContain('Connect OpenRouter to view spending.')
  expect(html).toMatch(/<button[^>]*aria-label="Refresh spending"[^>]*disabled/)
  expect(html).not.toContain('Loading spending')
  expect(requests).toBe(0)
})
