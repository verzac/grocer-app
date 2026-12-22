import { describe, expect, it } from '@jest/globals'

import { dropTouchBreadcrumb } from '@/lib/sentryPrivacy'

describe('dropTouchBreadcrumb', () => {
  it('drops breadcrumbs that can contain grocery item names', () => {
    expect(
      dropTouchBreadcrumb({ category: 'touch', message: 'Select milk' }),
    ).toBeNull()
    expect(dropTouchBreadcrumb({ category: 'ui.multiClick' })).toBeNull()
  })

  it('keeps other breadcrumbs', () => {
    const breadcrumb = { category: 'navigation' }
    expect(dropTouchBreadcrumb(breadcrumb)).toBe(breadcrumb)
  })
})
