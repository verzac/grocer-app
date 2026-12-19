import AsyncStorage from '@react-native-async-storage/async-storage'

import { getApiBaseUrl } from '@/lib/config'
import { setVoiceCommandContext } from '@/lib/voice-commands/native'

const KEY = 'selected_guild_id'

export async function getSelectedGuildId(): Promise<string | null> {
  return AsyncStorage.getItem(KEY)
}

export async function setSelectedGuildId(id: string): Promise<void> {
  await AsyncStorage.setItem(KEY, id)
  try {
    setVoiceCommandContext(id, getApiBaseUrl())
  } catch (e) {
    console.log('###voice: guild context failed', e)
  }
}

export async function clearSelectedGuildId(): Promise<void> {
  await AsyncStorage.removeItem(KEY)
  try {
    setVoiceCommandContext(null, getApiBaseUrl())
  } catch (e) {
    console.log('###voice: guild context failed', e)
  }
}
