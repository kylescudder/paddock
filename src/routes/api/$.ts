import { createFileRoute } from '@tanstack/react-router'

const notFound = () =>
  Response.json({ error: 'Endpoint not found.' }, { status: 404 })

// ANY covers every method, so an unknown /api path is never the app page.
export const Route = createFileRoute('/api/$')({
  server: { handlers: { ANY: notFound } }
})
