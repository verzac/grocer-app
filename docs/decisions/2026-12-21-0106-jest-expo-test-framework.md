# Jest with jest-expo for unit tests

**Date:** 2026-12-21

## Context

The repository had no automated tests; `pnpm test` echoed a placeholder, so the CI `Test` step always passed. Logic such as the API retry policy (`lib/api/timedFetch.ts`) had no regression coverage.

## Decision

- Use Jest with the `jest-expo` preset (`"jest": { "preset": "jest-expo" }` in `package.json`). Versions are SDK-matched via `expo install` (`jest-expo` 58.x, `jest` 30.x).
- Co-locate tests as `*.test.ts(x)` next to the code under test.
- Import test APIs from `@jest/globals` instead of installing `@types/jest`. TypeScript 6 defaults `compilerOptions.types` to `[]`, so ambient `@types/jest` globals are not loaded. Adding `"types": ["jest"]` to `tsconfig.json` would make `it`/`expect`/`jest` type-valid in app code too, where they do not exist at runtime.
- `@/` imports resolve through `babel-preset-expo`'s tsconfig `paths` support; no `moduleNameMapper` is needed.

## Alternatives

- **Vitest:** faster and native ESM/TS, but importing `react-native` or `expo-*` modules requires custom transforms and mocks. `jest-expo` provides those, which keeps hook and component tests possible later.

## Tradeoffs

- `jest.fn()` from `@jest/globals` is strictly typed; mocks need an explicit signature (`jest.fn<() => Promise<string>>()`).
- Each test file needs an import line for test APIs.

## CI

No workflow change: `.github/workflows/ci.yml` already runs `pnpm test`, which now runs Jest. A failing test now blocks the EAS Update jobs.

## Verification

`pnpm test`, `pnpm run typecheck`. Changing `status >= 500` to `status > 500` in `shouldRetryHttpForGet` fails the sample test.
