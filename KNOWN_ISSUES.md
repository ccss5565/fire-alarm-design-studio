# Release blockers

- [Recovery evidence](evidence/recovery.md). GitHub reports main as unprotected. The latest branch read returned no required checks. The owner asked to keep separate office testing pending. Local Chromium passed after isolating the test service. Local Edge launch remains unresolved.

0.2.0 adds authenticator enrollment, recovery, account administration and project grants. Verify interactive enrollment and recovery on a separate profile. Use only synthetic data. No independently reviewed security or production approval.

- [ADR 005](DECISIONS.md) supersedes the GitHub plan blocker in the [earlier review](evidence/m1-review.md). Check Windows results and independent review manually before merging. A local hook cannot enforce this across clients.
- No verified engineering rules, catalog, professional review, validated automation or permission to use the product for installations.
- Office HTTPS passed the local integration fixture. A second private workstation, an independent security assessment, signed installation and owner approval are still outstanding. All open requirements in REQUIREMENTS.md remain in scope.

Plan import is bounded and partial. No revision alignment or architectural recognition. DXF omits unsupported entities. PDF rendering is rasterized. Automatic placement, circuit connectivity, verified engineering and professional drawing sets remain open.

The original 183a863 installer uses stale revision rejection only. The subsequent M1 source adds a local editor lease. A viewer sees a fixed revision until reloading. Build 4b34d82 ties editor access to a signed-in account. Build e56de7d records editor acquisition, release and expiry cleanup. Independent audit-integrity review is open. The installed c6c2944 predates sign-in. Use only synthetic projects. The 0.1.1 installer passed a populated 0.1.0 upgrade on hosted Windows. An offline machine test and independent validation remain outstanding.

## 0.3.1 testing feedback · December 13, 2026

### NEXT-07 · One-time setup code cannot be copied

**Status — Verified; owner interactive acceptance passed December 13, 2026.**

**Observed** — The Windows launcher presents the first-administrator setup code in a non-selectable label. The user must manually transcribe the one-time code into the browser. No copy control is provided. Browser paste behavior has not yet been independently tested.

**Expected behavior** — Present the code in a selectable, read-only field with an accessible **Copy setup code** action and clear confirmation after copying. Support mouse selection, Ctrl+C and Ctrl+V, and keyboard-only use. Allow the user to paste the complete code into the **Setup code** field without altering its characters. Keep the existing one-time setup and incorrect-code rejection behavior. Do not log the code, expose it after administrator enrollment, or store it in browser autofill data.

**Acceptance checks** — Verify selection, button and keyboard copying, paste into a fresh first-run setup, and successful enrollment with the pasted code on Windows. Test an incorrect pasted code and confirm setup still rejects it. Check clipboard confirmation without displaying the code elsewhere. Preserve the running local service and existing profiles. The synthetic STA harness, all 48 Node tests and 21 Chromium scenarios pass. Fresh hosted push run 49171008207 and PR run 49171012804 each passed all 48 Node tests, 21 Edge scenarios and 16 retention combinations plus packaging and installer verification. On December 13, 2026 the owner confirmed the complete interactive Windows clipboard checklist was good. No codes, clipboard captures, credentials, screenshots or account databases were retained.

### NEXT-08 · Blocked cookies can interrupt first-run setup after account creation

**Status — Verified; owner interactive acceptance passed December 13, 2026.**

**Observed** — Cookies were initially blocked during first administrator setup. After they were allowed, the page refreshed to Sign in and no recovery file had been downloaded. The service currently creates the administrator before confirming that the browser accepted its session cookie. An interruption before authenticator enrollment produces no recovery kit.

**Expected behavior** — Verify a non-sensitive cookie round-trip before setup, login, or factor enrollment can mutate identity state. If cookies are unavailable, show **Allow cookies to continue**, identify the exact local Studio origin, and provide a keyboard-accessible **Check again** action. Do not create an administrator or factor while the probe fails. Explain that interrupted authenticator enrollment resumes by signing in with the administrator credentials already created. Keep existing session security and recovery rules.

