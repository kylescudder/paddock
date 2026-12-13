import { createFileRoute } from '@tanstack/react-router'
import { health } from '../../../server/api.ts'
import { methodNotAllowed } from '../../../server/methods.ts'

export const Route = createFileRoute('/api/health')({
  server: { handlers: { GET: () => health(), ANY: methodNotAllowed('GET') } }
})
