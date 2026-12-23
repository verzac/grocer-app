# Report empty server lists to Sentry

**Date:** 2026-12-23

## Context

Some Android users intermittently saw no servers and no error. That is consistent with `GET /guilds` returning `200` with an empty list. The likely cause is in the backend, but it is not confirmed. The app could not tell us how often this happens.

## Decision

- Both screens that fetch servers pass successful responses to `handleGuildsResponse` in `lib/guildsResponse.ts`. Failed requests, offline mode and background sync do not report.
- Send `Sentry.captureMessage('Guild list is empty')` at `warning` level. Nothing threw, so it is not an exception. The constant message groups events into one issue.
- Tag `had_cached_guilds`, read before the response overwrites the cache. `true` means servers disappeared, which is suspicious. `false` may be someone who has not added the bot. `unknown` means the cache could not be read.
- Send no guild IDs or names.
- Report once per run of empty responses. A non-empty response ends the run. So does a different Sentry user ID, which means token refreshes and logging back in to the same account do not report again.
- Show an empty state with Refresh and Add GroceryBot, only after a successful empty response while online.

## Consequences

- Expect some noise from users who have not added GroceryBot. The run is tracked in memory, so they report once per app launch. Filter on `had_cached_guilds:true` first.
- `had_cached_guilds` is a hint, not proof:
  - Logout keeps the server cache, so `true` can come from a previous account on the same device.
  - Background sync also writes the cache. If it saves an empty list first, the app later reports `false` although servers disappeared.
- Sentry's default `Dedupe` integration drops a message identical to the previous error event in the same app process. A second run, or a second user, is therefore not sent unless another error event came in between. Event counts are a lower bound.
