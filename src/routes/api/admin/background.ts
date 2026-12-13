import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../server/api.ts'
import { methodNotAllowed } from '../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/background')({
  server: {
    handlers: { POST: owner.background, ANY: methodNotAllowed('POST') }
  }
})
