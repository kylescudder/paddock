import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { libraryQuery } from '../lib/library'
import { Home } from '../views/Home'

export const Route = createFileRoute('/')({
  validateSearch: z.object({ season: z.number().int().optional() }),
  loaderDeps: ({ search }) => ({ season: search.season ?? 0 }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(libraryQuery(deps.season)),
  component: Home
})
