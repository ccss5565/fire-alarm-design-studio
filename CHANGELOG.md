# Changelog

## 0.3.1 - In development - December 13, 2026

- NEXT-07 logged from owner testing: the one-time administrator setup code is shown in a non-selectable Windows launcher label and must be manually transcribed. Add selectable/copyable presentation and verify copy/paste into the setup field. Issue record only; no behavior fix or verification claimed. Created dev/0.3.1-incomplete at ffef781. No schema change.
- Logged NEXT-08 blocked-cookie first-run interruption, NEXT-09 authenticator interoperability failure and NEXT-10 stale launcher shutdown status from owner testing. The owner approved the NEXT-08/09 design: server-enforced cookie round-trip, resumable-enrollment guidance, canonical 20-byte Base32 secrets and local QR enrollment with manual fallback. Added independent and interactive acceptance requirements. Documentation only; no application fix or installation is claimed. Local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. NEXT-07 and NEXT-10 remain separate implementation tasks.
- Completed the NEXT-08/09 test-first implementation plan at docs/superpowers/plans/2026-12-13-first-run-cookies-authenticator.md. Tasks cover the server cookie probe, independent canonical-secret verification, resumable browser flow, local QR rendering, Windows packaging and interactive acceptance. Inline execution is required unless the owner explicitly authorizes subagents. Planning only; no behavior fix is claimed.
- NEXT-08 service checkpoint: added a non-secret port-specific cookie probe to session responses and HTTP 412 enforcement before setup, login or factor processing without a successful probe round-trip. Updated Node fixtures to retain both probe and authentication cookies. New tests failed before implementation for the missing contract; TypeScript and seven focused account/office/archive/interruption tests now pass. Browser guidance and QR enrollment remain pending; no interactive verification or installation is claimed.

## 0.3.0 - In development - December 13, 2026

- FAS-098 and 337. Created dev/0.3.0-incomplete at 8b0116f. Owner requires a separate branch for every version including patches. Updated AGENTS.md, RELEASE.md, .github/workflows/verify.yml, scripts/check-recovery.mjs and tests/recovery.test.mjs. Preserve earlier branches and PR 1.
- Started M2 from the verified 0.2.0 baseline. Added editable architectural layers, calibrated areas and floor controls. No SQLite migration.
- Added schema-1-compatible architectural evidence, revision-cloud and comparison records. Offline text and DXF layer identification retain confidence and provenance. Revision review can mark affected devices and wiring without changing geometry or calibration. Seven focused Node checks pass.
- Added high-resolution plan rendering, coordinate-backed PDF architectural evidence, local OCR identification, editable review states and user-confirmed DXF layer geometry. Calibration and identification share bundled offline OCR. Five import browser scenarios pass with no external recognition requests or implied scale.
- Added optional revised-plan comparison before import, later manual comparison, alignment offsets, local raster difference clouds and affected device/route suggestions. Accepting or dismissing a suggestion never changes device coordinates or calibration. Original source bytes and a comparison changelog persist. Cancel and close both discard a pending revised upload. Four revision Node checks and two browser scenarios pass.
- Added Print drawing to the export dialog. Print output contains only the current vector sheet and an UNVERIFIED DRAFT / NOT FOR CONSTRUCTION footer, without editing or navigation controls. The focused Chromium scenario passes.
- Updated M2 architecture, data-contract, engineering-limit, testing, requirement and continuity records. FAS-034 through 037 and 114 remain Awaiting verification pending hosted Windows checks and independent review. Schema remains 1 with no migration, installation, merge or release claim.
- Clean local M2 verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. The first full run identified an outdated import scenario; subsequent PDF and DXF uploads now explicitly select Add Without Comparing before the existing assertions. Clean npm ci installed 53 packages with zero reported vulnerabilities. Hosted and independent review remain open.
- Hosted M2 verification on c8b052e passed push run 49147490838 and PR run 49147495324. Each passed 44 Node tests, 20 Edge scenarios and all 16 retention combinations with zero failures or skips. Both disposable Windows jobs also verified packaged startup and persistence, both install scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. Draft PR 2 remains unmerged. Independent and professional engineering review remain open; no owner-PC installation or release.

## 0.2.0 - In development - December 12, 2026

- M1 development complete on 27b596d9361092f61c82e98b4ef5c6b8e34fedf7, December 13, 2026. FAS-098, 113, 328, 334 and 337. A clean hosted clone and both Windows jobs passed, each with 33 Node, 14 Edge and 16 retention tests plus installer verification. Same application code as 464656c. Owner decision ADR 005 removes the paid branch protection dependency. Keep the repository private, use pull requests, run Windows verification and review before merging. Office workstation test pending by owner direction. See [recovery evidence](evidence/recovery.md).

