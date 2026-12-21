import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import type * as NativeModule from '@/lib/voice-commands/native'

const mockState = {
  available: true,
  expiresAt: null as unknown,
  clearThrows: false,
  calls: [] as string[],
}

jest.mock('expo-app-intents', () => ({
  isAvailable: () => mockState.available,
}))

jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: () => ({
    setIntentToken: () => mockState.calls.push('setIntentToken'),
    getIntentTokenExpiresAt: () => mockState.expiresAt,
    setContext: (guildId: string | null, apiBaseUrl: string) =>
      mockState.calls.push(`setContext ${guildId} ${apiBaseUrl}`),
    clear: () => {
      mockState.calls.push('clear')
      if (mockState.clearThrows) throw new Error('clear failed')
    },
  }),
}))

let native: typeof NativeModule

beforeEach(() => {
  Object.assign(mockState, {
    available: true,
    expiresAt: null,
    clearThrows: false,
    calls: [],
  })
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.resetModules()
  native = require('@/lib/voice-commands/native') as typeof NativeModule
})

describe('clearNativeVoiceCommands', () => {
  it('increments the session counter and clears native state', () => {
    expect(native.getSessionCounter()).toBe(0)
    native.clearNativeVoiceCommands()
    native.clearNativeVoiceCommands()
    expect(native.getSessionCounter()).toBe(2)
    expect(mockState.calls).toEqual(['clear', 'clear'])
  })

  it('still increments the counter when the native clear throws', () => {
    mockState.clearThrows = true
    expect(() => native.clearNativeVoiceCommands()).not.toThrow()
    expect(native.getSessionCounter()).toBe(1)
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

describe('setVoiceCommandContext', () => {
  it('passes the server and API URL to native code', () => {
    native.setVoiceCommandContext('guild-1', 'https://api.example')
    expect(mockState.calls).toEqual(['setContext guild-1 https://api.example'])
  })

  it('does nothing when Siri is unavailable', () => {
    mockState.available = false
    native.setVoiceCommandContext('guild-1', 'https://api.example')
    expect(mockState.calls).toEqual([])
  })
})
