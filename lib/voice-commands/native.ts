import AsyncStorage from '@react-native-async-storage/async-storage'
import * as AppIntents from 'expo-app-intents'
import { requireOptionalNativeModule } from 'expo-modules-core'

import { getApiBaseUrl } from '@/lib/config'

export const VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY =
  'voice:intent-token-blocked-until'

type GroceryVoiceCommandsModule = {
  setIntentToken(token: string, expiresAtMs: number): void
  getIntentTokenExpiresAt(): number | null
  setContext(guildId: string | null, apiBaseUrl: string): void
  clear(): void
}

const native = requireOptionalNativeModule<GroceryVoiceCommandsModule>(
  'GroceryVoiceCommands',
)

export function isVoiceCommandsAvailable(): boolean {
  return AppIntents.isAvailable() && native != null
}

export function setNativeIntentToken(token: string, expiresAtMs: number): void {
  native?.setIntentToken(token, expiresAtMs)
}

export function getNativeIntentTokenExpiresAt(): number | null {
  if (!isVoiceCommandsAvailable()) return null
  const value = native?.getIntentTokenExpiresAt()
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Tells Swift which server Siri adds to (null clears it) and which API host to call. */
export function syncVoiceCommandContext(guildId: string | null): void {
  if (!isVoiceCommandsAvailable()) return
  try {
    native?.setContext(guildId, getApiBaseUrl())
  } catch (e) {
    console.log('###voice: context sync failed', e)
  }
}

let sessionCounter = 0

/** Increments on every logout and login, so a mint that started in an earlier session can tell and drop its result. */
export function getSessionCounter(): number {
  return sessionCounter
}

/** Drops all Siri state for the current session. Call on logout and after login. */
export async function clearVoiceCommands(): Promise<void> {
  // Bump the counter and clear native state before removing the block, so an
  // in-flight mint cannot set the block again after it is removed.
  sessionCounter += 1
  try {
    native?.clear()
  } catch (e) {
    console.log('###voice: clear failed', e)
  }
  await AsyncStorage.removeItem(VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY)
}
