# Resume 0.2.0 on dev/0.2.0-incomplete

Version branches on 8b0116f74693ea261996bd5427f3c344da5a62b8, December 13, 2026. FAS-097, 098, 311, 328 and 337. Milestone 1 now has dev/0.2.0-incomplete. Use a separate branch for every version, including patches. The hosted clone follows the push ref and verifies the application version. The matching fixture and patch mismatch test passed locally. See [version evidence](evidence/version-branches.md).

Changed .github/workflows/verify.yml, AGENTS.md, RELEASE.md, scripts/check-recovery.mjs, tests/recovery.test.mjs, CHANGELOG.md, PROGRESS.md, HANDOFF.md, TASKS.md, evidence/version-branches.md, evidence/current.json, STATUS.md, REQUIREMENTS.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Continue Milestone 2 only on dev/0.3.0-incomplete. Preserve this 0.2.0 branch and draft PR 1. Check the latest matching remote tip before resuming. Keep the separate workstation test pending for release.

Keep PR 1 in draft. Git metadata here is read-only at 26923ac. Compare normalized files to the actual remote head before reconciliation. Online GitHub access works through the connector. Never reset the checkout. The installed repair c6c2944 is still 0.1.1. Keep it in place. See evidence/m1.md for the 0.2.0 checkpoints and evidence/accounts.md for earlier results. Check KNOWN_ISSUES.md for outstanding gates. Apply ADR 005. No GitHub plan change or branch protection setup needed. Independent security, professional and owner acceptance remain open.

For a connected recovery follow AGENTS.md. Inspect actual files before relying on the dashboard, preserve untracked work and check the branch tip and versions. npm ci --ignore-scripts and npm run verify are required. For disconnected recovery preserve commits offline and check ancestry on reconnection. Interrupted and disconnected probes are separate. See evidence/recovery.md for the latest verification. The historical installer hash in evidence/m1-review.md applies only to e56de7d.
