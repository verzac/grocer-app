import { useEffect } from 'react'
import { AppState } from 'react-native'

import { useOnline } from '@/hooks/useOnline'
import { getSelectedGuildId } from '@/lib/storage/guildSelection'
import { ensureIntentToken } from '@/lib/voice-commands/intentToken'
import { syncVoiceCommandContext } from '@/lib/voice-commands/native'

async function syncVoiceCommands(): Promise<void> {
  syncVoiceCommandContext(await getSelectedGuildId())
  await ensureIntentToken()
}

/**
 * While online, pushes the selected server to Swift and mints the Siri token if due: on mount,
 * when connectivity returns, and on every return to the foreground (Siri asks the user to open
 * the app after a 401). Overlapping runs share one mint inside `ensureIntentToken`.
 */
export function useVoiceCommandsSync(): void {
  const online = useOnline()

  useEffect(() => {
    if (!online) return
    void syncVoiceCommands()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncVoiceCommands()
    })
    return () => sub.remove()
  }, [online])
}
