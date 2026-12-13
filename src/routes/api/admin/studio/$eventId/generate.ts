import { createFileRoute } from '@tanstack/react-router'
import { studio } from '../../../../../../server/studio.ts'
import { methodNotAllowed } from '../../../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/studio/$eventId/generate')({
  server: { handlers: { POST: studio.generate, ANY: methodNotAllowed('POST') } }
})
