type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
const order = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']

// The ANY handler for a server route. Without one, TanStack Start renders the
// app page with 200 for a method the route does not handle. List the route's
// own methods; GET routes also answer HEAD.
export function methodNotAllowed(...methods: Method[]) {
  const allowed: string[] = methods.includes('GET')
    ? [...methods, 'HEAD']
    : methods
  const allow = order.filter((method) => allowed.includes(method)).join(', ')
  return () =>
    Response.json(
      { error: 'Method not allowed.' },
      { status: 405, headers: { Allow: allow } }
    )
}
