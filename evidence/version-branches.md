# Development branch history

The owner requested a distinct branch for each application version on December 13, 2026. Use dev/MAJOR.MINOR.PATCH-incomplete, including for patches. Start from the confirmed predecessor commit and make the version bump on the new branch. Keep both the previous branch and its PR. Do not repoint an existing branch or increment the version for documentation or CI retries.

| Application | Checkpoint | Purpose |
| --- | --- | --- |
| 0.1.0 | 317779f | Last 0.1.0 source in the legacy history |
| 0.1.1 | f3d836a | Last 0.1.1 source, preserved on dev/0.1.1-incomplete |
| 0.2.0 | 8b0116f | M1 closeout and starting point for dev/0.2.0-incomplete |
| 0.3.0 | 8b0116f | Starting point for parallel M2 development on dev/0.3.0-incomplete before its version bump |

The original dev/0.1.0-incomplete accumulated multiple versions before this decision. Its tip at the split was 8b0116f. Preserve historical commits and draft PR 1. The main branch remains unchanged.

The read-only shared checkout still reports 26923ac. The isolated checkout matched the remote 8b0116f tree. Offline npm ci --ignore-scripts installed 53 packages and npm run verify passed type checking, 33 Node tests, build and 14 Chromium scenarios before editing. The new recovery tests include a wrong patch branch with an identical tree. The same recovery implementation and version rule were coordinated with the M2 checkout. Application 0.2.0, spec 0.1.0 and project schema 1 are unchanged. No installation, engineering approval or release.

Local verification of the branch changes passed type checking, all 34 Node tests, the app build and 14 Chromium scenarios. Zero failures or skips. Verified that the separate 0.3.0 branch advanced to fd5aab0 with package version 0.3.0. Its source and draft PR are independent of this 0.2.0 checkpoint.
