import useSWR from 'swr'

import { useOnline } from '@/hooks/useOnline'
import { getSelectedGuildId } from '@/lib/storage/guildSelection'
import {
  ensureIntentToken,
  syncVoiceCommandContext,
} from '@/lib/voice-commands'

/** Mints the Siri token when online and pushes the selected server to Swift. */
export function useVoiceCommandsSync(): void {
  const online = useOnline()
  useSWR(online ? 'voice-commands-sync' : null, async () => {
    await ensureIntentToken()
    const guildId = await getSelectedGuildId()
    await syncVoiceCommandContext(guildId)
    return true
  })
}
