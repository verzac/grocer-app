import * as Sentry from '@sentry/react-native'
import * as Updates from 'expo-updates'

import { getSentryDsn } from '@/lib/config'
import { anonymizeTransaction, dropTouchBreadcrumb } from '@/lib/sentryPrivacy'
import { setSentryUser } from '@/lib/sentryUser'
import { getAccessToken } from '@/lib/storage/secureTokens'

function initSentry() {
  const environment = __DEV__ ? 'development' : Updates.channel || 'production'

  Sentry.init({
    dsn: getSentryDsn(),
    environment,
    // Also keeps OAuth codes in callback URLs out of events.
    sendDefaultPii: false,
    tracesSampleRate: environment === 'production' ? 0.1 : 1.0,
    // The GroceryBot API does not read Sentry trace headers.
    tracePropagationTargets: [],
    integrations: [
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: true }),
    ],
    beforeBreadcrumb: dropTouchBreadcrumb,
    beforeSendTransaction: anonymizeTransaction,
    // Native breadcrumbs skip `beforeBreadcrumb`, and server icon URLs contain guild IDs.
    enableNetworkBreadcrumbs: false,
  })

  // Restore the user from the saved session after an app restart.
  void getAccessToken()
    .then(setSentryUser)
    .catch(() => {})
}

// Called here, not in `index.ts`, where it would only run after every import has loaded.
initSentry()
