import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../../server/api.ts'
import { methodNotAllowed } from '../../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/emby/candidates')({
  server: {
    handlers: { GET: owner.embyCandidates, ANY: methodNotAllowed('GET') }
  }
})
