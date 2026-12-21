import { describe, expect, it, jest } from '@jest/globals'

import { clearTokens } from '@/lib/storage/secureTokens'

const mockCalls: string[] = []

jest.mock('expo-secure-store', () => ({
  deleteItemAsync: async (key: string) => {
    mockCalls.push(`SecureStore.delete ${key}`)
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
      'clearVoiceCommands',
    ])
  })
})
