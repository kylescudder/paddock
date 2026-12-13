// Loopback stand-ins for the external services Paddock calls: OpenRouter and
// Emby. They are the only things the browser suite replaces. The production
// server reaches them over HTTP through OPENROUTER_API_URL and EMBY_URL, so
// Paddock's own clients, handlers and database run unchanged.
//
// Tests change the providers' behaviour through /__fixture/* on the same
// server (see e2e/fixture-control.ts).
import sharp from 'sharp'

type Usage = {
  status: number
  data: {
    usage: number
    usage_daily: number
    usage_weekly: number
    usage_monthly: number
    byok_usage: number | null
  }
}
const initialUsage = (): Usage => ({
  status: 200,
  data: {
    usage: 12.3456,
    usage_daily: 0.0042,
    usage_weekly: 1.25,
    usage_monthly: 3.5,
    byok_usage: 0
  }
})

// The fake image model paints flat colours: the first request teal, then pink.
const paints = [
  { r: 20, g: 120, b: 120 },
  { r: 230, g: 80, b: 170 }
]
const painted = (background: { r: number; g: number; b: number }) =>
  sharp({ create: { width: 1920, height: 1080, channels: 3, background } })
    .png()
    .toBuffer()

const imageModel = {
  id: 'fixture/image',
  name: 'Fixture image model',
  architecture: {
    input_modalities: ['text', 'image'],
    output_modalities: ['image']
  },
  supported_parameters: {}
}

const episodes = [
  {
    Id: 'sprint-quali',
    Name: 'Episode 1',
    Path: '/srv/review/Formula 1/Season 2026/17 Singapore/Sprint Qualifying/video.mkv'
  },
  {
    Id: 'race',
    Name: 'Singapore Race',
    Path: '/tv/Formula 1/Season 2025/Singapore/Race.mkv'
  },
  {
    Id: 'unknown',
    Name: 'Unidentified session',
    Path: '/tv/Formula 1/Season 2026/unknown.mkv'
  }
]

export async function startProviders(keys: {
  openrouter: string
  emby: string
}) {
  let usage = initialUsage()
  // While set, spending requests wait until the test releases them.
  let usageGate: { promise: Promise<void>; release: () => void } | null = null
  const embyUploads: string[] = []
  const unexpected: string[] = []

  async function openrouter(request: Request, path: string) {
    if (request.headers.get('authorization') !== `Bearer ${keys.openrouter}`)
      return Response.json({ error: 'Invalid key' }, { status: 401 })
    if (path === '/key') {
      await usageGate?.promise
      return usage.status === 200
        ? Response.json({ data: usage.data })
        : Response.json({ error: 'unavailable' }, { status: usage.status })
    }
    if (path.endsWith('/endpoints'))
      return Response.json({
        endpoints: [{ provider_tag: 'fixture', supported_parameters: {} }]
      })
    if (request.method === 'POST' && path === '/images')
      return Response.json({
        data: [
          {
            b64_json: (
              await painted(paints.shift() ?? { r: 90, g: 90, b: 90 })
            ).toString('base64'),
            media_type: 'image/png'
          }
        ]
      })
    if (path === '/images/models' || path === '/models')
      return Response.json({ data: [imageModel] })
    unexpected.push(`OpenRouter ${request.method} ${path}`)
    return Response.json({ error: 'Not found' }, { status: 404 })
  }

  async function emby(request: Request, url: URL, path: string) {
    if (request.headers.get('x-emby-token') !== keys.emby)
      return new Response(null, { status: 401 })
    const upload = /^\/Items\/([^/]+)\/Images\/Primary$/.exec(path)
    if (request.method === 'POST' && upload) {
      embyUploads.push(decodeURIComponent(upload[1]))
      return new Response(null, { status: 204 })
    }
    if (path.startsWith('/Library/VirtualFolders'))
      return Response.json({
        Items: [
          { ItemId: 'tv', Name: 'TV shows', CollectionType: 'tvshows' },
          { ItemId: 'sports', Name: 'Sports', CollectionType: 'tvshows' }
        ]
      })
    if (path === '/Items') {
      const parent = url.searchParams.get('ParentId')
      if (url.searchParams.get('IncludeItemTypes') === 'Series')
        return Response.json({
          Items:
            parent === 'tv'
              ? [
                  { Id: 'f1', Name: 'Formula 1', Path: '/tv/Formula 1' },
                  { Id: 'other', Name: 'Other show' },
                  { Id: 'empty', Name: 'Empty show' },
                  { Id: 'unavailable', Name: 'Unavailable show' }
                ]
              : [{ Id: 'f2', Name: 'Formula 2' }]
        })
      if (parent === 'unavailable') return new Response(null, { status: 503 })
      if (parent === 'empty') return Response.json({ Items: [] })
      return Response.json({
        Items:
          parent === 'f1'
            ? episodes
            : [
                {
                  Id: 'other-episode',
                  Name: 'Unrelated episode',
                  Path: '/tv/Other show/Season 1/episode.mkv'
                }
              ]
      })
    }
    unexpected.push(`Emby ${request.method} ${path}`)
    return new Response(null, { status: 404 })
  }

  async function control(request: Request, path: string) {
    if (path === '/__fixture/openrouter/usage' && request.method === 'POST') {
      const next = (await request.json()) as Partial<Usage>
      usage = {
        status: next.status ?? 200,
        data: { ...usage.data, ...next.data }
      }
      return Response.json({ ok: true })
    }
    if (path === '/__fixture/openrouter/usage/hold') {
      let release!: () => void
      const promise = new Promise<void>((resolve) => (release = resolve))
      usageGate = { promise, release }
      return Response.json({ ok: true })
    }
    if (path === '/__fixture/openrouter/usage/release') {
      usageGate?.release()
      usageGate = null
      return Response.json({ ok: true })
    }
    if (path === '/__fixture/reset') {
      usageGate?.release()
      usageGate = null
      usage = initialUsage()
      return Response.json({ ok: true })
    }
    if (path === '/__fixture/emby/uploads')
      return Response.json({ uploads: embyUploads })
    return new Response(null, { status: 404 })
  }

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      const path = url.pathname
      if (path.startsWith('/__fixture/')) return control(request, path)
      if (path.startsWith('/openrouter/api/v1'))
        return openrouter(request, path.slice('/openrouter/api/v1'.length))
      if (path.startsWith('/emby'))
        return emby(request, url, path.slice('/emby'.length))
      unexpected.push(`${request.method} ${path}`)
      return new Response(null, { status: 404 })
    }
  })
  const origin = `http://127.0.0.1:${server.port}`
  return {
    origin,
    openrouterUrl: `${origin}/openrouter/api/v1`,
    embyUrl: `${origin}/emby`,
    // Requests the fixture does not implement; the run fails if any arrive.
    unexpected,
    stop: () => server.stop(true)
  }
}
