import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../../server/api'
import { methodNotAllowed } from '../../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/emby/shows')({
  server: { handlers: { GET: owner.embyShows, ANY: methodNotAllowed('GET') } }
})