- M1 verification on 464656c452b59cf384ab6eb926f5292a706865bf, December 13, 2026. FAS-098, 113, 328, 334 and 337. The Windows PR retry passed 33 Node tests, 14 Edge scenarios and all 16 retention cases plus installer checks. Push installation was interrupted. Verified a fresh hosted clone and recovered divergent synthetic commits. The previous dashboard used an older checkpoint ID, now aligned with the tested source. Private main protection remains blocked. Separate office testing is pending by owner direction. See [recovery evidence](evidence/recovery.md).

- M1 on a951032afa15e5290b4543796f4f5f43a098c2f9. FAS-334 and 337. The private Windows recovery clone matched the commit and tree. Added per-run test outcomes and UTC finish times to the generated dashboard. Missing results and different builds are labelled. See [recovery evidence](evidence/recovery.md). Both a951032 Windows runs passed 32 Node, 14 Edge and 16 retention cases plus installation. Local dashboard verification passed type checks, 33 Node tests, build and 14 Chromium scenarios at 15:40:23 UTC. Hosted dashboard verification pending.

- M1 recovery on e8e2a7aa82e54a3bd04d262f05eae65202a49ecc, December 13, 2026. FAS-098, 113, 328 and 337. A fresh maintainer confirmed the same M1 priorities. Recovered all 117 files and the original Git tree. Added separate interrupted and offline tests, a commit and tree check, and an isolated browser service. Local Chromium passed all 14 cases after fixing the OCR origin check. Hosted clone and Windows checks pending. See [recovery evidence](evidence/recovery.md).

- 0.2.0 M1 verification on e56de7d, December 13, 2026. Windows push 49114699455 and PR 49114703231 each passed 30 Node, 14 Edge and 16 retention tests with no failures or skips. Verified the Windows ZIP and installer hashes, account upgrade and isolated rollback. A fresh maintainer confirmed the next task. Direct clone and local Edge remain unavailable. Private main protection is blocked. See [M1 review](evidence/m1-review.md).

- M1 private HTTPS office adapter, service-side interrupted edits and lease cleanup. Both 99939e2 runs 49114069246 and 49114072936 passed with 27 Node tests, 13 Edge scenarios and 16 retention cases. After a local output directory permission failure, isolated each run. New build passed type checks, 30 Node tests and packaged restart. Local Edge still fails to launch. Hosted combined checks pending. No live office deployment.

- M1 project history, restore as new edits, encrypted backups, retention and failure reporting. At 67688b2 Windows push 49064115595 passed. PR check 49064120728 lost an import while the project list was busy, then two replacement-worker tests lacked disposable sign-in codes. Gate import until ready and persist synthetic codes only in the test folder. Offline clean install passed. The isolated build hit EISDIR on its temporary path, while the workspace built successfully. Local type check and 27 Node tests passed including corrupt archives and recovery into a separate profile. Hosted rerun pending.

- M1 access controls and recovery. Startup matched all 50 working files against f3d836a. Offline npm ci --ignore-scripts installed 53 packages in a separate copy. The git metadata test failed there. Workspace verify passed all 24 original Node checks and built. Local Edge failed to launch in all scenarios, then the runner stalled and was stopped. New TypeScript and 25 Node checks passed. Hosted verification pending. Existing identity stores get an integrity-checked database pair before adding tables.

- M1 on f3d836a. Added required authenticator verification, single-use backup codes, recovery, session revocation, account disabling, grants per project, and administrator event history. Added a pre-upgrade copy for existing account stores. Project schema 1 and spec 0.1.0 stay unchanged. Development only. Windows verification pending.

## 0.1.1 · In development · December 12, 2026

- M1 local accounts on 3f6adb4 (FAS-022, 226, 254). Added first-administrator enrollment, Argon2id sign-in, per-account preferences, Manager and User grants, service checks for creation, edits and leases, logout and expiration. Local 24 Node tests, build, packaged restart and 16 retention cases passed. Edge launch failed locally. Build 4b34d82 passed Windows push 49063013723 and PR 49063017603. The push verified 24 Node tests, 12 browser scenarios, 16 retention combinations, both installation scopes, four shortcut choices, a populated 0.1.0 upgrade, reinstall and silent removal. The installed 0.1.1 entry page and offline manifest still select c6c2944. No account update installed on the owner PC.

- **Verified repair** - Build c6c2944 passed Windows push 49061704280 and PR 49061707917. All 23 Node tests, 11 browser scenarios and 16 retention combinations passed, including editor handover and reload. Silent setup passed both scopes, populated upgrade, shortcut checks, Program Files reinstall and removal. Local ZIP, EXE and checksum file matched. The owner confirmed the interactive repair worked on December 12, 2026. Recent project access and interactive uninstall retention remain unconfirmed. Use the Repair file in the c6c2944 folder. Do not use 183a863.

