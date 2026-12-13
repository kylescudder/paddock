import { createFileRoute } from '@tanstack/react-router'
import { profileHandler } from '../../../../server/auth.ts'
import { methodNotAllowed } from '../../../../server/methods.ts'

// The signed-in owner's own profile photo.
export const Route = createFileRoute('/api/profile/avatar')({
  server: {
    handlers: {
      GET: ({ request }) => profileHandler(request),
      PUT: ({ request }) => profileHandler(request),
      DELETE: ({ request }) => profileHandler(request),
      ANY: methodNotAllowed('GET', 'PUT', 'DELETE')
    }
  }
})
