import type { Breadcrumb, init } from '@sentry/react-native'

type TransactionEvent = Parameters<
  NonNullable<NonNullable<Parameters<typeof init>[0]>['beforeSendTransaction']>
>[0]

/** Touch breadcrumbs carry on-screen text, which includes grocery item names. */
const TOUCH_CATEGORIES = new Set(['touch', 'ui.multiClick'])

export function dropTouchBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  return TOUCH_CATEGORIES.has(breadcrumb.category ?? '') ? null : breadcrumb
}

/**
 * Removes the user and per-install IDs from a trace. Keeps the device model and OS, which
 * are needed to compare performance. Runs last, after the native SDK has added its data.
 */
export function anonymizeTransaction(
  event: TransactionEvent,
): TransactionEvent {
  delete event.user
  delete event.contexts?.device?.id
  delete event.contexts?.app?.device_app_hash
  return event
}
