import * as SecureStore from 'expo-secure-store'

import { setSentryUser } from '@/lib/sentryUser'
import { clearVoiceCommands } from '@/lib/voice-commands/native'

const ACCESS = 'gb_access_token'
const REFRESH = 'gb_refresh_token'
const EXPIRES_AT = 'gb_access_expires_at_ms'
const PENDING_CODE_VERIFIER = 'gb_pending_code_verifier'
const PENDING_OAUTH_STATE = 'gb_pending_oauth_state'

const tokenStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS)
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH)
}

export async function setTokens(
  access: string,
  refresh: string,
  expiresInSeconds: number,
): Promise<void> {
  const expiresAt = Date.now() + expiresInSeconds * 1000 - 30_000
  await SecureStore.setItemAsync(ACCESS, access, tokenStoreOptions)
  await SecureStore.setItemAsync(REFRESH, refresh, tokenStoreOptions)
  await SecureStore.setItemAsync(
    EXPIRES_AT,
    String(expiresAt),
    tokenStoreOptions,
  )
  setSentryUser(access)
}

/** Stores the tokens from a login. Token refresh uses `setTokens` instead. */
export async function startSession(
  access: string,
  refresh: string,
  expiresInSeconds: number,
): Promise<void> {
  await setTokens(access, refresh, expiresInSeconds)
  // Login revokes the server's intent token; drop any local copy.
  await clearVoiceCommands()
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS)
  await SecureStore.deleteItemAsync(REFRESH)
  await SecureStore.deleteItemAsync(EXPIRES_AT)
  setSentryUser(null)
  await clearVoiceCommands()
}

export async function getAccessExpiresAt(): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(EXPIRES_AT)
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

export async function hasSession(): Promise<boolean> {
  const r = await getRefreshToken()
  return !!r
}

export async function setPendingOAuth(
  codeVerifier: string,
  state: string,
): Promise<void> {
  await SecureStore.setItemAsync(PENDING_CODE_VERIFIER, codeVerifier)
  await SecureStore.setItemAsync(PENDING_OAUTH_STATE, state)
}

export async function getPendingOAuth(): Promise<{
  codeVerifier: string | null
  state: string | null
}> {
  const [codeVerifier, state] = await Promise.all([
    SecureStore.getItemAsync(PENDING_CODE_VERIFIER),
    SecureStore.getItemAsync(PENDING_OAUTH_STATE),
  ])
  return { codeVerifier, state }
}

export async function clearPendingOAuth(): Promise<void> {
  await SecureStore.deleteItemAsync(PENDING_CODE_VERIFIER)
  await SecureStore.deleteItemAsync(PENDING_OAUTH_STATE)
}
