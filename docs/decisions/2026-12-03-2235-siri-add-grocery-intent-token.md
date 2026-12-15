# Siri add-grocery via intent token

**Date:** 2026-12-03

## Context

"Hey Siri, add to GroceryApp" should add a grocery item without opening the app, including while the phone is locked. The normal session cannot do that. The access JWT lasts 15 minutes, and `POST /auth/refresh` rotates the refresh token, so a Swift intent and the JS client refreshing the same token can log the user out.

The API now has `POST /auth/intent-token` (GroceryBot `5cd759e`). It mints one 30-day `gbi_` token per user, accepted only on `POST /groceries`. Login and logout revoke it. Demo accounts and the server kill switch get 403.

## Decision

JS (`lib/voice-commands`) mints the token with the normal session and hands it to Swift. Swift stores it in its own keychain item (`net.grocerybot.voice`, `AfterFirstUnlockThisDeviceOnly`) and stores the selected guild id and API base URL in `UserDefaults`. The intent posts `{ item_desc }` to the default list of the selected server. Swift never reads the access or refresh tokens.

Re-mint while the stored token has fewer than 23 days left (about weekly), on launch and after a successful background grocery sync. A 403 blocks minting for 24 hours. Logout (`clearTokens`) deletes the native token and that block.

App Shortcut phrases are compiled into the app. iOS registers them at install. JS calls `refreshShortcutsAsync()` once per app version. Android is a no-op: `expo-app-intents` is unavailable there, and the native module is missing.

### Offline

There is no offline queue. If the device cannot reach the API (no connection, host or DNS unreachable), Siri says it could not reach GroceryApp and asks the user to try again; nothing is stored. If the request may have been sent (timeout, connection lost mid-request), Siri says it could not confirm the add and to check GroceryApp; it is not retried. Siri therefore never adds an item twice, and offline mode stays read-only.

A queue replayed by JS was considered and dropped. Without an idempotency key on `POST /groceries` it can add duplicates when a replay times out, it retries requests that will never succeed (403, 400), and it can replay items under a different account after logout. Offline Siri adds are expected to be rare. If they turn out to matter, the follow-up is a native background `URLSession` upload, which iOS retries without the app being opened.

## Tradeoffs

- **One device:** minting replaces the user's only intent token. Signing in on a second device makes Siri on the first device fail with 401 until that device opens the app and mints again. Every later mint (about weekly, or after a 401) revokes the other device's token in the same way, so with two devices Siri usually works on only one. Accepted for now.
- **Lost device:** the token works for whatever lifetime is left, and only for adding items. Logout or a new login revokes it.
- **Locked before first unlock since boot:** the keychain item cannot be read. Siri asks the user to unlock once.
- **Ship:** native code. The fingerprint runtime needs a new binary. EAS Update does not deliver this to older builds. `fingerprint.config.js` adds `app-intents/` to the fingerprint, because inline Swift modules are not hashed by default.

## Verification

`pnpm run typecheck`. On a dev-client build on a physical iPhone: add with the app killed, add with the phone locked, signed out, demo account, after switching server, after login on a second device, and offline (expect the retry message and no later add). Confirm an Android build is unchanged.
