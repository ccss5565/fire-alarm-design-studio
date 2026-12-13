# Resume 0.3.1 on dev/0.3.1-incomplete

## NEXT-10 launcher shutdown and installer launch design

December 13, 2026. The owner approved the minimal launcher event-state correction and requested a finish-page **Launch Fire Alarm Design Studio** checkbox, checked by default. The approved specification is docs/superpowers/specs/2026-12-13-launcher-shutdown-installer-launch-design.md. Root cause is the Exited handler's early return when stopping is true after a timed-out close. Preserve graceful storage flushing, correct the exit-state update, and use nowait, postinstall, skipifsilent and runasoriginaluser without unchecked for the installer entry. No behavior fix or installer change has occurred.

The owner approved the written specification. The test-first implementation plan is docs/superpowers/plans/2026-12-13-launcher-shutdown-installer-launch.md.

Next - Execute the plan inline: first run the original-event stale-state reproduction red, then implement named close/exit transitions, add the default-on installer launch entry through its own red/green regression, and complete full/hosted/interactive verification. Application 0.3.1, specification 0.1.0 and schema 1 remain unchanged. Preserve all profiles and draft PRs 1, 2 and 4 unmerged.

## NEXT-08/09 first-run cookie and authenticator design

December 13, 2026. Owner approved a design for server-enforced cookie preflight, interrupted-enrollment guidance, canonical 20-byte Base32 authenticator secrets and locally generated QR enrollment with manual fallback. The written spec is docs/superpowers/specs/2026-12-13-first-run-cookies-authenticator-design.md. NEXT-08, NEXT-09 and the separate NEXT-10 stale launcher status are recorded in KNOWN_ISSUES.md. No behavior fix, profile change or installation has occurred.

Observed evidence: blocked cookies led to sign-in without a recovery kit; both Google and Microsoft Authenticator codes were rejected; the launcher displayed a stale shutdown message while no service listened on port 4317. An independent Python TOTP calculation matched Studio for one sampled noncanonical secret, so canonical encoding is a required correction and leading compatibility hypothesis, not proof of the only cause. Test challenge expiry, attempts and time windows too. Never retain owner secrets or recovery material in evidence.

The owner approved the written spec. The completed implementation plan is docs/superpowers/plans/2026-12-13-first-run-cookies-authenticator.md. It uses five test-first tasks and independent TOTP fixtures, with local QR rendering and explicit Google/Microsoft acceptance gates.

Inline Task 1 passed its red/green cycle: server cookie probe and 412 identity-mutation guard are implemented, fixtures retain both cookies, and TypeScript plus seven focused tests pass. No browser UI or authenticator-format change is included yet.

Inline Task 2 passed its red/green cycle: canonical 20-byte Base32 secrets and otpauth URIs are implemented, independent enrollment and challenge-limit tests pass, and existing fixtures use independent codes. TypeScript plus ten focused tests pass. Browser continuation and QR rendering are not implemented yet.

Inline Task 3 passed: cookie continuation, exact-origin guidance, Check again and interrupted-enrollment sign-in guidance are implemented. The isolated browser test proves no account creation while blocked and successful resume after refresh; TypeScript and both focused Chromium scenarios pass. Rebuild dist before focused Playwright runs. The fixture must clear route.fetch cookie storage while simulating blocked cookies.

Inline Task 4 passed: local SVG QR enrollment and collapsed manual fallback are implemented with pinned qrcode 1.5.4 and package license. All 47 Node tests, TypeScript, production build and both focused Chromium scenarios pass; npm reported zero vulnerabilities. The shared signedIn fixture opens the manual disclosure before reading the secret. No real phone scan or interactive interoperability claim yet.

Inline Task 5 local verification passed after clean dependency installation: TypeScript, 47 Node tests, production build and all 21 Chromium scenarios, with zero failures or skips. npm installed 83 packages and reported zero vulnerabilities. The unsigned development bundle artifacts/Studio-KZp6dq passed packaged startup, orderly shutdown and persistence checks; Studio.exe SHA-256 is f0ba3bc3b0957f631856c7ba6a7207a42e818db4e09015993fe93db7fedf5501. The local bundle is not an installer and was not installed. NEXT-08 and NEXT-09 are Implemented; awaiting interactive verification, not Verified.

Private checkpoint b4aa303217227fc6b3221e840c13a0af7bd6a9cc matched the remote branch. Hosted push run 49163578019 completed successfully at 2026-12-13T21:08:20Z and PR run 49163583587 at 2026-12-13T21:08:30Z. Each passed 47 Node tests, 21 Edge scenarios and all 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The downloaded unsigned installer matches the job and sidecar SHA-256 281A87FA7CD45A39B1D4AAAA54C10344A7199DD9FC797CE93D7B9F3708452AB3. The local artifact is artifacts/0.3.1-b4aa303/Studio-0.3.1-unsigned-dev-x64.exe. No owner-PC installation occurred.

Owner interactive acceptance on December 13, 2026 passed interrupted-workspace resume, Google Authenticator QR enrollment and later sign-in, Microsoft Authenticator QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery. NEXT-08 and NEXT-09 are Verified. Only pass/fail results were recorded; no secrets or recovery material were retained.

