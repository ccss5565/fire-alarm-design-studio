# Milestones

## 0.3.1 Known Issues

December 13, 2026. Created dev/0.3.1-incomplete at verified parent ffef781e4ee58eb3cb74bd15fcfcb0f2afc6830b. Application 0.3.1, specification 0.1.0, schema 1. No migration, owner-PC installation, merge or release.

NEXT-07 logged from owner testing. The one-time administrator setup code is rendered in a non-selectable Windows launcher label. Recorded expected selectable/copyable presentation, keyboard and button copying, paste into first-run setup, incorrect-code rejection and interactive Windows acceptance checks in KNOWN_ISSUES.md. No behavior fix is included in this checkpoint.

NEXT-08, NEXT-09 and NEXT-10 are now logged from the same owner test. Cookie rejection can interrupt setup after account creation; Studio rejected codes from both Google and Microsoft Authenticator; the launcher retained a stale storage-shutdown message after service exit. Read-only diagnosis confirmed no listener on port 4317 and did not modify any profile. The owner approved the NEXT-08/09 design at docs/superpowers/specs/2026-12-13-first-run-cookies-authenticator-design.md. It requires server-enforced cookie preflight, canonical 20-byte Base32 secrets, local QR enrollment, manual fallback, independent tests and real Google/Microsoft acceptance checks. No application behavior is fixed by this documentation checkpoint.

The design documentation checkpoint passed npm run status and full local verification: TypeScript, 44 Node tests, production build and 20 Chromium scenarios, with zero failures or skips. These results verify the existing application and documentation consistency, not the pending first-run fixes.

The owner reviewed and approved the written spec. Its test-first implementation plan is now at docs/superpowers/plans/2026-12-13-first-run-cookies-authenticator.md, with five tasks for the cookie probe, independent authenticator compatibility, resumable UI, local QR enrollment and final Windows/interactive verification. Self-review found and corrected a fixture import, nondeterministic wrong-code value and local bundle-versus-installer wording; QR license packaging is included.

Inline Task 1 is implemented after a verified red/green cycle. Session now returns a cookie-probe result and issues a non-secret port-specific probe; setup, login and factor return 412 before identity mutation without it. Existing authentication sessions remain valid without the probe. TypeScript and seven focused tests pass. The first green run exposed an incorrect new write assertion that required an editor lease; it was corrected to a protected read to isolate cookie behavior.

Inline Task 2 is implemented after the expected missing-export red test. New enrollment secrets are canonical 20-byte Base32 values with standard otpauth URIs. Independent Base32 decoding and HMAC codes verify current, previous and next steps; outside-window, expired and exhausted challenges fail. TypeScript and ten focused tests pass. Existing factors, sessions and recovery behavior remain unchanged.

Inline Task 3 is implemented. Blocked cookies now show an exact-origin continuation gate with Check again and no credential form; HTTP 412 is distinct from credential errors. Sign-in explains interrupted-enrollment resume. The browser scenario proves no account is created while blocked, retry enables setup, and refresh resumes enrollment. TypeScript and both focused Chromium scenarios pass after correcting cookie-jar simulation and rebuilding dist.

Inline Task 4 is implemented after the QR assertion failed before implementation. Pinned qrcode 1.5.4 renders local SVG enrollment codes, with a matching collapsed manual key and no external HTTP requests. The shared fixture now opens that disclosure before reading the key. All 47 Node tests, TypeScript, production build and both focused Chromium scenarios pass. npm reported zero vulnerabilities; one existing tesseract install-script approval warning remains unchanged. Real phone scans have not yet been performed.

Next - Execute inline Task 5 for contracts, issue status, clean full verification, Windows bundle and private checkpoint. Implement NEXT-07 and NEXT-10 separately. Preserve draft PRs 1 and 2 and all M2 approval limits.

## M2 plan evidence, geometry and revisions

December 13, 2026. M2 development is implemented on private dev/0.3.0-incomplete through source checkpoint a9e746a24b0f94fd1e0a2d06eff90a66912db935 and verified documentation checkpoint c8b052e1660d81217ad76481b81b11af87000508. Application 0.3.0, specification 0.1.0, project schema 1. No SQLite migration, owner-PC installation, deployment, merge or release.

