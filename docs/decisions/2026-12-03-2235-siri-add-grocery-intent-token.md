# Siri add-grocery via intent token

**Date:** 2026-12-03

## Context

"Hey Siri, add to GroceryApp" should add a grocery item without opening the app, including while the phone is locked. The normal session cannot do that. The access JWT lasts 15 minutes, and `POST /auth/refresh` rotates the refresh token, so a Swift intent and the JS client refreshing the same token can log the user out.

The API now has `POST /auth/intent-token` (GroceryBot `5cd759e`). It mints one 30-day `gbi_` token per user, accepted only on `POST /groceries`. Login and logout revoke it. Minting returns 403 for demo accounts and while the server kill switch (`DISABLE_INTENT_TOKENS`) is on. While the kill switch is on, `POST /groceries` with an intent token returns 401.

## Decision

JS (`lib/voice-commands`) mints the token with the normal session and hands it to Swift. Swift stores it in its own keychain item (`net.grocerybot.voice`, `AfterFirstUnlockThisDeviceOnly`) and stores the token's expiry, the selected guild id and the API base URL in `UserDefaults`. The intent posts `{ item_desc }` to the default list of the selected server. Swift never reads the access or refresh tokens.

Re-mint once the stored token has 23 days or fewer left (about weekly). JS checks on cold launch, on every return to the foreground, when connectivity returns, and in the background sync task right after the server list loads (also when the user has no servers, and whether or not the grocery fetch succeeds). The check is best-effort: `ensureIntentToken` logs failures and never rejects, so it cannot fail the background task or skip its grocery fetch. In the foreground, JS sends the selected server to Swift before minting. A 403 blocks minting for 1 hour, kept short so Siri recovers soon after the kill switch is turned off; demo accounts retry about hourly, from the foreground and from the background task, because the app cannot reliably tell a demo session apart. Logout (`clearTokens`) and login (`startSession`) both call `clearVoiceCommands`, which deletes the native token, server and API URL, and the block. A mint still in flight when either happens is not stored locally, and it does not set the block. The server still applies it (it keeps only the last mint), so the next mint waits for it to settle before starting; otherwise the late one would revoke the token just stored. A small window remains if that request times out on the device but the server processes it later.

On a 401, Swift deletes the stored token only if it is still the one it sent, and Siri asks the user to open GroceryApp to reconnect. Later attempts find no token and say "Please open GroceryApp to set up Siri"; opening the app re-mints. If JS re-minted while the request was in flight (the mint revokes the old token) and has already stored the newer token, Swift keeps it and Siri asks the user to try again. If JS has not stored it yet, Siri says to reconnect, and the newer token lands moments later. The read and delete are not atomic, so a store that lands between them can still be deleted; the next foreground re-mints. While the kill switch is on, Siri also gets 401 and deletes the token; recovery needs the app to be opened after the switch is off.

App Shortcut phrases are compiled into the app. iOS registers them at install. The phrases have no parameters, so nothing needs re-indexing at runtime; `AppIntentsSetup` still calls `updateAppShortcutParameters()` on launch, as the `expo-app-intents` scaffold does. JS does not call `refreshShortcutsAsync()`.

Android: the JS paths are no-ops because the native modules are absent. `expo-app-intents` and its `@expo/ui` dependency are excluded from Android autolinking in `package.json`, so the Android binary does not include their native code. The `@expo/ui` JS is still in the Android bundle, because expo-router imports it optionally; on Android its native module is missing and expo-router ignores it. This costs bundle size only.

### Offline

There is no offline queue. If the device cannot reach the API (no connection, host or DNS unreachable), Siri says it could not reach GroceryBot (the API) and asks the user to try again; nothing is stored. If the request may have been sent (timeout, connection lost mid-request, or a 5xx such as a gateway timeout), Siri says it could not confirm the add and to check GroceryApp. Nothing is retried automatically, and offline mode stays read-only.

A queue replayed by JS was considered and dropped. Without an idempotency key on `POST /groceries` it can add duplicates when a replay times out, it retries requests that will never succeed (403, 400), and it can replay items under a different account after logout. Offline Siri adds are expected to be rare. If they turn out to matter, the follow-up is a native background `URLSession` upload, which iOS retries without the app being opened.

## Tradeoffs

- **One session:** the backend keeps one session per user. `POST /auth/token` deletes the user's other sessions and intent tokens. Signing in on another device signs this one out. Siri here answers "reconnect" once, deletes the revoked token, then says "Please open GroceryApp to set up Siri" until the user signs in here again.
- **Mint is not bound to the session:** the backend accepts a mint from any live session of the user. A device that was signed out by another device's login, opened within its 15-minute access-token window, can still mint and so revoke the other device's Siri token. Fixing that needs the backend to tie the mint to the requesting session.
- **Demo accounts:** Siri says "Please open GroceryApp to set up Siri", which cannot succeed. Hiding Siri for demo sessions needs a demo flag from the server.
- **No cooldown after other mint failures:** only a 403 sets the block. A 5xx or timeout leaves no trace, so every return to the foreground retries the mint (one request per app open) until it succeeds.
- **Fixed re-mint threshold:** the 23-day threshold assumes the server's 30-day `expires_in`. If the server ever returns 23 days or less, every check would re-mint, and each mint revokes the previous token.
- **Alternative app name:** `INAlternativeAppNames` in `app.config.ts` adds "GroceryBot", so "add to GroceryBot" also works. The item is added through GroceryApp to the GroceryBot backend, so either name is accurate.
- **Lost device:** the token works for whatever lifetime is left, and only for adding items. A new login revokes it, and so does a logout that reaches the server. An offline logout, or a failed `/auth/logout`, clears only the local copy; the server token stays valid until it expires or the next login.
- **Locked before first unlock since boot:** the keychain item cannot be read. Siri asks the user to unlock once.
- **Ship:** native code. The fingerprint runtime needs a new binary. EAS Update does not deliver this to older builds. `fingerprint.config.js` adds `native/ios/` to the fingerprint, because inline Swift modules are not hashed by default. `@expo/fingerprint` has no per-platform extra sources, so a Swift-only change in `native/ios/` also changes the Android runtime version and needs a new Android binary. Accepted: these changes are expected to be rare.

## Verification

`pnpm run typecheck` and `pnpm test`. Unit tests cover the JS side: minting rules and ordering (`lib/voice-commands/intentToken.test.ts`), the session counter (`lib/voice-commands/native.test.ts`), the Android path where the native module does not exist and every call is a no-op (both files), the background task's call order (`lib/background/groceryBackgroundSync.test.ts`) and the logout and login order (`lib/storage/secureTokens.test.ts`). Swift is not unit tested. On a dev-client build on a physical iPhone: add with the app killed, add with the phone locked, signed out, demo account, after switching server, after login on a second device, offline (expect the retry message and no later add), an empty item (Siri asks again), and after a Siri 401 resume the app from the background, then add again (expect success). On Android: the app launches, logs in and loads servers and groceries with no `###voice:` logs, and the build does not include `expo-app-intents` or `@expo/ui`.
