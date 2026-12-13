# Resume here � 0.1.1 � December 12, 2026

- 0.1.1 NEXT-01-06, base 26923ac, spec 0.1.0, schema 1 unchanged. Both Windows jobs 49037430058 and 49037433787 failed at step 12. Removed duplicated fixture code inside the icon expression in windows/verify-installer.ps1. Parser errors fell from eight to zero. npm ci hit EPERM, initial verification lacked tsc. Offline npm install restored tools. Type check, 21 tests and build passed. Browser retry encountered port 46218 in use. Hosted verification and installer digest pending. Local Git metadata read-only. Reconcile with remote before continuing to M1.

Owner paused to conserve credits. Resume on **dev/0.1.0-incomplete**, [draft PR #1](https://github.com/ccss5565/fire-alarm-design-studio/pull/1). Last application commit **e90fc18706c250e5d64ab256f8e171737ab06a1d**. Application 0.1.1, original specification 0.1.0, SQLite schema 1. Keep this batch at 0.1.1. Each new Known Issues batch increments PATCH once. **Always update CHANGELOG.md with every meaningful change**, for all development work.

## First action on return

1. Check the [Windows push job](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49037430058) and [PR job](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49037433787) for e90fc18. Both were running at the pause. Inspect any failures, especially the new default shortcut target, icon and removal checks. Keep fixes at 0.1.1.
2. After both pass, download the push job's unsigned-internal-windows-x64 artifact into artifacts/Windows-0.1.1. Verify Studio-0.1.1-unsigned-dev-x64.exe against its SHA-256 file and the job log. Record the exact build evidence and give the owner a local link. Do not install on the owner's machine. The original 0.1.0 installer is preserved under artifacts/Windows-0.1.0. The CI baseline from run 49031028276 has limited retention.
3. Update the draft PR description, CHANGELOG.md and the status records. Keep the PR in draft. No merge, release or production use. Remaining visual checks and engineering limits are in KNOWN_ISSUES.md and ENGINEERING.md. Then resume TASKS.md with the exclusive editor lease and a read-only second client.

## Work saved

All six feedback items have initial implementations. Setup has two scopes, two shortcut choices, embedded icons, selective retention and verified profile migration. Calibration uses PDF text or offline OCR, editable inches and separate details. Calculations is in both toolbars and uses manually entered data. Estimates require professional review.

At e90fc18 the local checks passed 21 Node tests, nine scenarios in both Edge and Chrome, runtime packaging and 16 synthetic retention combinations. The prior calibration build 6755548 passed both hosted jobs including a populated upgrade. The final installer is still unverified at this checkpoint.

Read AGENTS.md before resuming. Compare local and remote state and preserve edits. GitHub denied private server protection and rulesets. Main remains unchanged. Use only synthetic fixtures.
