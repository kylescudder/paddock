import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../server/api.ts'
import { methodNotAllowed } from '../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/generate')({
  server: { handlers: { POST: owner.generate, ANY: methodNotAllowed('POST') } }
})
