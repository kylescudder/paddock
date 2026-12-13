import { createFileRoute } from '@tanstack/react-router'
import { library } from '../../../server/api.ts'
import { methodNotAllowed } from '../../../server/methods.ts'

export const Route = createFileRoute('/api/library')({
  server: {
    handlers: {
      GET: ({ request }) => library(request),
      ANY: methodNotAllowed('GET')
    }
  }
})
