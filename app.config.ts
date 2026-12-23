import type { ExpoConfig } from 'expo/config'

const EAS_PROJECT_ID = '16bf991e-d6e0-45c7-b22a-c2630c2052be'

const config: ExpoConfig = {
  name: 'GroceryApp',
  slug: 'grocery-app',
  version: '1.5.0',
  runtimeVersion: {
    policy: 'fingerprint',
  },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
  },
  orientation: 'portrait',
  icon: './assets/grocerybot.png',
  userInterfaceStyle: 'automatic',
  scheme: 'groceryapp',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'net.grocerybot.app',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      INAlternativeAppNames: [{ INAlternativeAppName: 'GroceryBot' }],
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/grocerybot.png',
      backgroundColor: '#0f172a',
    },
    predictiveBackGestureEnabled: false,
    package: 'net.grocerybot.app',
    intentFilters: [
      {
        action: 'VIEW',
        data: [
          {
            scheme: 'groceryapp',
            host: 'auth',
            pathPrefix: '/callback',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    favicon: './assets/grocerybot.png',
    bundler: 'metro',
    output: 'single',
  },
  plugins: [
    'expo-dev-client',
    'expo-router',
    'expo-secure-store',
    '@react-native-async-storage/expo-with-async-storage',
    'expo-updates',
    'expo-background-task',
    'expo-status-bar',
    'expo-web-browser',
    [
      '@sentry/react-native/expo',
      {
        url: 'https://sentry.io/',
        organization: 'bens-org-my',
        project: 'grocery-app',
      },
    ],
    ['expo-app-intents', { directory: 'native/ios' }],
    [
      'expo-splash-screen',
      {
        image: './assets/grocerybot.png',
        resizeMode: 'contain',
        backgroundColor: '#0f172a',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    inlineModules: {
      watchedDirectories: ['native/ios'],
    },
  },
  extra: {
    apiBaseUrl:
      process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.grocerybot.net',
    discordClientId: '815120759680532510',
    oauthRedirectUri: 'groceryapp://auth/callback',
    // A DSN is not a secret: it only allows sending events.
    sentryDsn:
      process.env.EXPO_PUBLIC_SENTRY_DSN ??
      'https://e398524b1881f1c822515497deff05ef@o1250135.ingest.us.sentry.io/4512644669571072',
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
}

export default config
