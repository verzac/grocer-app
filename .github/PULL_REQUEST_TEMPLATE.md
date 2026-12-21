<!--
Hello! These notes are for whoever writes the PR, human or agent. They are hidden once the PR is posted, so you can leave them in.

Title: use the semantic commit format, `type(optional-scope): summary`. Example: `feat: add new thingy to foo`
Types: feat, fix, refactor, perf, test, docs, build, ci, chore. If several fit, pick the one users notice most.

Short answers are fine. If a section doesn't apply, write "None" or "N/A" and a few words on why. If you don't know, say so.
Describe the whole PR, not only the last commit.
-->

## Why

<!--
Use bullet points. What problem does this solve, or what is it for? Who has that problem? Link the issue or `docs/decisions/` record if there is one.

Agents: use reasons someone gave you or wrote down, and don't guess them from the diff.
If the why is missing or unclear, ask before opening the PR. If nobody can answer, write "Unknown" and the open question.
-->

-

## Changes

### New changes

<!-- Use bullet points. What behaves differently now? Features, bug fixes, changed wording, new API calls. One per bullet, as a user would notice it. -->

-

### Other changes

<!--
Use bullet points. What changed without affecting behavior? Refactors, renames, tests, docs, tooling, dependency bumps.
If a refactor changes behavior, put that part under "New changes".
-->

-

## Safety and scope

<!--
Who could notice this change? Shared JS affects both Android and iOS.
To check for platform-specific code, look for `Platform.OS`, `native/ios/`, and the Android autolinking excludes in `package.json`.
Mention smaller groups too if they matter: tablets, demo accounts, offline users, people on older builds.
-->

- **Affected platforms:** <!-- Android / iOS / both / none -->
- **Affected users and flows:** <!-- e.g. "everyone on login", "iOS users who use Siri" -->
- **What breaks if this is wrong:** <!-- the worst realistic outcome, e.g. "users are logged out" -->

**Rollback:**

<!--
If this breaks in production, how do we undo it?

Not deployed (docs, tests, CI, or dev tooling that leaves the EAS fingerprint unchanged): just write "N/A".
JS only: revert on `main`. CI publishes the update to development and preview, and production waits for manual approval.
Native code: a revert is not enough. It restores the old fingerprint, so the update won't reach people already on the new build.
They need a JS-only fix that leaves the native code alone, or another store release.

Also mention anything a revert won't undo, such as migrated storage, keychain items, issued tokens, or backend changes.
-->

-

**Kill switch / feature flag:**

<!--
Can we turn this off without shipping a new version? Say why or why not.
If yes: what is it called, where is it set, and what do users see when it's off?
If no: why is that OK? For example, "JS only, so a revert ships through EAS Update".

The app has no feature-flag system of its own. For a server-side example, see `DISABLE_INTENT_TOKENS` in grocer-discord-bot (used for Siri).
Consider one if the change needs a new build and calls the backend, since those take longest to roll back.
-->

-

## Deployment checklist

<!--
Write Yes or No and a short reason, then tick the box to show you've checked it. A tick doesn't mean "Yes".

New build: needed if the EAS fingerprint changes. Run these on `main` and on your branch (with `pnpm install` after each checkout) and compare the hashes:
  pnpm exec expo-updates fingerprint:generate --platform ios
  pnpm exec expo-updates fingerprint:generate --platform android
Same hash: EAS Update can deliver it. Different hash: that platform needs a new build.
Two surprises: editing `scripts` in `package.json` changes the hash, and Swift edits in `native/ios/` change the Android hash too.

User announcement: usually Yes for new features, changed or removed behavior, having to log in again, or a required app update.
If Yes, add a sentence or two we could post.

Agents: don't run EAS build, submit, or update commands unless asked to.
-->

- [ ] **Needs a new build?** <!-- No / iOS / Android / both, and why -->
- [ ] **Needs a user announcement?** <!-- No, and why / Yes, with draft text -->
- [ ] **Anything else to do before or after merge?** <!-- e.g. deploy the backend first, change Discord or EAS settings, add secrets -->
