import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import type * as NativeModule from '@/lib/voice-commands/native'

const mockState = {
  available: true,
  /** False simulates Android, where the inline Swift module does not exist. */
  nativePresent: true,
  expiresAt: null as unknown,
  clearThrows: false,
  setContextThrows: false,
  calls: [] as string[],
}

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    removeItem: async (key: string) => {
      mockState.calls.push(`AsyncStorage.remove ${key}`)
    },
  },
}))

jest.mock('@/lib/config', () => ({
  getApiBaseUrl: () => 'https://api.example',
}))

jest.mock('expo-app-intents', () => ({
  isAvailable: () => mockState.available,
}))

jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: () =>
    mockState.nativePresent ? mockNativeModule : null,
}))

const mockNativeModule = {
  setIntentToken: () => mockState.calls.push('setIntentToken'),
  getIntentTokenExpiresAt: () => mockState.expiresAt,
  setContext: (guildId: string | null, apiBaseUrl: string) => {
    mockState.calls.push(`setContext ${guildId} ${apiBaseUrl}`)
    if (mockState.setContextThrows) throw new Error('setContext failed')
  },
  clear: () => {
    mockState.calls.push('clear')
    if (mockState.clearThrows) throw new Error('clear failed')
  },
}

let native: typeof NativeModule

beforeEach(() => {
  Object.assign(mockState, {
    available: true,
    nativePresent: true,
    expiresAt: null,
    clearThrows: false,
    setContextThrows: false,
    calls: [],
  })
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.resetModules()
  native = require('@/lib/voice-commands/native') as typeof NativeModule
})

describe('clearVoiceCommands', () => {
  it('increments the session counter, then clears native state and the 403 block', async () => {
    expect(native.getSessionCounter()).toBe(0)
    const done = native.clearVoiceCommands()
    // Incremented before any await, so an in-flight mint sees the change
    // before the block is removed.
    expect(native.getSessionCounter()).toBe(1)
    await done
    await native.clearVoiceCommands()
    expect(native.getSessionCounter()).toBe(2)
    expect(mockState.calls).toEqual([
      'clear',
      'AsyncStorage.remove voice:intent-token-blocked-until',
      'clear',
      'AsyncStorage.remove voice:intent-token-blocked-until',
    ])
  })

  it('still increments the counter and removes the block when the native clear throws', async () => {
    mockState.clearThrows = true
    await expect(native.clearVoiceCommands()).resolves.toBeUndefined()
    expect(native.getSessionCounter()).toBe(1)
    expect(mockState.calls).toContain(
      'AsyncStorage.remove voice:intent-token-blocked-until',
    )
  })
})

describe('getNativeIntentTokenExpiresAt', () => {
  it('returns the stored expiry', () => {
    mockState.expiresAt = 1_700_000_000_000
    expect(native.getNativeIntentTokenExpiresAt()).toBe(1_700_000_000_000)
  })

  it.each([
    ['null', null],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a string', '1700000000000'],
  ])('returns null for %s', (_label, value) => {
    mockState.expiresAt = value
    expect(native.getNativeIntentTokenExpiresAt()).toBeNull()
  })

  it('returns null when Siri is unavailable', () => {
    mockState.available = false
    mockState.expiresAt = 1_700_000_000_000
    expect(native.getNativeIntentTokenExpiresAt()).toBeNull()
  })
})

describe('syncVoiceCommandContext', () => {
  it('passes the server and API URL to native code', () => {
    native.syncVoiceCommandContext('guild-1')
    native.syncVoiceCommandContext(null)
    expect(mockState.calls).toEqual([
      'setContext guild-1 https://api.example',
      'setContext null https://api.example',
    ])
  })

  it('does nothing when Siri is unavailable', () => {
    mockState.available = false
    native.syncVoiceCommandContext('guild-1')
    expect(mockState.calls).toEqual([])
  })

  it('does not throw when the native call fails', () => {
    mockState.setContextThrows = true
    expect(() => native.syncVoiceCommandContext('guild-1')).not.toThrow()
  })
})

describe('on Android (no native module)', () => {
  beforeEach(() => {
    mockState.available = false
    mockState.nativePresent = false
    jest.resetModules()
    native = require('@/lib/voice-commands/native') as typeof NativeModule
  })

  it('reports Siri as unavailable', () => {
    expect(native.isVoiceCommandsAvailable()).toBe(false)
  })

  it('makes every call a no-op without throwing', async () => {
    expect(() => native.syncVoiceCommandContext('guild-1')).not.toThrow()
    expect(native.getNativeIntentTokenExpiresAt()).toBeNull()
    expect(() => native.setNativeIntentToken('gbi_x', 1)).not.toThrow()
    await expect(native.clearVoiceCommands()).resolves.toBeUndefined()
    expect(mockState.calls).toEqual([
      'AsyncStorage.remove voice:intent-token-blocked-until',
    ])
  })
})
