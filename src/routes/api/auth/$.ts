import { createFileRoute } from '@tanstack/react-router'
import { authHandler } from '../../../../server/auth.ts'
import { methodNotAllowed } from '../../../../server/methods.ts'

// Better Auth's endpoints, limited to an allowlist.
export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => authHandler(request),
      POST: ({ request }) => authHandler(request),
      ANY: methodNotAllowed('GET', 'POST')
    }
  }
})
