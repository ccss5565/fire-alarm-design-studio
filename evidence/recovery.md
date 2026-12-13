# M1 recovery and verification

December 13, 2026. Branch dev/0.1.0-incomplete, base e8e2a7aa82e54a3bd04d262f05eae65202a49ecc. Application 0.2.0, specification 0.1.0, project schema 1. No migration. See [prior review](m1-review.md) for the last installer checks. This exercise used synthetic data only.

## Startup and recovery

- The shared checkout at 26923ac has read-only Git metadata. Fetch could not write FETCH_HEAD and the shell could not resolve github.com for a new clone. GitHub reported the private development branch 15 commits ahead, with 71 changed paths. PR 1 was open in draft.
- Compared all 43 modified, 28 untracked and 46 unchanged paths to the GitHub tree, normalizing line endings and preserving the executable hook. A separate shallow reconstruction matched the exact remote commit and tree 312d22c0ea695fb812caf3c0439dc4749bcd5b21. Git fsck passed. This proves source parity only. A fresh maintainer independently identified main enforcement, a network clone and a separate office workstation as outstanding.
- GitHub returned protected=false on main despite listing Windows verification for non-admins. The rulesets API returned 403 requiring a different entitlement for private repositories. The protection endpoint denied the integration and the settings page was unavailable for confirming the review count. Keep the repo private. No plan, ownership, account or rule changes.

## Local baseline

The default offline cache lacked zod. Using the populated npm cache, npm ci --ignore-scripts installed 53 packages. The first build lacked a Git HEAD. With the verified source SHA, npm run verify passed type checking, 30 Node tests and build. All 14 Edge attempts failed before the scenarios ran. A direct Edge launch probe timed out. Chromium 149 on another loopback port passed 13 and failed the OCR check. Both runners stalled during teardown and were stopped after the last case.

## Changes

FAS-328 and 337. Check a fresh branch against independently obtained commit and tree IDs, the tracking tip, staged tree, Git object integrity and clean status including untracked files. Disposable repositories separately exercise interruption and a failed fetch with a retained local commit. The latter checks ancestry against the last known remote tip. It does not simulate a successful network push. The actual private push is checked separately.

The test server now starts on an OS-assigned loopback port and closes in Playwright teardown. The OCR assertion compares the actual origin. Local Chromium 149.0.7827.55 passed all 14 browser tests including the scan, and both disposable Git tests passed. Pending combined hosted verification. No separate office workstation, independent security review, operational approval or release.

At 15:37:22 UTC npm run verify passed type checking, 32 Node tests, production bundle generation and 14 Chromium scenarios with 0 failures, 0 skipped and 0 not run in those suites. The Edge and installer jobs require separate hosted evidence.
