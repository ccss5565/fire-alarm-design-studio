# Recovery point · 0.1.0 pre-production

Use dev/0.1.0-incomplete. Base main 43e7827. Specification 0268412. Last tested Windows application checkpoint d881469, followed by evidence and a sample isolation test. Application and spec both start at 0.1.0. SQLite schema 1 initializes new stores and has no upgrade path. No catalog or rule editions are active.

Read AGENTS.md and the listed baseline records. Compare the private remote tip with the local checkout, preserve surviving edits, then run npm ci --ignore-scripts and npm run verify. See [baseline evidence](evidence/0.1.0.md). If offline preserve local commits and compare remote hashes when reconnected. If interrupted, reconcile actual code, branch and tests before trusting STATUS.md. The isolated clone passed. A fresh independent operator and interruption drill remain outstanding.

Next implement an exclusive local project editing lease with read-only second open, disconnect recovery, expiry, guarded saves and competing-client tests. Preserve the current revision conflict check. Add private server identity boundaries before any network deployment. Never expose the development API. Do not merge until private branch protection, review and checks are resolved. Keep the installer for the exact baseline. No release has been approved.

The first PR run at 163014d exposed an asynchronous test race. Fetch the latest remote checkpoint and check both Windows jobs before editing. The fix changes test synchronization only. Baseline installer and schema are unchanged.

## 0.1.1 patch in progress

The current work follows the six items in KNOWN_ISSUES.md. At the Windows checkpoint, rerun the complete baseline and check the hosted installer job. Next implement calibration and calculation workflows. Keep version 0.1.1 across the batch. Always update the changelog. No production authorization.
