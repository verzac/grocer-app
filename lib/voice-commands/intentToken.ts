import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'

import { IntentTokenRequestError, mintIntentToken } from '@/lib/api/client'
import {
  VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
  getNativeIntentTokenExpiresAt,
  getSessionCounter,
  isVoiceCommandsAvailable,
  setNativeIntentToken,
} from '@/lib/voice-commands/native'

const DAY_MS = 24 * 60 * 60 * 1000
/** Mint again once 23 days or fewer remain (about weekly on a 30-day token). */
const REMINT_WHEN_REMAINING_MS = 23 * DAY_MS
/** Short so Siri recovers soon after the server kill switch is turned off. */
const BLOCK_AFTER_403_MS = 60 * 60 * 1000

/** The check in progress. Callers from the same session share it. */
let inFlight: { sessionCounter: number; done: Promise<void> } | null = null

/**
 * Mints a Siri intent token when none is stored or the stored one is due for renewal.
 * Best-effort: failures are logged and the promise never rejects.
 */
export function ensureIntentToken(): Promise<void> {
  if (!isVoiceCommandsAvailable()) return Promise.resolve()
  const sessionCounter = getSessionCounter()
  if (inFlight?.sessionCounter === sessionCounter) return inFlight.done

  const previous = inFlight?.done
  const done = (async () => {
    // A mint from before a logout or login still reaches the server, which keeps only the
    // latest token. Let it finish so it cannot revoke the token this check stores.
    await previous?.catch(() => {})
    try {
      await refreshIfDue(sessionCounter)
    } catch (e) {
      console.log('###voice: intent token check failed', e)
    } finally {
      // A newer session's check may already hold the slot; leave it.
      if (inFlight?.sessionCounter === sessionCounter) inFlight = null
    }
  })()
  inFlight = { sessionCounter, done }
  return done
}

async function refreshIfDue(sessionCounter: number): Promise<void> {
  if (!(await isOnline())) return
  if (await isBlockedAfter403()) return
  if (!tokenNeedsRenewal()) return
  await mint(sessionCounter)
}

async function isOnline(): Promise<boolean> {
  const net = await NetInfo.fetch()
  return net.isConnected === true
}

async function isBlockedAfter403(): Promise<boolean> {
  const blockedUntil = await AsyncStorage.getItem(
    VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
  )
  if (blockedUntil == null) return false
  return Date.now() < Number(blockedUntil)
}

/** False while the stored token has more than 23 days left, or when it cannot be read. */
function tokenNeedsRenewal(): boolean {
  let expiresAtMs: number | null
  try {
    expiresAtMs = getNativeIntentTokenExpiresAt()
  } catch (e) {
    console.log('###voice: could not read intent token', e)
    return false
  }
  return (
    expiresAtMs == null || expiresAtMs - Date.now() <= REMINT_WHEN_REMAINING_MS
  )
}

async function mint(sessionCounter: number): Promise<void> {
  try {
    const minted = await mintIntentToken()
    if (sessionCounter !== getSessionCounter()) {
      console.log('###voice: discarding mint from a cleared session')
      return
    }
    setNativeIntentToken(
      minted.intent_token,
      Date.now() + minted.expires_in * 1000,
    )
    await AsyncStorage.removeItem(VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY)
    console.log('###voice: minted intent token')
  } catch (e) {
    if (sessionCounter !== getSessionCounter()) return
    if (e instanceof IntentTokenRequestError && e.status === 403) {
      await AsyncStorage.setItem(
        VOICE_INTENT_TOKEN_BLOCKED_UNTIL_KEY,
        String(Date.now() + BLOCK_AFTER_403_MS),
      )
      console.log('###voice: intent token blocked')
      return
    }
    // The message can be a raw server response, and console output reaches Sentry.
    console.log(
      '###voice: mint failed',
      e instanceof IntentTokenRequestError ? e.status : e,
    )
  }
}
