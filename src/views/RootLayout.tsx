import { QueryClientProvider } from '@tanstack/react-query'
import {
  getRouteApi,
  rootRouteId,
  HeadContent,
  Outlet,
  Scripts
} from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'

const routeApi = getRouteApi(rootRouteId)

export function RootComponent() {
  const { queryClient } = routeApi.useRouteContext()
  return (
    <html lang='en'>
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <Outlet />
        </QueryClientProvider>
        <Toaster />
        <Scripts />
      </body>
    </html>
  )
}
