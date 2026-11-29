import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { App, Gallery } from '../components/App'

const routeApi = getRouteApi('/')

export function Home() {
  const { season } = routeApi.useSearch()
  const navigate = useNavigate({ from: '/' })
  return (
    <App admin={false}>
      {(notify) => (
        <Gallery
          notify={notify}
          year={season ?? 0}
          onYear={(value) =>
            navigate({ search: { season: value }, replace: true })
          }
        />
      )}
    </App>
  )
}
