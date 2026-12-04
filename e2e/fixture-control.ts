// Changes how the loopback provider stand-ins (e2e/providers.ts) answer.
// Only external services are controlled this way, never Paddock's own API.
export async function providers(action: string, body: unknown = {}) {
  const response = await fetch(
    `${process.env.E2E_PROVIDER_URL}/__fixture/${action}`,
    { method: 'POST', body: JSON.stringify(body) }
  )
  if (!response.ok) throw new Error(`Provider fixture ${action} failed`)
  return response.json()
}
