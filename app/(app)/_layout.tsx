import { Stack } from 'expo-router'

import { useVoiceCommandsSync } from '@/hooks/data/useVoiceCommandsSync'

export default function AppGroupLayout() {
  useVoiceCommandsSync()

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1e293b' },
        headerTintColor: '#f8fafc',
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: '#0f172a' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="index"
        options={{ headerShown: false, title: 'Home' }}
      />
      <Stack.Screen
        name="guilds"
        options={{ title: 'Servers', headerBackTitle: 'Back' }}
      />
    </Stack>
  )
}
