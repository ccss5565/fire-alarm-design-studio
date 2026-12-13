# Resume 0.2.0 on dev/0.2.0-incomplete

Milestone promotion on 1e41fd21e3d3c823bf731928302263f5ecf50acb, December 13, 2026. FAS-098, 311 and 325. Merge each completed milestone into main and retain all previous version branches. M1 candidate is PR 3. M2 remains separate on dev/0.3.0-incomplete. Local 0.2.0 checks passed 34 Node and 14 Chromium tests. See [version history](evidence/version-branches.md).

Changed AGENTS.md, RELEASE.md, DECISIONS.md, CHANGELOG.md, PROGRESS.md, HANDOFF.md, TASKS.md, evidence/version-branches.md, evidence/current.json, STATUS.md, REQUIREMENTS.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Confirm the M1 merge via PR 3. Continue M2 on its own 0.3.0 branch. Reconcile with main before its review. Keep the separate office workstation test pending for release.

Git metadata here is read-only at 26923ac. Compare normalized files to the actual remote head before reconciliation. Online GitHub access works through the connector. Never reset the checkout. The installed repair c6c2944 is still 0.1.1. Keep it in place. See evidence/m1.md for the 0.2.0 checkpoints and evidence/accounts.md for earlier results. Check KNOWN_ISSUES.md for outstanding gates. Apply ADR 005. No GitHub plan change or branch protection setup needed. Independent security, professional and owner acceptance remain open.

For a connected recovery follow AGENTS.md. Inspect actual files before relying on the dashboard, preserve untracked work and check the branch tip and versions. npm ci --ignore-scripts and npm run verify are required. For disconnected recovery preserve commits offline and check ancestry on reconnection. Interrupted and disconnected probes are separate. See evidence/recovery.md for the latest verification. The historical installer hash in evidence/m1-review.md applies only to e56de7d.
