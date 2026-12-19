import { getApiBaseUrl } from '@/lib/config'
import { setVoiceCommandContext } from '@/lib/voice-commands/native'

export { ensureIntentToken } from '@/lib/voice-commands/intentToken'
export {
  clearNativeVoiceCommands,
  isVoiceCommandsAvailable,
  setVoiceCommandContext,
} from '@/lib/voice-commands/native'

export async function syncVoiceCommandContext(
  guildId: string | null,
): Promise<void> {
  try {
    setVoiceCommandContext(guildId, getApiBaseUrl())
  } catch (e) {
    console.log('###voice: context sync failed', e)
  }
}