FAS-034 through 037 and 114 are Awaiting verification, not Verified. The completed development scope includes high-resolution PDF/DXF/image rendering, retained original bytes, coordinate-backed PDF and offline OCR evidence, editable architectural identification, user-confirmed supported DXF geometry, calibrated manual tracing and floor edits, revised-upload choices, aligned local raster comparison, persistent revision clouds and affected-item review, and current-sheet SVG/print output with an unverified-draft marking. Comparisons never automatically move devices, rewire routes or change calibration.

Pushed checkpoints: 1313225 architecture/revision records; f921804 offline identification; 78fbefb revised-plan comparison; a9e746a current-sheet printing. Clean npm ci installed 53 packages with zero reported vulnerabilities. Full local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. The first full run exposed an outdated import scenario; it now explicitly selects Add Without Comparing before subsequent PDF and DXF imports, and the corrected complete suite passes.

Hosted push run 49147490838 and PR run 49147495324 each passed 44 Node tests, 20 Edge scenarios and all 16 retention combinations with zero failures or skips. Both also passed packaged startup/persistence and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. Draft PR 2 remains unmerged.

Next - Obtain independent review. Preserve bounded DXF support, evidence-assisted identification and pixel-difference limitations. Preserve earlier draft PR 1 and separate 0.3.0 draft PR 2. Keep the separate office test and qualified engineering approval pending.


M1 development complete on 27b596d9361092f61c82e98b4ef5c6b8e34fedf7, December 13, 2026. FAS-098, 113, 328, 334 and 337. A clean hosted clone and both Windows jobs passed, each with 33 Node, 14 Edge and 16 retention tests plus installer verification. Same application code as 464656c. Owner decision ADR 005 removes the paid branch protection dependency. Keep the repository private, use pull requests, run Windows verification and review before merging. Office workstation test pending by owner direction. See [recovery evidence](evidence/recovery.md).

Changed CHANGELOG.md, HANDOFF.md, PROGRESS.md, STATUS.md, TASKS.md, evidence/current.json, evidence/recovery.md, DECISIONS.md, KNOWN_ISSUES.md, REQUIREMENTS.md, RELEASE.md, AGENTS.md, README.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - M2 is unblocked. Start with manual room and wall tracing on calibrated plans, per-floor editing and save/reopen tests (FAS-034 through 036 and 114). Keep the separate workstation test pending for release acceptance under FAS-225 and 230. Preserve draft PR 1 and the installed 0.1.1 repair.

M1 verification on 464656c452b59cf384ab6eb926f5292a706865bf, December 13, 2026. FAS-098, 113, 328, 334 and 337. The Windows PR retry passed 33 Node tests, 14 Edge scenarios and all 16 retention cases plus installer checks. Push installation was interrupted. Verified a fresh hosted clone and recovered divergent synthetic commits. The previous dashboard used an older checkpoint ID, now aligned with the tested source. Private main protection remains blocked. Separate office testing is pending by owner direction. See [recovery evidence](evidence/recovery.md).

Changed AGENTS.md, CHANGELOG.md, HANDOFF.md, PROGRESS.md, REQUIREMENTS.md, STATUS.md, TASKS.md, KNOWN_ISSUES.md, evidence/current.json, evidence/recovery.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Check the fresh push and PR jobs for this documentation checkpoint. Recheck GitHub enforcement of independent review and the Windows verification check on private main when available. Keep the second-workstation office test pending at the owner's request. Preserve draft PR 1 and installed c6c2944. M2 still depends on M1.

M1 on a951032afa15e5290b4543796f4f5f43a098c2f9. FAS-334 and 337. The private Windows recovery clone matched the commit and tree. Added per-run test outcomes and UTC finish times to the generated dashboard. Missing results and different builds are labelled. See [recovery evidence](evidence/recovery.md). Both a951032 Windows runs passed 32 Node, 14 Edge and 16 retention cases plus installation. Local dashboard verification passed type checks, 33 Node tests, build and 14 Chromium scenarios at 15:40:23 UTC. Hosted dashboard verification pending.

