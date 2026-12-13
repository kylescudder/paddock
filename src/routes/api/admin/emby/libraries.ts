import { createFileRoute } from '@tanstack/react-router'
import { owner } from '../../../../../server/api.ts'
import { methodNotAllowed } from '../../../../../server/methods.ts'

export const Route = createFileRoute('/api/admin/emby/libraries')({
  server: {
    handlers: { GET: owner.embyLibraries, ANY: methodNotAllowed('GET') }
  }
})
