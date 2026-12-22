import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import { setSentryUser } from '@/lib/sentryUser'

const mockSetUser = jest.fn<(user: { id: string } | null) => void>()

jest.mock('@sentry/react-native', () => ({
  setUser: (user: { id: string } | null) => mockSetUser(user),
}))

function tokenWith(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `header.${payload}.signature`
}

beforeEach(() => {
  mockSetUser.mockClear()
})

describe('setSentryUser', () => {
  it('sends only the user ID', () => {
    setSentryUser(tokenWith({ sub: '42', email: 'a@example.com' }))
    expect(mockSetUser).toHaveBeenCalledWith({ id: '42' })
  })

  it('clears the user without a token', () => {
    setSentryUser(null)
    expect(mockSetUser).toHaveBeenCalledWith(null)
  })
})
