import * as Sentry from '@sentry/react-native'
import * as Updates from 'expo-updates'

import { getSentryDsn } from '@/lib/config'
import { dropTouchBreadcrumb } from '@/lib/sentryPrivacy'
import { setSentryUser } from '@/lib/sentryUser'
import { getAccessToken } from '@/lib/storage/secureTokens'

Sentry.init({
  dsn: getSentryDsn(),
  environment: __DEV__ ? 'development' : Updates.channel || 'production',
  // Also keeps OAuth codes in callback URLs out of events.
  sendDefaultPii: false,
  enableLogs: true,
  tracesSampleRate: __DEV__ ? 1.0 : 0.1,
  // The GroceryBot API does not read Sentry trace headers.
  tracePropagationTargets: [],
  integrations: [
    Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: true }),
  ],
  beforeBreadcrumb: dropTouchBreadcrumb,
})

void getAccessToken()
  .then(setSentryUser)
  .catch(() => {})
