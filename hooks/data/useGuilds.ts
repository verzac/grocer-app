import { useEffect, useState } from 'react'
import useSWR from 'swr'

import { useOnline } from '@/hooks/useOnline'
import { getGuilds } from '@/lib/api/client'
import type { UserGuild } from '@/lib/api/types'
import { handleGuildsResponse } from '@/lib/guildsResponse'
import { loadGuildsCache } from '@/lib/storage/offlineCache'

/** The user's servers, from the API while online and from the offline cache otherwise. */
export function useGuilds() {
  const online = useOnline()
  const [cached, setCached] = useState<UserGuild[]>([])

  useEffect(() => {
    loadGuildsCache().then((g) => {
      if (g?.length) setCached(g)
    })
  }, [])

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    online ? 'guilds' : null,
    getGuilds,
    {
      revalidateOnFocus: true,
      onSuccess: (res) => handleGuildsResponse(res.guilds),
    },
  )

  return {
    online,
    guilds: data?.guilds ?? cached,
    /** The last successful response was empty. Stays true if a later request fails. */
    noGuilds: online && data?.guilds.length === 0,
    error,
    isLoading,
    isValidating,
    mutate,
  }
}
