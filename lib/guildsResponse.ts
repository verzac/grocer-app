import * as Sentry from '@sentry/react-native'

import type { UserGuild } from '@/lib/api/types'
import { loadGuildsCache, saveGuildsCache } from '@/lib/storage/offlineCache'

/** The user already reported in this run of empty responses; `undefined` if none. */
let reportedUserId: string | null | undefined
let queue: Promise<void> = Promise.resolve()

/** Call before the cache is overwritten. */
async function reportEmptyGuilds(): Promise<void> {
  const hadCachedGuilds = await loadGuildsCache().then(
    (cached) => !!cached?.length,
    () => 'unknown',
  )
  const userId = String(Sentry.getIsolationScope().getUser()?.id ?? '') || null
  if (userId === reportedUserId) return
  Sentry.captureMessage('Guild list is empty', {
    level: 'warning',
    tags: { had_cached_guilds: hadCachedGuilds },
  })
  reportedUserId = userId
}

/**
 * Caches a successful `GET /guilds` response and reports it to Sentry if it is empty.
 * Responses are queued so that each one sees the cache left by the one before it.
 */
export function handleGuildsResponse(guilds: UserGuild[]): Promise<void> {
  queue = queue.then(async () => {
    if (guilds.length > 0) reportedUserId = undefined
    else await reportEmptyGuilds().catch(() => {})
    await saveGuildsCache(guilds).catch(() => {})
  })
  return queue
}
