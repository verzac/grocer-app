import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals'

const mockState = {
  calls: [] as string[],
  task: null as null | (() => Promise<unknown>),
  guilds: [] as { id: string }[],
  selectedGuildId: null as string | null,
  guildsFail: false,
  listsFail: false,
}

jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 'success', Failed: 'failed' },
}))

jest.mock('expo-task-manager', () => ({
  defineTask: (_name: string, task: () => Promise<unknown>) => {
    mockState.task = task
  },
}))

jest.mock('@/lib/api/client', () => ({
  getGuilds: async () => {
    mockState.calls.push('getGuilds')
    if (mockState.guildsFail) throw new Error('guilds failed')
    return { guilds: mockState.guilds }
  },
  getGroceryLists: async (guildId: string) => {
    mockState.calls.push(`getGroceryLists ${guildId}`)
    if (mockState.listsFail) throw new Error('lists failed')
    return { lists: [] }
  },
}))

jest.mock('@/lib/storage/offlineCache', () => ({
  saveGuildsCache: async () => {
    mockState.calls.push('saveGuildsCache')
  },
  saveGroceryListsCache: async (guildId: string) => {
    mockState.calls.push(`saveGroceryListsCache ${guildId}`)
  },
}))

jest.mock('@/lib/storage/guildSelection', () => ({
  getSelectedGuildId: async () => mockState.selectedGuildId,
}))

jest.mock('@/lib/voice-commands/intentToken', () => ({
  ensureIntentToken: async () => {
    mockState.calls.push('ensureIntentToken')
  },
}))

jest.mock('@/lib/voice-commands/native', () => ({
  syncVoiceCommandContext: (guildId: string | null) => {
    mockState.calls.push(`syncVoiceCommandContext ${guildId}`)
  },
}))

beforeAll(() => {
  require('@/lib/background/groceryBackgroundSync')
})

beforeEach(() => {
  Object.assign(mockState, {
    calls: [],
    guilds: [{ id: 'g1' }, { id: 'g2' }],
    selectedGuildId: 'g2',
    guildsFail: false,
    listsFail: false,
  })
  jest.spyOn(console, 'log').mockImplementation(() => {})
})

function runTask() {
  if (!mockState.task) throw new Error('background task was not defined')
  return mockState.task()
}

describe('grocery background sync task', () => {
  it('refreshes the Siri token after the server list and before the grocery fetch', async () => {
    await expect(runTask()).resolves.toBe('success')
    expect(mockState.calls).toEqual([
      'getGuilds',
      'saveGuildsCache',
      'ensureIntentToken',
      'syncVoiceCommandContext g2',
      'getGroceryLists g2',
      'saveGroceryListsCache g2',
    ])
  })

  it('clears the Siri server when the user is in no servers', async () => {
    mockState.guilds = []
    await expect(runTask()).resolves.toBe('success')
    expect(mockState.calls).toEqual([
      'getGuilds',
      'saveGuildsCache',
      'ensureIntentToken',
      'syncVoiceCommandContext null',
    ])
  })

  it('falls back to the first server when the selected one is gone', async () => {
    mockState.selectedGuildId = 'removed'
    await runTask()
    expect(mockState.calls).toContain('syncVoiceCommandContext g1')
    expect(mockState.calls).toContain('getGroceryLists g1')
  })

  it('still refreshes the token when the grocery fetch fails', async () => {
    mockState.listsFail = true
    await expect(runTask()).resolves.toBe('failed')
    expect(mockState.calls).toContain('ensureIntentToken')
  })

  it('skips the token check when the server list fails', async () => {
    mockState.guildsFail = true
    await expect(runTask()).resolves.toBe('failed')
    expect(mockState.calls).toEqual(['getGuilds'])
  })
})
