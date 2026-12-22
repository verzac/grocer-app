import { describe, expect, it } from '@jest/globals'

import { anonymizeTransaction, dropTouchBreadcrumb } from '@/lib/sentryPrivacy'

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

describe('anonymizeTransaction', () => {
  it('removes user and install IDs but keeps device details', () => {
    expect(
      anonymizeTransaction({
        type: 'transaction',
        user: { id: '42' },
        contexts: {
          device: { id: 'install-id', model: 'Pixel 4a' },
          app: { device_app_hash: 'hash', app_version: '1.4.0' },
          os: { name: 'Android', version: '13' },
        },
      }),
    ).toEqual({
      type: 'transaction',
      contexts: {
        device: { model: 'Pixel 4a' },
        app: { app_version: '1.4.0' },
        os: { name: 'Android', version: '13' },
      },
    })
  })

  it('accepts events without contexts', () => {
    expect(anonymizeTransaction({ type: 'transaction' })).toEqual({
      type: 'transaction',
    })
  })
})
