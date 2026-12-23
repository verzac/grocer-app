import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import type { UserGuild } from '@/lib/api/types'
import { handleGuildsResponse } from '@/lib/guildsResponse'

const mockCaptureMessage = jest.fn<(message: string, context: object) => void>()
const mockLoadHad = jest.fn<(userId: string) => Promise<boolean>>()
const mockSaveHad = jest.fn<(userId: string) => Promise<void>>()
const mockSave = jest.fn<(guilds: UserGuild[]) => Promise<void>>()
const mockScope: { user?: { id: string } } = {}

jest.mock('@sentry/react-native', () => ({
  captureMessage: (message: string, context: object) =>
    mockCaptureMessage(message, context),
  getIsolationScope: () => ({ getUser: () => mockScope.user }),
}))

jest.mock('@/lib/storage/offlineCache', () => ({
  loadHadGuilds: (userId: string) => mockLoadHad(userId),
  saveHadGuilds: (userId: string) => mockSaveHad(userId),
  saveGuildsCache: (guilds: UserGuild[]) => mockSave(guilds),
}))

const GUILD: UserGuild = { id: '123', name: 'Secret server', icon: null }

let cache: UserGuild[] | null
const hadGuilds = new Set<string>()

beforeEach(async () => {
  hadGuilds.clear()
  mockLoadHad.mockReset().mockImplementation(async (id) => hadGuilds.has(id))
  mockSaveHad.mockReset().mockImplementation(async (id) => {
    hadGuilds.add(id)
  })
  mockSave.mockReset().mockImplementation(async (guilds) => {
    cache = guilds
  })
  mockCaptureMessage.mockReset()
  mockScope.user = { id: '42' }
  // A non-empty response ends any run left over from the previous test.
  await handleGuildsResponse([GUILD])
  mockSave.mockClear()
})

describe('handleGuildsResponse', () => {
  it('saves a non-empty response without reporting', async () => {
    await handleGuildsResponse([GUILD])
    expect(mockSave).toHaveBeenCalledWith([GUILD])
    expect(mockCaptureMessage).not.toHaveBeenCalled()
  })

  it('reports users who had servers and sends no guild data', async () => {
    await handleGuildsResponse([])
    expect(mockCaptureMessage.mock.calls).toEqual([
      [
        'Guild list is empty',
        { level: 'warning', tags: { had_guilds_before: 'true' } },
      ],
    ])
    expect(cache).toEqual([])
  })

  it('tags a user who never had servers as false', async () => {
    mockScope.user = { id: '43' }
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ tags: { had_guilds_before: 'false' } }),
    )
  })

  it('still tags true after an empty response and an app restart', async () => {
    await handleGuildsResponse([])
    mockCaptureMessage.mockReset()
    await jest.isolateModulesAsync(async () => {
      const restarted = jest.requireActual<
        typeof import('@/lib/guildsResponse')
      >('@/lib/guildsResponse')
      await restarted.handleGuildsResponse([])
    })
    expect(mockCaptureMessage).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ tags: { had_guilds_before: 'true' } }),
    )
  })

  it('tags unknown when there is no user', async () => {
    mockScope.user = undefined
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ tags: { had_guilds_before: 'unknown' } }),
    )
  })

  it('reports once for overlapping and repeated empty responses', async () => {
    await Promise.all([handleGuildsResponse([]), handleGuildsResponse([])])
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledTimes(1)
  })

  it('reports again after a non-empty response', async () => {
    await handleGuildsResponse([])
    await handleGuildsResponse([GUILD])
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledTimes(2)
  })

  it('reports again for another user, but not after a same-user refresh', async () => {
    await handleGuildsResponse([])
    mockScope.user = { id: '42' }
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledTimes(1)
    mockScope.user = { id: '43' }
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledTimes(2)
  })

  it('saves in response order', async () => {
    let finishFirst = () => {}
    mockSave.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishFirst = resolve)),
    )
    const first = handleGuildsResponse([])
    const second = handleGuildsResponse([GUILD])
    await new Promise<void>((resolve) => setImmediate(() => resolve()))
    expect(mockSave.mock.calls).toEqual([[[]]])
    finishFirst()
    await Promise.all([first, second])
    expect(mockSave.mock.calls).toEqual([[[]], [[GUILD]]])
  })

  it('still saves when Sentry fails', async () => {
    mockCaptureMessage.mockImplementationOnce(() => {
      throw new Error('sentry')
    })
    await handleGuildsResponse([])
    expect(mockSave).toHaveBeenCalledWith([])
  })

  it('still reports and saves when storage cannot be read', async () => {
    mockLoadHad.mockRejectedValueOnce(new Error('storage'))
    await handleGuildsResponse([])
    expect(mockCaptureMessage).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ tags: { had_guilds_before: 'unknown' } }),
    )
    expect(mockSave).toHaveBeenCalledWith([])
  })

  it('keeps working after a failed save', async () => {
    mockSave.mockRejectedValueOnce(new Error('storage'))
    await handleGuildsResponse([])
    await handleGuildsResponse([GUILD])
    expect(cache).toEqual([GUILD])
  })
})