Next - NEXT-07, NEXT-08 and NEXT-09 are Verified. Implement NEXT-10 accurate launcher shutdown state for delayed exit, canceled close and normal restart. Keep the fix separately traceable in 0.3.1. Preserve all existing installations and draft PRs 1, 2 and 4 unmerged. No merge or release.

## NEXT-07 setup-code clipboard issue

December 13, 2026. Created dev/0.3.1-incomplete at verified parent ffef781e4ee58eb3cb74bd15fcfcb0f2afc6830b. Application 0.3.1, specification 0.1.0, schema 1. Preserve earlier branches and draft PRs 1 and 2. No owner-PC installation, merge or release.

NEXT-07 is implemented on f48d2e8. The launcher now provides a first-run-only selectable read-only setup-code field and accessible Copy setup code button, with non-secret confirmation, clipboard-failure fallback and clearing on ordinary startup or service exit. The synthetic STA UI harness passed after first failing for missing controls. Full local verification passed TypeScript, 48 Node tests, production build and 21 Chromium scenarios with zero failures or skips. The unsigned development bundle artifacts/Studio-friqM1 passed packaged startup/persistence; Studio.exe SHA-256 is 3899760a505b0050cb4a09cd69e06ea85bba8282c5b4cf9258c126fb70b48a60. NEXT-07 is Implemented; awaiting interactive verification, not Verified.

Private checkpoint 501496f16a801cbdfc3e6a74f2707d974fa3c7ed matched the remote branch. Hosted push run 49169647006 passed all 48 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification. The downloaded unsigned installer artifacts/0.3.1-501496f/Studio-0.3.1-unsigned-dev-x64.exe matches its sidecar and hosted SHA-256 29E3BF72898E8E34B39B83A88753521A19A730AB74DCCF211906884895F2D356. PR run 49169652689 passed all 48 Node tests and 19 of 21 Edge scenarios; enrollment failed with route.fetch ECONNREFUSED and history timed out after 25 seconds waiting for a draft response. Its retention, packaging and installer steps did not run. Both scenarios passed locally and in the push job, but no definitive root cause has been established.

Fresh push run 49171008207 and PR run 49171012804 on 13b63dd each passed all 48 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification. The two scenarios that failed in the preceding PR run passed. Automated hosted acceptance is complete.

Owner acceptance on December 13, 2026 confirmed the complete NEXT-07 Windows clipboard checklist was good. NEXT-07 is Verified. Only the overall result was recorded; no codes, clipboard captures, credentials, screenshots or account databases were retained.

Next - Diagnose and design NEXT-10 accurate launcher shutdown state for delayed exit, canceled close and normal restart, then use focused regression coverage, full verification and interactive Windows acceptance. Preserve all existing installations and draft PRs 1, 2 and 4 unmerged. No merge or release.

See the M2 evidence below for the verified parent. The independent M2 review, professional engineering approval and separate office workstation test remain open.

## M2 development completion

December 13, 2026. Resume on private dev/0.3.0-incomplete at verified checkpoint c8b052e1660d81217ad76481b81b11af87000508 or the later hosted-evidence checkpoint recorded in Git. Application 0.3.0, specification 0.1.0, schema 1. No SQLite migration, owner-PC installation, merge or release.

M2 development now covers import fidelity within documented limits, offline reviewable architectural identification, calibrated multi-floor tracing, revised-plan comparison with retained originals and unchanged design geometry, and current-sheet SVG/print output. FAS-034, 035, 036, 037 and 114 are Awaiting verification. Identification is evidence-assisted; DXF entities are bounded; raster differences need visual review; no automatic engineering change or approval is implied.

Use the isolated checkout C:\Coding Projects\OnGuardBOS\fire-alarm-design-studio. Do not edit or overwrite the divergent OneDrive checkout. Use the workspace-local Node 24.19.0 and PowerShell 7.5.4 runtime described in evidence/m2.md; the default embedded Node lacks Argon2 support. Run npm ci --ignore-scripts and npm run verify before further changes.

Full local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips after clean dependency installation. See evidence/m2.md for the corrected import scenario and actual results.

Hosted push run 49147490838 and PR run 49147495324 each passed 44 Node tests, 20 Edge scenarios and all 16 retention combinations, plus packaged and disposable installer verification. No failures or skips. See evidence/m2.md.

Next - Obtain independent review. Preserve earlier private draft PR 1 and separate 0.3.0 draft PR 2; do not merge until review passes. The separate office workstation test and professional engineering approval remain pending. See evidence/m2.md and the implementation plan at docs/superpowers/plans/2026-12-13-milestone-2-plan-revisions.md.

See [M2 verification](evidence/m2.md). Follow AGENTS.md and ADR 005. Keep installed 0.1.1 and the existing profile untouched. The shared OneDrive checkout has read-only Git metadata at 26923ac. Compare normalized source blobs against the actual GitHub development head before editing. Use the isolated matching checkout if available. Direct GitHub shell DNS failed. Use the private connector with an expected parent and verify the returned tree and head. See evidence/recovery.md for previous recovery drills.
