# Resume 0.2.0 on dev/0.1.0-incomplete

M1 recovery on e8e2a7aa82e54a3bd04d262f05eae65202a49ecc, December 13, 2026. FAS-098, 113, 328 and 337. A fresh maintainer confirmed the same M1 priorities. Recovered all 117 files and the original Git tree. Added separate interrupted and offline tests, a commit and tree check, and an isolated browser service. Local Chromium passed all 14 cases after fixing the OCR origin check. Hosted clone and Windows checks pending. See [recovery evidence](evidence/recovery.md).

Changed .github/workflows/verify.yml, playwright.config.ts, scripts/check-recovery.mjs, tests/accounts.spec.ts, tests/browserSetup.ts, tests/import.spec.ts, tests/recovery.test.mjs, tests/signedIn.ts, AGENTS.md, CHANGELOG.md, HANDOFF.md, PROGRESS.md, TASKS.md, TESTING.md, KNOWN_ISSUES.md, evidence/recovery.md, evidence/current.json, STATUS.md, REQUIREMENTS.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Confirm the hosted recovery clone and both Windows jobs. Verify the office client on a separate authorized workstation with synthetic data. Preserve draft PR 1 and installed c6c2944. Keep M2 behind M1.

Keep PR 1 in draft. Git metadata here is read-only at 26923ac. Compare normalized files to the actual remote head before reconciliation. Online GitHub access works through the connector. Never reset the checkout. The installed repair c6c2944 is still 0.1.1. Keep it in place. See evidence/m1.md for the 0.2.0 checkpoints and evidence/accounts.md for earlier results. Check KNOWN_ISSUES.md for outstanding gates. GitHub denied main protection. Independent security, professional and owner acceptance remain open.

For a connected recovery follow AGENTS.md. Inspect actual files before relying on the dashboard, preserve untracked work and check the branch tip and versions. npm ci --ignore-scripts and npm run verify are required. For disconnected recovery preserve commits offline and check ancestry on reconnection. Interrupted and disconnected probes are separate. See evidence/m1-review.md for the exact installer digest, test counts, remaining limits and independent recovery findings.
