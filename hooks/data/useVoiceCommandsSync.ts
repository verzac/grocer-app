import { useEffect } from 'react'
import { AppState } from 'react-native'
import useSWR from 'swr'

import { useOnline } from '@/hooks/useOnline'
import { getSelectedGuildId } from '@/lib/storage/guildSelection'
import {
  ensureIntentToken,
  syncVoiceCommandContext,
} from '@/lib/voice-commands'

/**
 * Mints the Siri token when online and pushes the selected server to Swift.
 * Also runs on every return to the foreground: SWR focus revalidation does not
 * fire in React Native, and Siri asks the user to open the app after a 401.
 */
export function useVoiceCommandsSync(): void {
  const online = useOnline()
  const { mutate } = useSWR(online ? 'voice-commands-sync' : null, async () => {
    await ensureIntentToken()
    const guildId = await getSelectedGuildId()
    await syncVoiceCommandContext(guildId)
    return true
  })

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void mutate()
    })
    return () => sub.remove()
  }, [mutate])
}
