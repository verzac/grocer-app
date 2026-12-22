# Sentry for errors, tracing and logs

**Date:** 2026-12-22

## Decision

- Use `@sentry/react-native`, initialised in `lib/sentry.ts`. `index.ts` imports it first so background tasks are covered too.
- Events go to the `bens-org-my/grocery-app` project. The DSN is not a secret, so `app.config.ts` holds a default that `EXPO_PUBLIC_SENTRY_DSN` can override.
- Sample 100% of traces in development and 10% elsewhere.
- Identify users by Discord user ID only, as `docs/privacy-policy.md` states. It comes from the access token's `sub` claim, is set in `setTokens`, and is cleared in `clearTokens`.
- Keep `sendDefaultPii` off. This also keeps OAuth codes in callback URLs out of events.
- Drop touch breadcrumbs. They include accessibility labels and on-screen text, which contain grocery item names.
- Do not enable Session Replay. The privacy policy does not cover session recording.

## Consequences

- Native crash reporting needs a new store build. The new native module changes the fingerprint runtime version, so updates published from this code do not reach older builds.
- Release builds upload source maps and need `SENTRY_AUTH_TOKEN` in the matching EAS environment.
- EAS Updates need a separate source map upload after `eas update`.
