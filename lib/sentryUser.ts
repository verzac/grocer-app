import * as Sentry from '@sentry/react-native'

/** Reads the Discord user ID from the `sub` claim. Does not verify the token. */
export function getDiscordUserId(accessToken: string): string | null {
  try {
    const payload = accessToken
      .split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    const { sub } = JSON.parse(atob(payload)) as { sub?: unknown }
    return typeof sub === 'string' && sub ? sub : null
  } catch {
    return null
  }
}

/** Attaches the Discord user ID, and nothing else, to Sentry events. */
export function setSentryUser(accessToken: string | null): void {
  const id = accessToken ? getDiscordUserId(accessToken) : null
  Sentry.setUser(id ? { id } : null)
}
