# Sentry for errors and tracing

**Date:** 2026-12-22

## Decision

- Use `@sentry/react-native`, initialised in `lib/sentry.ts`. `index.ts` imports it first so it also runs in background launches. Background sync catches its own errors, so its failures do not become Sentry issues; being offline would make them noisy.
- Events go to the `bens-org-my/grocery-app` project. The DSN is not a secret, so `app.config.ts` holds a default that `EXPO_PUBLIC_SENTRY_DSN` can override.
- Sample 10% of traces in production and 100% elsewhere, so preview builds are easy to check.
- Identify users on errors by Discord user ID only, as `docs/privacy-policy.md` states. It comes from the access token's `sub` claim, is set in `setTokens`, and is cleared in `clearTokens`.
- Keep `sendDefaultPii` off. This also keeps OAuth codes in callback URLs out of events.
- Remove the user and per-install IDs from traces, because the policy describes usage data as anonymous. Device model and OS stay, to compare performance across devices. The ID is removed rather than hashed, because Discord IDs are public and a hash could be matched back.
- Do not send logs. Console output still reaches Sentry as breadcrumbs on errors, so do not log guild IDs, item names or raw server responses.
- Turn off native iOS network breadcrumbs. They skip `beforeBreadcrumb`, and server icon URLs contain guild IDs.
- Drop touch breadcrumbs. They include accessibility labels and on-screen text, which contain grocery item names.
- Do not enable Session Replay. The privacy policy does not cover session recording.

## Consequences

- Native crash reporting needs a new store build. The new native module changes the fingerprint runtime version, so updates published from this code do not reach older builds.
- Release builds upload source maps and need `SENTRY_AUTH_TOKEN` in the matching EAS environment.
- EAS Updates need a separate source map upload after `eas update`.
