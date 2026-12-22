import type { Breadcrumb } from '@sentry/react-native'

/** Touch breadcrumbs carry on-screen text, which includes grocery item names. */
const TOUCH_CATEGORIES = new Set(['touch', 'ui.multiClick'])

export function dropTouchBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  return TOUCH_CATEGORIES.has(breadcrumb.category ?? '') ? null : breadcrumb
}