- At 9b399db the sheet fix passed, but runs 49061423117 and 49061426629 still blocked editing on reload. Added atomic rotation of a retired editor ID in server/api.ts, server/leases.ts and src/useEditorLease.ts. API.md and both lease tests cover missing or delayed unload delivery. Local 23 tests pass. Hosted checks pending. No migration.

- **Setup repair** - 0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer. Moved retention to the interactive uninstall event. Check installer logs for script errors and test an in-place Program Files repair. The regression failed on the original script and passes locally. Hosted checks pending.
- **M1 correction** - Kept the sheet mounted while acquiring editing access and switched page exit to a release beacon after two browser failures on 6d0934e.
- M1 FAS-022 and FAS-226 on e95da7e. Added one local editor per project, read-only viewing, renewal, expiry, retry and backup after interrupted access. The verified 183a863 installer predates this change. 22 Node tests and all 16 retention cases passed locally. Windows browser and installer checks pending.
- Verified the downloaded 0.1.1 ZIP against GitHub, then matched the installer SHA-256 to both the sidecar and Windows job log. No local installation. See [build evidence](evidence/installer-retry.md).
- Restored UTF-8 punctuation after the remote status comparison failed on b29f0d1. Local status check passed.
- The first shortcut test script failed to parse in both Windows jobs. Removed the duplicated fixture code and reran the full workflow.

- **NEXT-01** — Added a separate local profile with a verified SQLite backup and restore for 0.1.0 data. Existing destination databases remain intact. Simple and Advanced mode preferences now live separately from the project database.
- **NEXT-04** — Generated multi-size Windows and PWA icons from the flame artwork. The launcher uses the embedded icon.
- **Verification** — The original 13 tests passed before edits. Four new checks passed for migration, corrupt input, preferences and icon sizes.
- **NEXT-01–03** — Added per-user and all-users setup, destination checks, shortcut choices and interactive retention controls. All 16 synthetic retention combinations passed locally. Silent removal preserves user data.
- Expanded device hit areas after a saved Advanced mode exposed a gap between labels and symbols.
- **Installer checks** — The first Windows build compiled but returned exit code 1 on upgrade. Added per-invocation logging and explicit date separators for the destination probe.
- **Installer rerun** — Both Windows jobs passed on 06f65d8 after the probe fix. Tested a populated 0.1.0 upgrade, both install scopes, four shortcut combinations, reinstall and silent removal. Interactive visual checks remain open.
- **NEXT-05** — Added per-page scale suggestions from PDF text and offline English OCR. Ask before applying a ratio, offer editable inch or fractional measurements, remember the door width, and allow separate scaled details. Lengths crossing detail boundaries stay unresolved. The synthetic scan test now selects the suggestion button even when the recognized text matches the ratio.
- **Packaging** — Corrected the OCR license file name after local packaging stopped on a missing notice. All 15 Node checks and seven browser scenarios had passed.
- **NEXT-06** — Added Calculations in both modes. Manual battery, supply, auxiliary, SLC and NAC estimates update from the current drawing. Missing values, limits and the expansion policy remain visible. Apply saves inputs with the project. No engineering approval is implied.
- **Calculation checks** — Fixed rounding near thresholds by using decimal arithmetic. The isolated browser tests confirmed mode consistency, saved inputs, undo, circuit assignment, overload warnings and invalidation after clearing a scale. The calibration build at 6755548 passed both Windows jobs.
- **Maintenance** — Test the current changelog heading against both package files, the launcher and setup notes. Added Windows checks for default shortcut scope, target, icon location and removal.
- **Pause at e90fc18** — Local verification passed 21 Node tests, nine browser scenarios in each of Edge and Chrome, packaging and 16 retention combinations. The final hosted installer checks were running. See [resume instructions](HANDOFF.md).
- **Pending** — Independent engineering review, visual Windows checks and remaining release gates in KNOWN_ISSUES.md.

## 0.1.0 · Unreleased development

Preserved the original 0.1.0 working draft, established a private development branch, traceability ledger, verification workflow and project boundaries.

Local SQLite revisions, shared drawing workspace, synthetic samples, editable geometry, calibration, review findings, visible SVG and project backup import/export.

Added original-backed images and PDF pages, plus a limited straight-line DXF preview.

Bundled development runtime and Windows launcher. Added private CI packaging and installation checks.

Recorded the first tested unsigned Windows development installer and isolated clone verification in [the evidence log](evidence/0.1.0.md).
