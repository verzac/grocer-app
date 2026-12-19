import { getApiBaseUrl } from '@/lib/config'
import type {
  GuildGroceryList,
  IntentTokenResponse,
  TokenResponse,
  UserGuildsResponse,
} from '@/lib/api/types'
import {
  shouldRetryHttpForGet,
  throwUnlessRetryableGet,
  timedFetch,
  TransientHttpError,
  TRANSIENT_RETRY_ATTEMPTS,
  withTransientRetries,
} from '@/lib/api/timedFetch'
import {
  clearTokens,
  getAccessExpiresAt,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '@/lib/storage/secureTokens'

let refreshPromise: Promise<string | null> | null = null
let authExpiredCallback: (() => void) | null = null

export function onAuthExpired(cb: (() => void) | null) {
  authExpiredCallback = cb
}

function notifyAuthExpired() {
  authExpiredCallback?.()
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    return withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, async () => {
      const refresh = await getRefreshToken()
      if (!refresh) return null

      const res = await timedFetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      })

      if (!res.ok) {
        if (shouldRetryHttpForGet(res.status))
          throw new TransientHttpError(res.status)
        await clearTokens()
        return null
      }

      const data = (await res.json()) as TokenResponse
      await setTokens(data.access_token, data.refresh_token, data.expires_in)
      return data.access_token
    })
  })()

  try {
    return await refreshPromise
  } finally {
    refreshPromise = null
  }
}

async function getValidAccessToken(): Promise<string | null> {
  const access = await getAccessToken()
  const expiresAt = await getAccessExpiresAt()
  if (access && expiresAt && Date.now() < expiresAt) {
    return access
  }
  return refreshAccessToken()
}

export async function fetchWithAuth(
  path: string,
  init: RequestInit & { guildId?: string } = {},
): Promise<Response> {
  const { guildId, ...rest } = init
  const headers = new Headers(rest.headers)

  const token = await getValidAccessToken()
  if (!token) {
    notifyAuthExpired()
    return new Response(null, { status: 401 })
  }
  headers.set('Authorization', `Bearer ${token}`)
  if (guildId) {
    headers.set('X-Guild-ID', guildId)
  }

  let res = await timedFetch(`${getApiBaseUrl()}${path}`, { ...rest, headers })

  if (res.status === 401) {
    const next = await refreshAccessToken()
    if (!next) {
      notifyAuthExpired()
      return res
    }
    const h2 = new Headers(rest.headers)
    h2.set('Authorization', `Bearer ${next}`)
    if (guildId) h2.set('X-Guild-ID', guildId)
    res = await timedFetch(`${getApiBaseUrl()}${path}`, {
      ...rest,
      headers: h2,
    })
  }

  return res
}

export async function getGuilds(): Promise<UserGuildsResponse> {
  return withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, async () => {
    const res = await fetchWithAuth('/guilds')
    throwUnlessRetryableGet(res, 'GET /guilds failed')
    return res.json() as Promise<UserGuildsResponse>
  })
}

export async function getGroceryLists(
  guildId: string,
): Promise<GuildGroceryList> {
  return withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, async () => {
    const res = await fetchWithAuth('/grocery-lists', { guildId })
    throwUnlessRetryableGet(res, 'GET /grocery-lists failed')
    return res.json() as Promise<GuildGroceryList>
  })
}

export async function createGrocery(
  guildId: string,
  body: { item_desc: string; grocery_list_id?: number | null },
): Promise<void> {
  const res = await fetchWithAuth('/groceries', {
    method: 'POST',
    guildId,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok && res.status !== 201) {
    const text = await res.text()
    throw new Error(text || `POST /groceries failed: ${res.status}`)
  }
}

export class IntentTokenRequestError extends Error {
  readonly name = 'IntentTokenRequestError'
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

/** Mints the 30-day Siri token. The plaintext is returned only by this response. */
export async function mintIntentToken(): Promise<IntentTokenResponse> {
  const res = await fetchWithAuth('/auth/intent-token', { method: 'POST' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new IntentTokenRequestError(
      res.status,
      text || `POST /auth/intent-token failed: ${res.status}`,
    )
  }
  return res.json() as Promise<IntentTokenResponse>
}

const MAX_BULK_DELETE_IDS = 100

export async function deleteGroceriesBatch(
  guildId: string,
  ids: number[],
): Promise<void> {
  if (ids.length === 0 || ids.length > MAX_BULK_DELETE_IDS) {
    throw new Error(
      `DELETE /groceries requires 1-${MAX_BULK_DELETE_IDS} ids per request`,
    )
  }

  await withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, async () => {
    const res = await fetchWithAuth('/groceries', {
      method: 'DELETE',
      guildId,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })
    if (res.ok) return
    if (shouldRetryHttpForGet(res.status))
      throw new TransientHttpError(res.status)
    const text = await res.text().catch(() => '')
    throw new Error(text || `DELETE /groceries failed: ${res.status}`)
  })
}

export async function logoutSession(): Promise<void> {
  await withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, async () => {
    const res = await fetchWithAuth('/auth/logout', { method: 'POST' })
    if (res.status === 204 || res.status === 401) return
    await res.text().catch(() => {})
    if (shouldRetryHttpForGet(res.status))
      throw new TransientHttpError(res.status)
  })
  await clearTokens()
}

export async function demoLogin(password: string): Promise<TokenResponse> {
  const res = await timedFetch(`${getApiBaseUrl()}/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Demo login failed (${res.status})`)
  }

  return res.json() as Promise<TokenResponse>
}

export async function exchangeAuthCode(body: {
  code: string
  code_verifier: string
  redirect_uri: string
}): Promise<TokenResponse> {
  const res = await timedFetch(`${getApiBaseUrl()}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Token exchange failed (${res.status})`)
  }

  return res.json() as Promise<TokenResponse>
}

/** Clears local tokens; calls POST /auth/logout when online. */
export async function signOut(online: boolean): Promise<void> {
  if (online) {
    try {
      await logoutSession()
      return
    } catch {
      await clearTokens()
      return
    }
  }
  await clearTokens()
}
