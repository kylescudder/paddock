import { getRouteApi } from '@tanstack/react-router'
import { AdminGate, App } from '../components/App'

const routeApi = getRouteApi('/admin')

export function Admin() {
  const { app } = routeApi.useRouteContext()
  const { studio } = routeApi.useSearch()
  const navigate = routeApi.useNavigate()
  return (
    <App admin>
      {(notify) => (
        <AdminGate
          authConfigured={app.authConfigured}
          notify={notify}
          studio={studio}
          openStudio={(eventId) =>
            void navigate({ search: eventId ? { studio: eventId } : {} })
          }
        />
      )}
    </App>
  )
}
