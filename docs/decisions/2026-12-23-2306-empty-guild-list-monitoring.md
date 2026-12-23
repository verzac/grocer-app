# Report empty server lists to Sentry

**Date:** 2026-12-23

## Context

Some Android users intermittently saw no servers and no error. That is consistent with `GET /guilds` returning `200` with an empty list. The likely cause is in the backend, but it is not confirmed. The app could not tell us how often this happens.

## Decision

- Both screens fetch servers through `hooks/data/useGuilds.ts`, which passes successful responses to `handleGuildsResponse` in `lib/guildsResponse.ts`. Failed requests, offline mode and background sync do not report.
- Send `Sentry.captureMessage('Guild list is empty')` at `warning` level. Nothing threw, so it is not an exception. The constant message groups events into one issue.
- Tag `had_guilds_before`. `true` means servers disappeared, which is suspicious. `false` may be someone who has not added the bot. `unknown` means there was no user ID or storage could not be read. It is a string because the SDK rewrites boolean tags to `True` and `False`.
- The tag comes from a per-user marker in AsyncStorage, set by the first non-empty response. The server cache cannot be used, because the first empty response overwrites it. The marker survives logout, because affected users often log in again.
- Send no guild IDs or names.
- Report once per run of empty responses. A non-empty response ends the run. So does a different Sentry user ID, which means token refreshes and logging back in to the same account do not report again.
- Show an empty state with Refresh and Add GroceryBot when the last successful response was empty, even if a later request fails. On the home screen, show it only when there are no groceries to show. Otherwise keep the list usable and add a notice.

## Consequences

- Expect some noise from users who have not added GroceryBot. The run is tracked in memory, so they report once per app launch. Filter on `had_guilds_before:true` first.
- The marker is only set from this version on. A user whose servers were already missing when they updated is tagged `false`.
- Sentry's default `Dedupe` integration drops a message identical to the previous error event in the same app process. A second run, or a second user, is therefore not sent unless another error event came in between. Event counts are a lower bound.
