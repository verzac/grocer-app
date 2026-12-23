import * as Sentry from '@sentry/react-native'

import type { UserGuild } from '@/lib/api/types'
import {
  loadHadGuilds,
  saveGuildsCache,
  saveHadGuilds,
} from '@/lib/storage/offlineCache'

/** The user already reported in this run of empty responses; `undefined` if none. */
let reportedUserId: string | null | undefined
let queue: Promise<void> = Promise.resolve()

function getUserId(): string | null {
  const id = Sentry.getIsolationScope().getUser()?.id
  return id == null ? null : String(id)
}

async function reportEmptyGuilds(userId: string | null): Promise<void> {
  if (userId === reportedUserId) return
  // A string, because the SDK rewrites boolean tags to `True` and `False`.
  const hadGuilds = userId
    ? await loadHadGuilds(userId).then(String, () => 'unknown')
    : 'unknown'
  Sentry.captureMessage('Guild list is empty', {
    level: 'warning',
    tags: { had_guilds_before: hadGuilds },
  })
  reportedUserId = userId
}

/**
 * Caches a successful `GET /guilds` response and reports it to Sentry if it is empty.
 * Responses are queued so that they are saved in the order they arrived.
 */
export function handleGuildsResponse(guilds: UserGuild[]): Promise<void> {
  const userId = getUserId()
  queue = queue.then(async () => {
    if (guilds.length > 0) {
      reportedUserId = undefined
      if (userId) await saveHadGuilds(userId).catch(() => {})
    } else {
      await reportEmptyGuilds(userId).catch(() => {})
    }
    await saveGuildsCache(guilds).catch(() => {})
  })
  return queue
}
