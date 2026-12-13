import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../server/api.ts'
import { methodNotAllowed } from '../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/sync')({
  server: { handlers: { POST: owner.sync, ANY: methodNotAllowed('POST') } }
})
