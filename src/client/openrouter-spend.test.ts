// Runs in the src/client Bun process with a happy-dom window, so React Query
// actually runs in the browser lifecycle. A server render would never run the
// query, and could not tell a disabled query from an enabled one.
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test'
import { Window } from 'happy-dom'
import { act, createElement } from 'react'
import type { Root } from 'react-dom/client'

const browser = new Window({ url: 'https://paddock.spend.test/admin' })
const originalGlobals = new Map<string, PropertyDescriptor | undefined>()
const originalFetch = globalThis.fetch
const requests: string[] = []
let createRoot: typeof import('react-dom/client').createRoot
let queryTools: typeof import('@tanstack/react-query')
let OpenRouterSpend: typeof import('../components/OpenRouterSpend').OpenRouterSpend
let root: Root | undefined

beforeAll(async () => {
  const globals = {
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    HTMLButtonElement: browser.HTMLButtonElement,
    Node: browser.Node,
    Element: browser.Element,
    SVGElement: browser.SVGElement,
    Event: browser.Event,
    MutationObserver: browser.MutationObserver,
    getComputedStyle: browser.getComputedStyle.bind(browser),
    requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
    cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
    IS_REACT_ACT_ENVIRONMENT: true
  }
  for (const [key, value] of Object.entries(globals)) {
    originalGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
    requests.push(String(input))
    return Response.json({
      total: 12.5,
      daily: 0,
      weekly: 0,
      monthly: 0,
      byokTotal: null,
      fetchedAt: '2026-12-01T00:00:00Z'
    })
  }) as unknown as typeof fetch
  ;({ createRoot } = await import('react-dom/client'))
  queryTools = await import('@tanstack/react-query')
  ;({ OpenRouterSpend } = await import('../components/OpenRouterSpend'))
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = undefined
  requests.length = 0
  browser.document.body.innerHTML = ''
})

afterAll(() => {
  globalThis.fetch = originalFetch
  for (const [key, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
})

async function renderSpend(configured: boolean) {
  const element = browser.document.createElement('div')
  browser.document.body.appendChild(element)
  const container = element as unknown as HTMLElement
  root = createRoot(container)
  const { QueryClient, QueryClientProvider } = queryTools
  await act(async () => {
    root!.render(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(OpenRouterSpend, { configured })
      )
    )
  })
  // Let any started query settle before inspecting requests.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  return container
}

const refreshButton = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>(
    'button[aria-label="Refresh spending"]'
  )!

test('without an OpenRouter key settings explain how to view spending and never request it', async () => {
  const container = await renderSpend(false)
  expect(container.textContent).toContain(
    'Connect OpenRouter to view spending.'
  )
  expect(refreshButton(container).disabled).toBe(true)
  expect(requests).toEqual([])
})

// The control for the test above: the same render, configured, does request
// spending, so an empty request list there is meaningful.
test('with a key the same settings card requests and shows spending', async () => {
  const container = await renderSpend(true)
  expect(requests).toEqual(['/api/admin/usage'])
  expect(container.textContent).toContain('$12.50')
  expect(container.textContent).not.toContain('Connect OpenRouter')
  expect(refreshButton(container).disabled).toBe(false)
})
