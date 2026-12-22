import { expect, it, jest } from '@jest/globals'
import * as Sentry from '@sentry/react-native'

import '@/lib/sentry'
import { anonymizeTransaction, dropTouchBreadcrumb } from '@/lib/sentryPrivacy'

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  expoRouterIntegration: () => ({ name: 'ExpoRouter' }),
  setUser: () => {},
}))
jest.mock('expo-updates', () => ({ channel: 'preview' }))
jest.mock('@/lib/storage/secureTokens', () => ({
  getAccessToken: async () => null,
}))

it('starts Sentry with the privacy settings the policy relies on', () => {
  expect(Sentry.init).toHaveBeenCalledTimes(1)
  const options = jest.mocked(Sentry.init).mock.calls[0][0]
  expect(options).toMatchObject({
    sendDefaultPii: false,
    enableNetworkBreadcrumbs: false,
    beforeBreadcrumb: dropTouchBreadcrumb,
    beforeSendTransaction: anonymizeTransaction,
  })
  expect(options).not.toHaveProperty('enableLogs')
  expect(options).not.toHaveProperty('replaysSessionSampleRate')
  expect(options).not.toHaveProperty('replaysOnErrorSampleRate')
})
