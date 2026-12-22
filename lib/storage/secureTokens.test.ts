import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import { clearTokens, startSession } from '@/lib/storage/secureTokens'

const mockCalls: string[] = []

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  setItemAsync: async (key: string) => {
    mockCalls.push(`SecureStore.set ${key}`)
  },
  deleteItemAsync: async (key: string) => {
    mockCalls.push(`SecureStore.delete ${key}`)
  },
}))

beforeEach(() => {
  mockCalls.length = 0
})

jest.mock('@/lib/sentryUser', () => ({
  setSentryUser: (token: string | null) => {
    mockCalls.push(`setSentryUser ${token}`)
  },
}))

jest.mock('@/lib/voice-commands/native', () => ({
  clearVoiceCommands: async () => {
    mockCalls.push('clearVoiceCommands')
  },
}))

describe('clearTokens', () => {
  it('deletes the session tokens and clears the Siri state', async () => {
    await clearTokens()
    expect(mockCalls).toEqual([
      'SecureStore.delete gb_access_token',
      'SecureStore.delete gb_refresh_token',
      'SecureStore.delete gb_access_expires_at_ms',
      'setSentryUser null',
      'clearVoiceCommands',
    ])
  })
})

describe('startSession', () => {
  it('stores the session tokens, then clears the Siri state', async () => {
    await startSession('access', 'refresh', 900)
    expect(mockCalls).toEqual([
      'SecureStore.set gb_access_token',
      'SecureStore.set gb_refresh_token',
      'SecureStore.set gb_access_expires_at_ms',
      'setSentryUser access',
      'clearVoiceCommands',
    ])
  })
})
