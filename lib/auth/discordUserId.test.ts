import { describe, expect, it } from '@jest/globals'

import { getDiscordUserId } from '@/lib/auth/discordUserId'

function tokenWith(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `header.${payload}.signature`
}

describe('getDiscordUserId', () => {
  it('reads the subject of an unpadded base64url token', () => {
    for (const sub of ['1', '12', '123', '815120759680532510']) {
      expect(getDiscordUserId(tokenWith({ sub, iat: 1 }))).toBe(sub)
    }
  })

  it('returns null for malformed tokens and missing subjects', () => {
    expect(getDiscordUserId('not-a-jwt')).toBeNull()
    expect(getDiscordUserId('a.%%%.c')).toBeNull()
    expect(getDiscordUserId(tokenWith({ iat: 1 }))).toBeNull()
  })
})
