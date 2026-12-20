import * as AppIntents from 'expo-app-intents'
import { requireOptionalNativeModule } from 'expo-modules-core'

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

export function setVoiceCommandContext(
  guildId: string | null,
  apiBaseUrl: string,
): void {
  if (!isVoiceCommandsAvailable()) return
  native?.setContext(guildId, apiBaseUrl)
}

let sessionCounter = 0

/** Increments on every logout and login, so a mint that started in an earlier session can tell and drop its result. */
export function getSessionCounter(): number {
  return sessionCounter
}

export function clearNativeVoiceCommands(): void {
  sessionCounter += 1
  try {
    native?.clear()
  } catch (e) {
    console.log('###voice: clear failed', e)
  }
}
