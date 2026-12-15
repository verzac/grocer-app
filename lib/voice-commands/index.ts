import AsyncStorage from '@react-native-async-storage/async-storage'
import * as AppIntents from 'expo-app-intents'
import Constants from 'expo-constants'

import { getApiBaseUrl } from '@/lib/config'
import { ensureIntentToken } from '@/lib/voice-commands/intentToken'
import {
  clearNativeVoiceCommands,
  isVoiceCommandsAvailable,
  setVoiceCommandContext,
} from '@/lib/voice-commands/native'

const SHORTCUTS_VERSION_KEY = 'voice:shortcuts-version'

export { ensureIntentToken } from '@/lib/voice-commands/intentToken'
export {
  clearNativeVoiceCommands,
  isVoiceCommandsAvailable,
  setVoiceCommandContext,
} from '@/lib/voice-commands/native'

/** Asks iOS to pick up App Shortcut phrases once per app version. */
export async function initVoiceCommands(): Promise<void> {
  if (!isVoiceCommandsAvailable()) return
  const version = Constants.expoConfig?.version ?? 'unknown'
  try {
    const stored = await AsyncStorage.getItem(SHORTCUTS_VERSION_KEY)
    if (stored === version) return
    await AppIntents.refreshShortcutsAsync()
    await AsyncStorage.setItem(SHORTCUTS_VERSION_KEY, version)
    console.log('###voice: refreshed shortcuts', version)
  } catch (e) {
    console.log('###voice: refresh shortcuts failed', e)
  }
}

export async function syncVoiceCommandContext(
  guildId: string | null,
): Promise<void> {
  try {
    setVoiceCommandContext(guildId, getApiBaseUrl())
  } catch (e) {
    console.log('###voice: context sync failed', e)
  }
}

export async function clearVoiceCommands(): Promise<void> {
  clearNativeVoiceCommands()
}