**Acceptance checks** — Simulate rejected `Set-Cookie` responses and confirm no account is created. Allow cookies, retry without restarting Studio, and complete setup. Verify interrupted enrollment resumes and all existing sign-in and recovery scenarios pass. The approved design is `docs/superpowers/specs/2026-12-13-first-run-cookies-authenticator-design.md`. The automated blocked-cookie, retry, interrupted-enrollment and regression checks pass. On December 13, 2026 the owner confirmed interrupted-workspace resume, blocked-cookie setup/retry and recovery-kit delivery with the verified unsigned 0.3.1 installer.

### NEXT-09 · Studio rejects Google and Microsoft Authenticator codes

**Status — Verified; owner interactive acceptance passed December 13, 2026.**

**Observed** — The owner entered setup keys into Google Authenticator and Microsoft Authenticator, but Studio rejected the generated six-digit codes from both. Studio currently maps 32 random bytes to 52 Base32 characters with random unused padding bits. Its RFC test uses a canonical 32-character secret, and browser enrollment derives expected codes with Studio's own TOTP implementation, so application interoperability is not independently tested.

**Expected behavior** — Generate a canonical 20-byte, 32-character Base32 secret. Display a standard `otpauth://totp/` enrollment URI as a locally generated SVG QR code by default, with manual entry as fallback. Use issuer **Fire Alarm Design Studio**, SHA-1, six digits and 30 seconds. Never send the secret to an external QR service or expose it after enrollment. Preserve challenge limits, verification, recovery-kit delivery and existing enrolled factors.

**Acceptance checks** — Independently decode generated secrets and calculate expected HMAC-SHA1 TOTP values without production encoding or OTP helpers. Test URI parameters, challenge expiry, attempt limits and time windows. In disposable Windows profiles, scan and enroll with both Google and Microsoft Authenticator, complete a later sign-in with each, and verify manual fallback. Do not retain secrets, QR images, codes or recovery material in evidence. Independent encoding/HMAC, URI, challenge-limit, local QR, manual-key and no-external-request automated checks pass. On December 13, 2026 the owner confirmed Google Authenticator and Microsoft Authenticator QR enrollment, a later sign-in with each, and manual enrollment with the verified unsigned 0.3.1 installer.

### NEXT-10 · Launcher retains a stale shutdown message after service exit

**Status — Verified; owner interactive acceptance passed December 13, 2026.**

**Observed** — The launcher showed **Waiting for local storage to finish. Please try closing again.** while the browser reported the local service unavailable. Read-only inspection found no listener on port 4317; the remaining Node process belonged to another application. The launcher could then be closed normally after its service had exited.

**Expected behavior** — A canceled or timed-out close must leave accurate launcher state and controls. When the service later exits, always clear the waiting state and report that the service stopped, including when a close was previously attempted. Never leave a stale storage warning after exit. Preserve graceful storage flushing and do not force termination while the service is still active.

**Installer addition** — The finish page must offer **Launch Fire Alarm Design Studio**, checked by default. Selected launch starts Studio after interactive setup; clearing the checkbox does not. Silent test installations do not auto-launch.

**Acceptance checks** — The synthetic original-event reproduction failed for the stale waiting message before implementation. Both launcher tests now pass, covering delayed exit, canceled confirmation, graceful close, unexpected exit and fresh-instance state; both installer-source tests and TypeScript also pass. The launcher now reports **The local service stopped. You can close this window.** after a stop-requested delayed exit and disables **Open workspace**. The finish-page launch checkbox is checked by default and silent installations suppress launch. Clean local verification passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The development bundle passed packaged startup, orderly shutdown and persisted-project checks. Hosted push run 49176949406 and PR run 49176954948 each passed all 50 Node tests, 21 Edge scenarios and 16 retention combinations plus packaging and disposable installer verification. The selected unsigned installer matches its hosted and sidecar SHA-256 F19202148C6E59263E993E06E414288B421A9A31325CABE6861E64EBA32B6453. On December 13, 2026 the owner reported that all interactive checks passed: delayed close with stopped status and disabled Open workspace, canceled close, normal restart with project persistence, installer default, selected launch and cleared opt-out. NEXT-10 is Verified. Only the overall Pass result was recorded; no secrets, screenshots, credentials, recovery material or account databases were retained. The approved specification is docs/superpowers/specs/2026-12-13-launcher-shutdown-installer-launch-design.md.

