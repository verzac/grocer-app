import * as Sentry from '@sentry/react-native'

import { getDiscordUserId } from '@/lib/auth/discordUserId'

/** Attaches the Discord user ID, and nothing else, to Sentry events. */
export function setSentryUser(accessToken: string | null): void {
  const id = accessToken ? getDiscordUserId(accessToken) : null
  Sentry.setUser(id ? { id } : null)
}
