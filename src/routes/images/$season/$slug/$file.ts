import { createFileRoute } from '@tanstack/react-router'
import { image } from '../../../../../server/api.ts'
import { methodNotAllowed } from '../../../../../server/methods.ts'

export const Route = createFileRoute('/images/$season/$slug/$file')({
  server: {
    handlers: {
      GET: ({ request, params }) => image(request, params),
      ANY: methodNotAllowed('GET')
    }
  }
})
