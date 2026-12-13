# Resume 0.2.0 on dev/0.1.0-incomplete

M1 on a951032afa15e5290b4543796f4f5f43a098c2f9. FAS-334 and 337. The private Windows recovery clone matched the commit and tree. Added per-run test outcomes and UTC finish times to the generated dashboard. Missing results and different builds are labelled. See [recovery evidence](evidence/recovery.md). Both a951032 Windows runs passed 32 Node, 14 Edge and 16 retention cases plus installation. Local dashboard verification passed type checks, 33 Node tests, build and 14 Chromium scenarios at 15:40:23 UTC. Hosted dashboard verification pending.

Changed scripts/results.mjs, scripts/status.mjs, tests/repository.test.mjs, evidence/current.json, evidence/recovery.md, TASKS.md, HANDOFF.md, PROGRESS.md, REQUIREMENTS.md, STATUS.md, CHANGELOG.md, TESTING.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Check hosted Windows results for the dashboard changes. Verify the HTTPS office client on a separate authorized workstation with synthetic data. Preserve draft PR 1, the installed c6c2944 repair and all M1 gates.

Keep PR 1 in draft. Git metadata here is read-only at 26923ac. Compare normalized files to the actual remote head before reconciliation. Online GitHub access works through the connector. Never reset the checkout. The installed repair c6c2944 is still 0.1.1. Keep it in place. See evidence/m1.md for the 0.2.0 checkpoints and evidence/accounts.md for earlier results. Check KNOWN_ISSUES.md for outstanding gates. GitHub denied main protection. Independent security, professional and owner acceptance remain open.

For a connected recovery follow AGENTS.md. Inspect actual files before relying on the dashboard, preserve untracked work and check the branch tip and versions. npm ci --ignore-scripts and npm run verify are required. For disconnected recovery preserve commits offline and check ancestry on reconnection. Interrupted and disconnected probes are separate. See evidence/m1-review.md for the exact installer digest, test counts, remaining limits and independent recovery findings.
