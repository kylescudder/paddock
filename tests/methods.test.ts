import { describe, expect, test } from 'bun:test'
import { methodNotAllowed } from '../server/methods.ts'

describe('methodNotAllowed', () => {
  test('answers 405 with the methods the route handles', async () => {
    const response = methodNotAllowed('DELETE', 'PUT')()
    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('PUT, DELETE')
    expect(await response.json()).toEqual({ error: 'Method not allowed.' })
  })

  test('lists HEAD for GET routes, because GET handlers also answer HEAD', () => {
    expect(methodNotAllowed('GET', 'POST')().headers.get('Allow')).toBe(
      'GET, HEAD, POST'
    )
  })
})