## 0.1.0 testing feedback · December 12, 2026

The 0.1.1 patch addresses these items incrementally. See CHANGELOG.md for verified results. The first three entries describe problems encountered during testing. The remaining entries describe missing capabilities. The order below groups similar issues. The NEXT IDs stay fixed for follow-up work and test evidence.

### 0.1.1 verification record

Build c6c2944 passed Windows push 49061704280 and PR 49061707917. All 23 Node tests, 11 browser scenarios and 16 retention combinations passed, including editor handover and reload. Silent setup passed both scopes, populated upgrade, shortcut checks, Program Files reinstall and removal. Local ZIP, EXE and checksum file matched. The owner confirmed the interactive repair worked on December 12, 2026. Recent project access and interactive uninstall retention remain unconfirmed.

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer. A launcher version alone cannot confirm successful setup. Check the corrected interactive flow separately.

- **NEXT-01–03** — Both hosted jobs on 06f65d8 passed an upgrade from the original populated installer, both install scopes, shortcut combinations, reinstall and silent removal. All 16 retention combinations passed on isolated profiles. The interactive elevation flow, removable media, visible prompts and custom installations still need hands-on checks.
- **NEXT-04** — Icons are embedded in setup and the launcher and assigned to shortcuts. Check the shell, taskbar, pinned items and installed PWA at different display scales.
- **NEXT-05** — PDF text, local OCR, ratio confirmation, editable door width and detail-specific calibration are implemented. Graphic scales and dimensions provide manual references only. Unlabelled graphics, title block layout and OCR accuracy on field plans need further work.
- **NEXT-06** — Both modes now provide the same offline worksheet and issue links. The model covers one manually entered battery bank and supply, specific circuit assignments, one-way lengths, conductor rating comparisons and an optional end-loaded DC radial estimate. It cannot verify ratings, compatibility, wiring topology, code requirements or the suitability of conductors. See [engineering limits](ENGINEERING.md).

### Reported problems

#### NEXT-01 · Windows installation location and permissions

**Observed** — The destination was unclear. Choosing `C:\Program Files\Fire Alarm Design Studio` in the per-user installer produced “Error 5: Access is denied.” The 0.1.0 default is under the user's local Programs folder. The installer starting beside its own executable has not been confirmed.

**Current workaround** — Keep the suggested per-user destination for the unsigned 0.1.0 build.

**Expected behavior** — Offer **All users** and **Just me**. Default an all-users installation to the Windows Program Files folder under `Fire Alarm Design Studio` and request elevation when needed. Use `%LOCALAPPDATA%\Programs\Fire Alarm Design Studio` for a per-user installation. Offer that option if elevation is unavailable or declined. Allow a custom destination. Check permissions and disk space before writing. Verify that launching from Downloads, Desktop or a USB drive does not change the default.

Keep each user's settings, database and working data under `%LOCALAPPDATA%\Fire Alarm Design Studio`. Detect previous installs, including the 0.1.0 development data under `%LOCALAPPDATA%\Fire Alarm Design Studio Dev\Data`. Verify a backup and recovery path before migration. Preserve projects, revisions, preferences and custom locations without silently merging profiles.

#### NEXT-02 · Confusing Start Menu folder and shortcut selection

**Observed** — Setup displays an unexplained `(Default)` Start Menu folder. The current build creates a Start menu entry automatically and offers a separate desktop option.

