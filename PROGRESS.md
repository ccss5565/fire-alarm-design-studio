# Milestones

M1 local accounts on 3f6adb4 (FAS-022, 226, 254). Added first-administrator enrollment, Argon2id sign-in, per-account preferences, Manager and User grants, service checks for creation, edits and leases, logout and expiration. Local 24 Node tests, build, packaged restart and 16 retention cases passed. Edge launch failed locally. Hosted checks pending. See evidence/accounts.md for changes and limits. No project schema migration.

Owner confirmation on bf83e6f. Updated the changelog, handoff, progress, tasks, known issues, status and evidence. All 23 Node tests passed. No code, version or migration changes.

Build c6c2944 passed Windows push 49061704280 and PR 49061707917. All 23 Node tests, 11 browser scenarios and 16 retention combinations passed, including editor handover and reload. Silent setup passed both scopes, populated upgrade, shortcut checks, Program Files reinstall and removal. Local ZIP, EXE and checksum file matched. The owner confirmed the interactive repair worked on December 12, 2026. Recent project access and interactive uninstall retention remain unconfirmed. See evidence/setup-repair.md. Documentation checkpoint on c6c2944 updates CHANGELOG, HANDOFF, PROGRESS, TASKS, STATUS, KNOWN_ISSUES and evidence. No project migration or release.

- At 9b399db the sheet fix passed, but runs 49061423117 and 49061426629 still blocked editing on reload. Added atomic rotation of a retired editor ID in server/api.ts, server/leases.ts and src/useEditorLease.ts. API.md and both lease tests cover missing or delayed unload delivery. Local 23 tests pass. Hosted checks pending. No migration.

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer. See evidence/setup-repair.md.

M1 FAS-022 and FAS-226 on e95da7e. Added one local editor per project, read-only viewing, renewal, expiry, retry and backup after interrupted access. The verified 183a863 installer predates this change. See [lease checks](evidence/leases.md) for the file list, scope and remaining checks.

- Windows 0.1.1 at 183a863b55751343406e670f2aee1ddb81736e13 passed push 49059637166 and PR 49059640306. Push passed 21 Node tests, nine browser scenarios, both scopes, four shortcut choices, populated upgrade, reinstall and uninstall. Local Edge launch failed and Chrome timed out. See evidence/installer-retry.md. Verified the downloaded 0.1.1 ZIP against GitHub, then matched the installer SHA-256 to both the sidecar and Windows job log. No local installation. See [build evidence](evidence/installer-retry.md). Base cde4245. Compared all seven working files with the remote using normalized line endings. Updated CHANGELOG, HANDOFF, PROGRESS, TASKS, STATUS and evidence. An isolated offline npm ci succeeded but its copy lacked Git metadata. The workspace passed type checking, 21 Node tests and build. Browser startup hit port 46218 already in use. No migration.

- Earlier attempt at 0.1.1 NEXT-01–06, base 26923ac, spec 0.1.0, schema 1 unchanged. Both Windows jobs 49037430058 and 49037433787 failed at step 12. Removed duplicated fixture code inside the icon expression in windows/verify-installer.ps1. Parser errors fell from eight to zero. npm ci hit EPERM, initial verification lacked tsc. Offline npm install restored tools. Type check, 21 tests and build passed. Browser retry encountered port 46218 in use. Hosted verification and installer digest pending. Local Git metadata read-only. Reconcile with remote before continuing to M1.

2026-12-12. main started at 43e7827 with only README. Uploaded MASTER_PROMPT.md as 0268412 and matched its Git blob to the supplied file. No pre-existing application tests. M1 setup adds root documents, .github, .githooks, npm configuration, scripts/status.mjs, evidence and repository tests. The initial empty-matrix test failed as expected. Branch protection remains blocked by plan eligibility. See STATUS.md.

Setup checkpoint 095c94c passed [Windows verification](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49029320042). Added shared/design.ts, server and tests/projects.test.mjs. Five new tests initially failed against missing behavior. After implementation npm test passed 8/8 and TypeScript passed. Source and revision storage remain local only.

Browser checkpoint after b66796d. Added src, public, Vite, shell cache and Playwright tests. Fixed a visible backup picker and narrow-screen palette discovered during screenshot review. Edge workflow, backup reimport, SVG warning and disconnected shell checks passed. No installation or engineering claims.

M2 import increment follows aebbf75, which passed Windows CI. Added importPlan.ts, dxf.worker.ts, editor flow and import tests. Chrome passed npm run verify (8 Node and 4 browser tests). Edge passed the focused import test.

Windows packaging follows 54c8060. That import checkpoint passed [Windows CI](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49030773935). Corrected a Windows compiler input path. Locally compiled Studio.exe and verified the bundled backend, asset response, data persistence and clean shutdown. Installer CI pending.

2026-12-12. Installer job passed for d881469. Matched SHA-256 after download, verified fresh clone and manual launch, then added sample isolation test and retained screenshots. [Build record](evidence/0.1.0.md). Branch remains unmerged. Next step is in HANDOFF.md.

2026-12-12. Push verification for 163014d passed but [the PR run](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49031587988) observed zero devices before the sample loaded. The follow-up waits for the rendered sample, edit count and project URL. Both hosted checks must pass on the correction. No release or application change.

2026-12-12. Started the 0.1.1 Known Issues batch at 317779f. Original verification passed 8 Node and 5 browser tests. The owner requested one PATCH increment per batch and continuous changelog updates. See CHANGELOG.md for work in progress.

Windows checkpoint 7ee9af7 passed 12 Node checks, 5 Edge scenarios, local packaging and all 16 retention cases. CI compiled both installers, but the new version exited before upgrade verification. Added setup diagnostic logs for a hosted rerun. Calibration work remains in progress locally.

Both [push](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49036152878) and [PR](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49036157953) jobs passed at 06f65d8, including the populated 0.1.0 installer upgrade. NEXT-05 adds shared/scales.ts, Calibration.tsx, import and editor changes, local OCR assets and focused tests. The scan recognized the expected ratio. A duplicate text match in the test was resolved by selecting the actual button. New project fields are optional in schema 1. Keep pre-upgrade originals for use in older builds.

2026-12-12. The calibration checkpoint 6755548 passed [push](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49036763438) and [PR](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49036769082) checks. NEXT-06 adds shared/electrical.ts, src/Calculations.tsx and tests/electrical.test.mjs and worksheet.spec.ts. A missing synthetic fixture angle and floating-point subtraction residuals surfaced in tests. The fixture now includes the angle and electrical arithmetic uses decimal.js. Two browser scenarios passed locally. Test installer shortcut icon locations and removal on hosted Windows. No schema number change or release.

Owner pause after e90fc18, pushed and confirmed. Local verification passed in Edge and Chrome. See [HANDOFF.md](HANDOFF.md) for the hosted verification jobs and artifact steps. No additional version change.
