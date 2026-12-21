import { describe, expect, it, jest } from '@jest/globals'

import { clearTokens } from '@/lib/storage/secureTokens'

const mockCalls: string[] = []

jest.mock('expo-secure-store', () => ({
  deleteItemAsync: async (key: string) => {
    mockCalls.push(`SecureStore.delete ${key}`)
  },
}))

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    removeItem: async (key: string) => {
      mockCalls.push(`AsyncStorage.remove ${key}`)
    },
  },
}))

jest.mock('@/lib/voice-commands/native', () => ({
  VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY: 'voice:intent-token-blocked-until',
  clearNativeVoiceCommands: () => {
    mockCalls.push('clearNativeVoiceCommands')
  },
}))

describe('clearTokens', () => {
  it('clears the Siri state before removing the 403 block', async () => {
    await clearTokens()
    expect(mockCalls).toEqual([
      'SecureStore.delete gb_access_token',
      'SecureStore.delete gb_refresh_token',
      'SecureStore.delete gb_access_expires_at_ms',
      // Clearing first bumps the session counter, so an in-flight mint
      // cannot set the block again after it is removed.
      'clearNativeVoiceCommands',
      'AsyncStorage.remove voice:intent-token-blocked-until',
    ])
  })
})