**Expected behavior** — Replace that screen with **Create shortcuts**. Offer independent **Start menu** and **Desktop** checkboxes, both selected initially. Show **Fire Alarm Design Studio** as the name. Verify all four combinations, the correct user scope, and no duplicates or lost choices on upgrade.

#### NEXT-04 · Missing Windows icon

**Observed** — The Start menu shortcut lacked the product icon. Check the other surfaces individually.

**Expected behavior** — Use the existing red-and-white flame in `public/mark.svg` to create a multi-resolution Windows ICO and appropriate web icons. Verify the launcher executable and window, Start menu, desktop, taskbar and pinned shortcut, Installed Apps, installer, uninstaller, browser tab and installed PWA. Check common display scaling settings, restart, upgrade and reinstall.

### Missing capabilities

#### NEXT-03 · Uninstall with selective data retention

**0.1.0 behavior** — The 0.1.0 uninstaller leaves the profile data in place. It does not offer retention choices.

**Expected behavior** — Ask **What would you like to keep?** Offer four independent choices, initially selected, for settings and preferences, saved projects and drawings, downloaded catalogs and references, and backups. Show what will be removed and where. Require explicit confirmation before permanently removing user data.

Stop the application's own processes safely. Remove the program, shortcuts, app-specific registrations, caches and any services owned by this installation. If the user chooses full removal, remove the remaining app-owned data within the selected scope. Protect external originals, unrelated files, shared browser profiles and other users' data. Report anything that could not be removed. Test selective retention, full removal, clean reinstall, restoration of retained data and an actual upgrade from a populated 0.1.0 installation.

#### NEXT-05 · PDF scale detection and inch-based calibration

**0.1.0 behavior** — Calibration requires two manually selected points and an entry in decimal feet.

**Expected behavior** — Check each page and detail for scale bars, dimensions, title blocks and scale text, including scanned pages where possible. Highlight the evidence, confidence and conflicts. Ask the user to confirm any suggested scale. Support different scales on one page and across pages. Do not automatically apply a scale to a resized drawing.

If the scale is missing or unreliable, ask **Would you like to calibrate the drawing using an exterior door opening?** Offer a door opening, another known dimension or skipping for now. Let the user mark both endpoints. Suggest **38.28 inches** (3.19 decimal feet) as an editable user preference. Door widths vary. Never treat the suggested value as a verified dimension or a universal standard.

Default calibration to inches, accept fractions such as `36 1/2`, remember the preferred reference width, and allow recalibration. Track the reference and its verification state. Keep dependent results unresolved without a confirmed scale and invalidate stale results immediately. Test conflicting, mixed and missing scales, scans, coincident points, fractional input and reopening older projects without changing physical dimensions.

#### NEXT-06 · Calculations dashboard and battery sizing

**0.1.0 behavior** — The editor has no battery calculations or Calculations dashboard. The review list reports missing evidence.

**Expected behavior** — Add a visible **Calculations** toolbar button in both modes. Start with battery sizing and standby and alarm current. Include NAC voltage drop and loading, SLC capacity and address use, auxiliary power, power supply sizing, conductor selection, estimated wire length, expansion reserve, warnings and failures. Distinguish plan length from installed wire estimates.

Simple mode should show results, remaining capacity, issues and next actions. Advanced mode should also show inputs, units, intermediate values, formulas, device and circuit contributions, assumptions, limits and source revisions. Use a shared deterministic offline engine, tie results to project revisions, mark stale results immediately and recalculate after edits.

Keep the 10% expansion reserve in [section 28 of the master prompt](MASTER_PROMPT.md#L263) distinct from code, listing and manufacturer requirements. Verify authoritative inputs and applicable rules. Do not infer loads, topology, required durations or compatibility from generic symbols. Identify missing inputs with links to the affected items. Return **Insufficient Information** or **Requires Professional Review** when evidence is missing. Never show unimplemented checks as passing.

Verify battery sizing, overloads, voltage-drop boundaries, reserve rounding, missing and conflicting inputs, recalculation and mode consistency against independently derived expected results. Retain professional review and submission gates.
