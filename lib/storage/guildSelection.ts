import AsyncStorage from '@react-native-async-storage/async-storage'

import { syncVoiceCommandContext } from '@/lib/voice-commands/native'

const KEY = 'selected_guild_id'

export async function getSelectedGuildId(): Promise<string | null> {
  return AsyncStorage.getItem(KEY)
}

export async function setSelectedGuildId(id: string): Promise<void> {
  await AsyncStorage.setItem(KEY, id)
  syncVoiceCommandContext(id)
}

/** Logout only. Siri's copy is already cleared by `clearTokens`. */
export async function clearSelectedGuildId(): Promise<void> {
  await AsyncStorage.removeItem(KEY)
}
