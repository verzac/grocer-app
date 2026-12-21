import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import type * as IntentTokenModule from '@/lib/voice-commands/intentToken'
import type * as NativeModule from '@/lib/voice-commands/native'

const BLOCK_KEY = 'voice:intent-token-blocked-until'
const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

type PendingMint = {
  succeed: () => void
  fail: (status: number) => void
}

const mock = {
  store: new Map<string, string>(),
  online: true,
  netinfoThrows: false,
  available: true,
  /** False simulates Android, where the inline Swift module does not exist. */
  nativePresent: true,
  nativeToken: null as string | null,
  nativeExpiresAt: null as number | null,
  readThrows: false,
  storeThrows: false,
  /** 'deferred' waits for the test; a number rejects with that HTTP status. */
  mintMode: 'deferred' as 'deferred' | 'succeed' | number,
  mints: [] as PendingMint[],
  serverToken: null as string | null,
}

class MockIntentTokenRequestError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`)
  }
}

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mock.store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      mock.store.set(key, value)
    },
    removeItem: async (key: string) => {
      mock.store.delete(key)
    },
  },
}))

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: async () => {
      if (mock.netinfoThrows) throw new Error('netinfo failed')
      return { isConnected: mock.online }
    },
  },
}))

jest.mock('expo-app-intents', () => ({
  isAvailable: () => mock.available,
}))

jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: () =>
    !mock.nativePresent
      ? null
      : {
          setIntentToken: (token: string, expiresAtMs: number) => {
            if (mock.storeThrows) throw new Error('keychain write failed')
            mock.nativeToken = token
            mock.nativeExpiresAt = expiresAtMs
          },
          getIntentTokenExpiresAt: () => {
            if (mock.readThrows) throw new Error('keychain locked')
            return mock.nativeToken ? mock.nativeExpiresAt : null
          },
          setContext: () => {},
          clear: () => {
            mock.nativeToken = null
            mock.nativeExpiresAt = null
          },
        },
}))

jest.mock('@/lib/api/client', () => ({
  IntentTokenRequestError: MockIntentTokenRequestError,
  mintIntentToken: () =>
    new Promise((resolve, reject) => {
      const token = `gbi_${mock.mints.length + 1}`
      const pending: PendingMint = {
        succeed: () => {
          mock.serverToken = token
          resolve({ intent_token: token, expires_in: 30 * 24 * 60 * 60 })
        },
        fail: (status) => reject(new MockIntentTokenRequestError(status)),
      }
      mock.mints.push(pending)
      if (mock.mintMode === 'succeed') pending.succeed()
      else if (typeof mock.mintMode === 'number') pending.fail(mock.mintMode)
    }),
}))

let ensureIntentToken: typeof IntentTokenModule.ensureIntentToken
let clearVoiceCommands: typeof NativeModule.clearVoiceCommands
let logs: string[]

/** Lets pending promise callbacks run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  Object.assign(mock, {
    online: true,
    netinfoThrows: false,
    available: true,
    nativePresent: true,
    nativeToken: null,
    nativeExpiresAt: null,
    readThrows: false,
    storeThrows: false,
    mintMode: 'succeed',
    mints: [],
    serverToken: null,
  })
  mock.store.clear()

  logs = []
  jest.spyOn(console, 'log').mockImplementation((message: unknown) => {
    logs.push(String(message))
  })

  // Fresh module state (in-flight check and session counter) for every test.
  jest.resetModules()
  ensureIntentToken = (
    require('@/lib/voice-commands/intentToken') as typeof IntentTokenModule
  ).ensureIntentToken
  clearVoiceCommands = (
    require('@/lib/voice-commands/native') as typeof NativeModule
  ).clearVoiceCommands
})

function storeToken(daysLeft: number) {
  mock.nativeToken = 'gbi_stored'
  mock.nativeExpiresAt = Date.now() + daysLeft * DAY_MS
}

describe('ensureIntentToken', () => {
  describe('sharing', () => {
    it('shares one mint between concurrent calls', async () => {
      mock.mintMode = 'deferred'
      const first = ensureIntentToken()
      const second = ensureIntentToken()
      await flush()
      expect(mock.mints).toHaveLength(1)

      mock.mints[0].succeed()
      await Promise.all([first, second])
      expect(mock.nativeToken).toBe('gbi_1')
      expect(mock.nativeExpiresAt).toBeGreaterThan(
        Date.now() + 30 * DAY_MS - 1000,
      )
      expect(logs).toContain('###voice: minted intent token')
    })

    it('starts a new check once the previous one settled', async () => {
      await ensureIntentToken()
      mock.nativeExpiresAt = Date.now() + DAY_MS
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(2)
    })
  })

  describe('skipping', () => {
    it('does nothing when Siri is unavailable', async () => {
      mock.available = false
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(0)
    })

    it('does nothing on Android, where the native module does not exist', async () => {
      mock.available = false
      mock.nativePresent = false
      // Would log a failure if the check got as far as NetInfo.
      mock.netinfoThrows = true
      jest.resetModules()
      const android =
        require('@/lib/voice-commands/intentToken') as typeof IntentTokenModule
      await expect(android.ensureIntentToken()).resolves.toBeUndefined()
      expect(mock.mints).toHaveLength(0)
      expect(logs).toEqual([])
    })

    it('skips while offline', async () => {
      mock.online = false
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(0)
    })

    it('skips while a 403 block is active', async () => {
      mock.store.set(BLOCK_KEY, String(Date.now() + 10 * 60 * 1000))
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(0)
    })

    it('mints after the block expired, and removes it', async () => {
      mock.store.set(BLOCK_KEY, String(Date.now() - 1))
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(1)
      expect(mock.store.has(BLOCK_KEY)).toBe(false)
    })

    it('ignores a non-numeric block value', async () => {
      mock.store.set(BLOCK_KEY, 'not a number')
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(1)
    })
  })

  describe('renewal threshold', () => {
    it.each([30, 23 + 1 / (24 * 60)])(
      'skips with %f days left',
      async (daysLeft) => {
        storeToken(daysLeft)
        await ensureIntentToken()
        expect(mock.mints).toHaveLength(0)
      },
    )

    it('mints with 20 days left', async () => {
      storeToken(20)
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(1)
      expect(mock.nativeToken).toBe('gbi_1')
    })

    it('mints when no token is stored', async () => {
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(1)
    })

    it('skips when the stored token cannot be read', async () => {
      mock.readThrows = true
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(0)
      expect(logs).toContain('###voice: could not read intent token')
    })
  })

  describe('mint failures', () => {
    it('blocks minting for 1 hour after a 403', async () => {
      mock.mintMode = 403
      await ensureIntentToken()
      const blockedUntil = Number(mock.store.get(BLOCK_KEY))
      expect(Math.abs(blockedUntil - (Date.now() + HOUR_MS))).toBeLessThan(1000)
      expect(mock.nativeToken).toBeNull()
      expect(logs).toContain('###voice: intent token blocked')
    })

    it('does not block after a 500', async () => {
      mock.mintMode = 500
      await ensureIntentToken()
      expect(mock.store.has(BLOCK_KEY)).toBe(false)
      expect(logs).toContain('###voice: mint failed')
    })

    it('reports a failed keychain write as a mint failure', async () => {
      mock.storeThrows = true
      await expect(ensureIntentToken()).resolves.toBeUndefined()
      expect(mock.nativeToken).toBeNull()
      expect(logs).toContain('###voice: mint failed')
    })

    it('logs a local error, resolves, and frees the slot for the next call', async () => {
      mock.netinfoThrows = true
      await expect(ensureIntentToken()).resolves.toBeUndefined()
      expect(logs).toContain('###voice: intent token check failed')
      mock.netinfoThrows = false
      await ensureIntentToken()
      expect(mock.mints).toHaveLength(1)
    })
  })

  describe('logout and login during a mint', () => {
    it('discards a token minted for a cleared session', async () => {
      mock.mintMode = 'deferred'
      const pending = ensureIntentToken()
      await flush()
      await clearVoiceCommands()

      mock.mints[0].succeed()
      await pending
      expect(mock.nativeToken).toBeNull()
      expect(logs).toContain('###voice: discarding mint from a cleared session')
    })

    it('ignores a 403 that arrives after a clear', async () => {
      mock.mintMode = 'deferred'
      const pending = ensureIntentToken()
      await flush()
      await clearVoiceCommands()

      mock.mints[0].fail(403)
      await pending
      expect(mock.store.has(BLOCK_KEY)).toBe(false)
      expect(logs).not.toContain('###voice: intent token blocked')
    })

    it('starts the new session mint only after the old one settles', async () => {
      mock.mintMode = 'deferred'
      const oldSession = ensureIntentToken()
      await flush()
      await clearVoiceCommands()
      const newSession = ensureIntentToken()
      await flush()
      expect(mock.mints).toHaveLength(1)

      mock.mints[0].succeed()
      await oldSession
      await flush()
      expect(mock.mints).toHaveLength(2)

      const sameSession = ensureIntentToken()
      mock.mints[1].succeed()
      await Promise.all([newSession, sameSession])
      expect(mock.mints).toHaveLength(2)
      // The server keeps only its last mint; the phone must hold that one.
      expect(mock.nativeToken).toBe(mock.serverToken)
    })
  })
})
