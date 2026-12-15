import AsyncStorage from '@react-native-async-storage/async-storage'
import * as AppIntents from 'expo-app-intents'
import { useCallback, useEffect, useRef } from 'react'
import { mutate } from 'swr'

import { useOnline } from '@/hooks/useOnline'
import { createGrocery } from '@/lib/api/client'

const HANDLED_KEY = 'voice:handled-invocation-ids'
const MAX_HANDLED_IDS = 100

type HandledRef = { ids: Set<string>; loaded: boolean }

async function loadHandled(handled: HandledRef): Promise<void> {
  if (handled.loaded) return
  handled.loaded = true
  const raw = await AsyncStorage.getItem(HANDLED_KEY)
  if (!raw) return
  try {
    const ids = JSON.parse(raw) as unknown
    if (!Array.isArray(ids)) return
    for (const id of ids) {
      if (typeof id === 'string') handled.ids.add(id)
    }
  } catch {
    /* ignore corrupt storage */
  }
}

async function remember(handled: HandledRef, id: string): Promise<void> {
  handled.ids.add(id)
  const ids = [...handled.ids].slice(-MAX_HANDLED_IDS)
  handled.ids = new Set(ids)
  await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify(ids))
}

/**
 * Applies "add grocery" invocations that Swift queued while offline.
 * Delivery is at-least-once, so handled ids are stored until the pending
 * invocation is removed.
 */
export function useVoiceCommandQueue(): void {
  const online = useOnline()
  const onlineRef = useRef(online)
  onlineRef.current = online
  const handled = useRef<HandledRef>({ ids: new Set(), loaded: false })
  const running = useRef<Promise<void>>(Promise.resolve())

  const process = useCallback(
    (invocations: AppIntents.AppIntentInvocation[]) => {
      const next = running.current.then(async () => {
        if (!onlineRef.current || !AppIntents.isAvailable()) return
        await loadHandled(handled.current)
        for (const invocation of invocations) {
          if (invocation.name !== 'addGrocery') continue
          if (handled.current.ids.has(invocation.id)) {
            await AppIntents.removePendingInvocationAsync(invocation.id)
            continue
          }
          const item = invocation.params.item
          const guildId = invocation.params.guildId
          if (
            typeof item !== 'string' ||
            !item.trim() ||
            typeof guildId !== 'string' ||
            !guildId
          ) {
            console.log(
              '###voice: discarding invalid queued add',
              invocation.id,
            )
            await AppIntents.removePendingInvocationAsync(invocation.id)
            continue
          }
          try {
            await createGrocery(guildId, {
              item_desc: item.trim(),
              grocery_list_id: null,
            })
            await remember(handled.current, invocation.id)
            await AppIntents.removePendingInvocationAsync(invocation.id)
            await mutate(['grocery-lists', guildId])
            console.log('###voice: queued add applied', invocation.id)
          } catch (e) {
            console.log('###voice: queued add still pending', invocation.id, e)
          }
        }
      })
      running.current = next.catch(() => {})
      return next
    },
    [],
  )

  useEffect(() => {
    if (!online || !AppIntents.isAvailable()) return
    void AppIntents.getPendingInvocationsAsync()
      .then((pending) => process(pending))
      .catch((e) => {
        console.log('###voice: pending queue unreadable', e)
      })
  }, [online, process])

  AppIntents.useAppIntents(async (pending) => {
    await process(pending)
  })
}
