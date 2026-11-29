import { createFileRoute } from '@tanstack/react-router'
import { Admin } from '../views/Admin'

export const Route = createFileRoute('/admin')({
  component: Admin,
  validateSearch: (search: Record<string, unknown>): { studio?: string } =>
    typeof search.studio === 'string' && search.studio
      ? { studio: search.studio }
      : {}
})
