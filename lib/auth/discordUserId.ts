/**
 * Reads the signed-in user's Discord ID from the `sub` claim of the access token.
 * Does not verify the token, so do not use it for access decisions.
 */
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
