import { createFileRoute } from '@tanstack/react-router'
import { studio } from '../../../../../server/studio.ts'
import { methodNotAllowed } from '../../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/studio/$eventId')({
  server: { handlers: { GET: studio.state, ANY: methodNotAllowed('GET') } }
})
