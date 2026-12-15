import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'

import { IntentTokenRequestError, mintIntentToken } from '@/lib/api/client'
import {
  VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
  getNativeIntentTokenExpiresAt,
  getVoiceCommandsGeneration,
  isVoiceCommandsAvailable,
  setNativeIntentToken,
} from '@/lib/voice-commands/native'

/** Mint again once fewer than 23 days remain (about weekly on a 30-day token). */
const REMINT_WHEN_REMAINING_MS = 23 * 24 * 60 * 60 * 1000
/** Short so Siri recovers soon after the server kill switch is turned off. */
const BLOCK_MS = 60 * 60 * 1000

let minting: { generation: number; promise: Promise<void> } | null = null

export function ensureIntentToken(): Promise<void> {
  if (!isVoiceCommandsAvailable()) return Promise.resolve()
  const generation = getVoiceCommandsGeneration()
  if (minting && minting.generation === generation) return minting.promise
  // Wait for a mint from a cleared session to settle first. The server keeps the last mint, so a
  // late discarded one would otherwise revoke the token this call stores.
  const previous = minting?.promise.catch(() => {}) ?? Promise.resolve()
  const current = {
    generation,
    promise: previous
      .then(() => ensureIntentTokenOnce(generation))
      .finally(() => {
        if (minting === current) minting = null
      }),
  }
  minting = current
  return current.promise
}

async function ensureIntentTokenOnce(generation: number): Promise<void> {
  const net = await NetInfo.fetch()
  if (net.isConnected !== true) return

  const blockedUntil = Number(
    await AsyncStorage.getItem(VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY),
  )
  if (Number.isFinite(blockedUntil) && Date.now() < blockedUntil) return

  let expiresAtMs: number | null
  try {
    expiresAtMs = getNativeIntentTokenExpiresAt()
  } catch (e) {
    console.log('###voice: could not read intent token', e)
    return
  }
  if (
    expiresAtMs != null &&
    expiresAtMs - Date.now() > REMINT_WHEN_REMAINING_MS
  ) {
    return
  }

  try {
    const minted = await mintIntentToken()
    if (generation !== getVoiceCommandsGeneration()) {
      console.log('###voice: discarding mint from a cleared session')
      return
    }
    const expiresAt = Date.now() + minted.expires_in * 1000
    setNativeIntentToken(minted.intent_token, expiresAt)
    await AsyncStorage.removeItem(VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY)
    console.log('###voice: minted intent token')
  } catch (e) {
    if (generation !== getVoiceCommandsGeneration()) return
    if (e instanceof IntentTokenRequestError && e.status === 403) {
      await AsyncStorage.setItem(
        VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
        String(Date.now() + BLOCK_MS),
      )
      console.log('###voice: intent token blocked')
      return
    }
    console.log('###voice: mint failed', e)
  }
}