Changed scripts/results.mjs, scripts/status.mjs, tests/repository.test.mjs, evidence/current.json, evidence/recovery.md, TASKS.md, HANDOFF.md, PROGRESS.md, REQUIREMENTS.md, STATUS.md, CHANGELOG.md, TESTING.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Check hosted Windows results for the dashboard changes. Verify the HTTPS office client on a separate authorized workstation with synthetic data. Preserve draft PR 1, the installed c6c2944 repair and all M1 gates.

M1 recovery on e8e2a7aa82e54a3bd04d262f05eae65202a49ecc, December 13, 2026. FAS-098, 113, 328 and 337. A fresh maintainer confirmed the same M1 priorities. Recovered all 117 files and the original Git tree. Added separate interrupted and offline tests, a commit and tree check, and an isolated browser service. Local Chromium passed all 14 cases after fixing the OCR origin check. Hosted clone and Windows checks pending. See [recovery evidence](evidence/recovery.md).

Changed .github/workflows/verify.yml, playwright.config.ts, scripts/check-recovery.mjs, tests/accounts.spec.ts, tests/browserSetup.ts, tests/import.spec.ts, tests/recovery.test.mjs, tests/signedIn.ts, AGENTS.md, CHANGELOG.md, HANDOFF.md, PROGRESS.md, TASKS.md, TESTING.md, KNOWN_ISSUES.md, evidence/recovery.md, evidence/current.json, STATUS.md, REQUIREMENTS.md. Application 0.2.0, spec 0.1.0, project schema 1. No migration, installation or release.

Next - Confirm the hosted recovery clone and both Windows jobs. Verify the office client on a separate authorized workstation with synthetic data. Preserve draft PR 1 and installed c6c2944. Keep M2 behind M1.

Base e56de7d34fca2c481e9eb58b904036615fc273b4. 0.2.0 M1 verification on e56de7d, December 13, 2026. Windows push 49114699455 and PR 49114703231 each passed 30 Node, 14 Edge and 16 retention tests with no failures or skips. Verified the Windows ZIP and installer hashes, account upgrade and isolated rollback. A fresh maintainer confirmed the next task. Direct clone and local Edge remain unavailable. Private main protection is blocked. See [M1 review](evidence/m1-review.md).

Files for this checkpoint include CHANGELOG.md, PROGRESS.md, TASKS.md, HANDOFF.md, evidence/m1.md, evidence/current.json, STATUS.md, REQUIREMENTS.md, AGENTS.md, KNOWN_ISSUES.md, API.md, README.md, evidence/m1-review.md. Project schema 1 and specification 0.1.0 unchanged. No release, engineering approval or installation on the owner PC.

Next - M1 remains open for GitHub enforcement on private main and confirmation of the review rule. Do not change plan, visibility or ownership without explicit owner authorization. Use a clean connected clone for the next handoff and verify the office client on a separate authorized workstation. Retain the existing installation and draft PR. M2 follows the M1 gate.

Base 99939e20772469114a18310e88f4213a42d76929. M1 private HTTPS office adapter, service-side interrupted edits and lease cleanup. Both 99939e2 runs 49114069246 and 49114072936 passed with 27 Node tests, 13 Edge scenarios and 16 retention cases. After a local output directory permission failure, isolated each run. New build passed type checks, 30 Node tests and packaged restart. Local Edge still fails to launch. Hosted combined checks pending. No live office deployment.

Files for this checkpoint include CHANGELOG.md, PROGRESS.md, TASKS.md, HANDOFF.md, evidence/m1.md, evidence/current.json, STATUS.md, REQUIREMENTS.md, server/office.ts, server/api.ts, server/start.ts, server/accounts.ts, shared/design.ts, src/Accounts.tsx, src/main.tsx, src/useProject.ts, src/Editor.tsx, tests/history.spec.ts, tests/interrupt.test.mjs, tests/office.test.mjs, playwright.config.ts, package.json, README.md, ARCHITECTURE.md, API.md, DATABASE.md, OFFICE.md, DECISIONS.md, SECURITY.md, TESTING.md, RELEASE.md. Project schema 1 and specification 0.1.0 unchanged. No release, engineering approval or installation on the owner PC.

