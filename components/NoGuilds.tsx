import { Linking, StyleSheet, Text, View } from 'react-native'

import { Button } from '@/components/ui/Button'
import { getDiscordClientId } from '@/lib/config'

const BOT_INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${getDiscordClientId()}&permissions=2048&scope=bot%20applications.commands`

type Props = {
  refreshing: boolean
  onRefresh: () => void
}

export function NoGuilds({ refreshing, onRefresh }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>No servers with GroceryBot found</Text>
      <Text style={styles.body}>
        Add GroceryBot to one of your Discord servers. If you already have, try
        refreshing.
      </Text>
      <Button title="Refresh" loading={refreshing} onPress={onRefresh} />
      <Button
        title="Add GroceryBot"
        variant="secondary"
        onPress={() => Linking.openURL(BOT_INVITE_URL)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginTop: 40,
    gap: 12,
  },
  title: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    color: '#94a3b8',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 8,
  },
})
