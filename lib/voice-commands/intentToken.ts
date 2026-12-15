import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'

import { IntentTokenRequestError, mintIntentToken } from '@/lib/api/client'
import {
  VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
  getNativeIntentTokenExpiresAt,
  isVoiceCommandsAvailable,
  setNativeIntentToken,
} from '@/lib/voice-commands/native'

/** Mint again once fewer than 23 days remain (about weekly on a 30-day token). */
const REMINT_WHEN_REMAINING_MS = 23 * 24 * 60 * 60 * 1000
const BLOCK_MS = 24 * 60 * 60 * 1000

let minting: Promise<void> | null = null

export function ensureIntentToken(): Promise<void> {
  if (!isVoiceCommandsAvailable()) return Promise.resolve()
  if (minting) return minting
  minting = ensureIntentTokenOnce().finally(() => {
    minting = null
  })
  return minting
}

async function ensureIntentTokenOnce(): Promise<void> {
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
    const expiresAt = Date.now() + minted.expires_in * 1000
    setNativeIntentToken(minted.intent_token, expiresAt)
    await AsyncStorage.removeItem(VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY)
    console.log('###voice: minted intent token')
  } catch (e) {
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