Next - Verify office and interruption checks on hosted Windows. Confirm private main branch protection and fresh maintainer recovery. Keep acceptance items open until evidenced. Do not install or merge.

Base 67688b2dc2af8b1d4475b6d1c0b631a1b825941f. M1 project history, restore as new edits, encrypted backups, retention and failure reporting. At 67688b2 Windows push 49064115595 passed. PR check 49064120728 lost an import while the project list was busy, then two replacement-worker tests lacked disposable sign-in codes. Gate import until ready and persist synthetic codes only in the test folder. Offline clean install passed. The isolated build hit EISDIR on its temporary path, while the workspace built successfully. Local type check and 27 Node tests passed including corrupt archives and recovery into a separate profile. Hosted rerun pending.

Files for this checkpoint include CHANGELOG.md, PROGRESS.md, TASKS.md, HANDOFF.md, evidence/m1.md, evidence/current.json, STATUS.md, REQUIREMENTS.md, server/api.ts, server/archives.ts, scripts/restore.mjs, src/Editor.tsx, src/History.tsx, src/Accounts.tsx, src/accounts.css, src/main.tsx, tests/archives.test.mjs, tests/history.spec.ts, tests/workspace.spec.ts, tests/signedIn.ts, playwright.config.ts, README.md, DATABASE.md, API.md, .gitignore. Project schema 1 and specification 0.1.0 unchanged. No release, engineering approval or installation on the owner PC.

Next - Verify recovery in Windows and implement the private HTTPS office adapter. Check interruption recovery, branch protection and outstanding foundation acceptance.

Base f3d836a2222f8ed22ec1b8c5ffa0ab74f16b576a. M1 access controls and recovery. Startup matched all 50 working files against f3d836a. Offline npm ci --ignore-scripts installed 53 packages in a separate copy. The git metadata test failed there. Workspace verify passed all 24 original Node checks and built. Local Edge failed to launch in all scenarios, then the runner stalled and was stopped. New TypeScript and 25 Node checks passed. Hosted verification pending. Existing identity stores get an integrity-checked database pair before adding tables.

Files at this checkpoint include CHANGELOG.md, HANDOFF.md, PROGRESS.md, TASKS.md, STATUS.md, evidence/current.json, REQUIREMENTS.md, evidence/m1.md, server/accounts.ts, server/api.ts, server/factors.ts, src/Accounts.tsx, src/accounts.css, tests/accounts.spec.ts, tests/accounts.test.mjs, tests/local-user.mjs, tests/leases.test.mjs, tests/package.mjs, tests/signedIn.ts, playwright.config.ts, windows/Studio.cs, windows/START.txt, package.json, package-lock.json, README.md, SECURITY.md, DATABASE.md, API.md, KNOWN_ISSUES.md. Project schema 1 and specification 0.1.0 unchanged. No release, engineering approval or installation on the owner PC.

Next - Verify the identity build and finish revision recovery, history and backups. Complete the private server adapter and deployment tests. Check protection and recovery evidence.

M1 local accounts on 3f6adb4 (FAS-022, 226, 254). Added first-administrator enrollment, Argon2id sign-in, per-account preferences, Manager and User grants, service checks for creation, edits and leases, logout and expiration. Local 24 Node tests, build, packaged restart and 16 retention cases passed. Edge launch failed locally. Build 4b34d82 passed Windows push 49063013723 and PR 49063017603. The push verified 24 Node tests, 12 browser scenarios, 16 retention combinations, both installation scopes, four shortcut choices, a populated 0.1.0 upgrade, reinstall and silent removal. The installed 0.1.1 entry page and offline manifest still select c6c2944. No account update installed on the owner PC. See evidence/accounts.md for changes and limits. No project schema migration.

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
