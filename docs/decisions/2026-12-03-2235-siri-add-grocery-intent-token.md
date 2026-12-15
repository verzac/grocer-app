# Siri add-grocery via intent token

**Date:** 2026-12-03

## Context

"Hey Siri, add to GroceryApp" should add a grocery item without opening the app, including while the phone is locked. The normal session cannot do that. The access JWT lasts 15 minutes, and `POST /auth/refresh` rotates the refresh token, so a Swift intent and the JS client refreshing the same token can log the user out.

The API now has `POST /auth/intent-token` (GroceryBot `5cd759e`). It mints one 30-day `gbi_` token per user, accepted only on `POST /groceries`. Login and logout revoke it. Demo accounts and the server kill switch get 403.

## Decision

JS (`lib/voice-commands`) mints the token with the normal session and hands it to Swift. Swift stores it in its own keychain item (`net.grocerybot.voice`, `AfterFirstUnlockThisDeviceOnly`) and stores the selected guild id and API base URL in `UserDefaults`. The intent posts `{ item_desc }` to the default list of the selected server. Swift never reads the access or refresh tokens.

Re-mint while the stored token has fewer than 23 days left (about weekly), on launch and after a successful background grocery sync. A 403 blocks minting for 24 hours. Logout (`clearTokens`) deletes the native token and that block.

App Shortcut phrases are compiled into the app. iOS registers them at install. JS calls `refreshShortcutsAsync()` once per app version. Android is a no-op: `expo-app-intents` is unavailable there, and the native module is missing.

### Offline queue

If the request fails before any response because the device is offline, Swift does not claim success. It records an `addGrocery` invocation and tells the user it will be added the next time GroceryApp is opened. `useVoiceCommandQueue` applies those only while online, through `createGrocery`, then removes them. Handled invocation ids are kept in AsyncStorage so a replay does not add the item twice. A timeout is not queued: the request may already have reached the server. This is the queued-write path, and it is the only write that happens while offline.

## Tradeoffs

- **One device:** minting replaces the user's only intent token. Signing in on a second device makes Siri on the first device fail with 401 until that device opens the app and mints again.
- **Lost device:** the token works for whatever lifetime is left, and only for adding items. Logout or a new login revokes it.
- **Locked before first unlock since boot:** the keychain item cannot be read. Siri asks the user to unlock once.
- **Ship:** native code. The fingerprint runtime needs a new binary. EAS Update does not deliver this to older builds.

## Verification

`pnpm run typecheck`. On a dev-client build on a physical iPhone: add with the app killed, add with the phone locked, signed out, demo account, after switching server, after login on a second device, and offline. Confirm an Android build is unchanged.
