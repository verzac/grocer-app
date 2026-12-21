<!--
AGENTS: how to use this template
- Title: semantic commit format, `type(optional-scope): summary`. Example: `feat: add new thingy to foo`.
  Types: feat, fix, refactor, perf, test, docs, build, ci, chore. Imperative, lowercase, no trailing period.
  With mixed changes, use the type of the most user-visible one (feat, then fix, then the rest).
- Keep every heading and its order. If a section does not apply, write "None" or "N/A" plus a short reason.
- Base answers on the full diff against `main`, not on the last commit. If you cannot determine an answer, write "Unknown" and what is needed to find out.
- Delete all HTML comments, this one included, before submitting.
-->

## Why

<!--
Bullet points. The problem or goal, and who has it. Do not describe the code here.
Use only reasons a human gave you or that are written down (issue, decision record, code comment). Do not infer the why from the diff.
If any of it is missing or unclear, ask the human before opening the PR. If nobody can answer, write "Unknown" and the open question.
Link the issue or the `docs/decisions/` record if there is one.
-->

-

## Changes

### New changes

<!--
Bullet points. Anything that changes behavior: features, bug fixes, changed copy, new API calls.
One behavior per bullet, described from the user's or caller's side. Name files only where it helps the reviewer.
-->

-

### Other changes

<!--
Bullet points. No intended behavior change: refactors, renames, tests, docs, tooling, dependency bumps.
If a refactor changes behavior, that part belongs in "New changes".
-->

-

## Safety and scope

<!--
Affected users: check for `Platform.OS` branches, `native/ios/`, and the Android autolinking excludes in `package.json`.
Shared JS affects both platforms. Also name narrower groups where relevant: tablets, demo accounts, offline users, users on older builds.
-->

- **Affected platforms:** <!-- Android only / iOS only / both / none (docs, CI, tests) -->
- **Affected users and flows:** <!-- e.g. "everyone on login", "iOS users who use Siri" -->
- **What breaks if this is wrong:** <!-- the worst realistic failure, e.g. "users are logged out", "cached groceries are lost" -->

**Rollback:**

<!--
Write only "N/A" if nothing in the PR is deployed: docs, tests, CI, or dev tooling that leaves the EAS fingerprint unchanged (see the deployment checklist).
Otherwise give the steps for this PR, not a generic "revert the PR". Facts to work from:
- JS-only change: revert on `main`. CI publishes the EAS Update to development and preview; production waits for manual approval.
- Native change (new build needed): EAS Update cannot remove native code. A full revert also restores the old fingerprint,
  so its update does not reach users on the new build. They need a JS-only fix that leaves the native inputs untouched, or another store release.
- State what a revert does not undo: migrated Secure Store or AsyncStorage data, keychain items, backend changes, issued tokens.
-->

-

**Kill switch / feature flag:**

<!--
Answer yes or no, and why.
- Yes: name it, where it is set, who it affects, and what users see while it is off.
- No: say why it is acceptable without one, e.g. "JS-only, a revert ships through EAS Update".
The app has no feature-flag system. The existing example is server-side: `DISABLE_INTENT_TOKENS` in grocer-discord-bot, for Siri.
Changes that need a new build and call the backend are the strongest candidates for one, because their rollback is slowest.
-->

-

## Deployment checklist

<!--
Answer every item with Yes or No plus a reason. Tick the box once the answer is filled in; a tick does not mean "Yes".

New build: needed when the EAS fingerprint changes. Compare the hashes on `main` and on this branch, running `pnpm install` after each checkout:
  pnpm exec expo-updates fingerprint:generate --platform ios
  pnpm exec expo-updates fingerprint:generate --platform android
Same hash: EAS Update delivers it. Different hash: that platform needs a new build, and existing builds do not receive the update.
Causes that are easy to miss: any edit to `scripts` in `package.json`, and Swift edits in `native/ios/`, which change the Android hash too.
Do not run EAS build, submit, or update commands unless explicitly asked.

User announcement: usually Yes for new features, changed or removed behavior, forced re-login, or a required app update. If Yes, include a 1-2 sentence draft in plain language.
-->

- [ ] **Needs a new build?** <!-- No / iOS / Android / both, and why -->
- [ ] **Needs a user announcement?** <!-- No, and why / Yes, with the draft text -->
- [ ] **Anything else before or after merge?** <!-- backend deployed first, Discord or EAS settings, secrets, store listing. "None" if nothing -->
