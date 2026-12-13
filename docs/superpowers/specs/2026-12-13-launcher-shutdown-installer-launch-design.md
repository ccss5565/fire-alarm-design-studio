# NEXT-10 Launcher Shutdown and Installer Launch Design

December 13, 2026

## Owner-approved scope

Correct the Windows launcher's stale shutdown state after a delayed service exit and add a finish-page **Launch Fire Alarm Design Studio** option to the installer, checked by default. The owner approved the minimal event-state approach and expressly requested the installer addition. Do not replace graceful shutdown with forced termination or rewrite the launcher as an asynchronous state machine.

Application `0.3.1`, specification `0.1.0`, project schema `1`. Continue inline on `dev/0.3.1-incomplete`; preserve draft PRs 1, 2 and 4, all installations and all profiles. NEXT-07, NEXT-08 and NEXT-09 remain Verified. No migration, merge, release or owner-PC installation is authorized by this design.

## Evidence and root cause

The launcher currently sets `stopping = true`, closes the service's standard input and waits five seconds when a close is confirmed. If the service remains active after that wait, the launcher cancels the close and displays **Waiting for local storage to finish. Please try closing again.**

When the service later exits, its `Exited` handler clears the setup-code panel and then immediately returns when `stopping` is true. That return skips both `open.Enabled = false` and the service-stopped status update. This deterministically leaves the waiting message and stale controls after the process has exited, matching the owner's observation. The server's desktop standard-input handler awaits `app.close()`; no evidence indicates a storage-engine defect or justifies forced termination.

## Launcher state design

Preserve the existing `stopping` flag as **stop requested**, including after a timed-out close. Late service output must remain suppressed while that flag is set so it cannot reopen a browser or restore stale controls.

Extract named production close and service-exit methods used by the actual WinForms event handlers so the native harness can exercise the same transitions without duplicating them. Keep test instrumentation outside production behavior; no environment-variable test branches or production mocks.

### Running service and canceled confirmation

When **Stop and close** is activated while the service is running and the workspace is available, retain the existing storage-save confirmation. If the user declines, cancel the close and preserve the current status, enabled workspace control and running service. Do not set the stop-requested flag or close standard input on this path.

### Delayed exit

After confirmation, close standard input once and wait for graceful exit. If the five-second wait expires, cancel the close, retain **Waiting for local storage to finish. Please try closing again.**, and leave **Stop and close** available. Do not force-kill the process.

When the service subsequently exits, always clear and hide the first-run setup-code panel, disable **Open workspace**, and replace the waiting message with **The local service stopped. You can close this window.** The launcher remains open so the user can close it normally. An exit after a stop request must not take the current early-return path before these updates.

### Unexpected exit, ordinary shutdown and restart

If the service exits without a stop request while the launcher remains open, disable **Open workspace**, clear the setup-code panel and retain the existing unexpected-stop diagnostic. If the service exits within the graceful wait, allow the launcher to close normally. If the service has already exited when the user closes the launcher, allow closure without another stop request.

A new launcher process starts with fresh instance state and starts a new service normally. Do not persist the stop-requested flag or any shutdown message. Preserve service lifecycle, setup-code clearing, profile migration, browser launch and storage-flush behavior outside these transitions.

## Installer launch design

Add one Inno Setup `[Run]` entry for `{app}\Studio.exe` with the standard localized **Launch Fire Alarm Design Studio** description. Use `postinstall`, `nowait`, `skipifsilent` and `runasoriginaluser`; do not use `unchecked`.

This produces a finish-page launch checkbox that is checked by default. Finishing an interactive installation with the checkbox selected starts the installed launcher without keeping setup waiting and without intentionally launching an elevated all-users application. Clearing the checkbox finishes setup without starting Studio. Silent and very-silent installations, including disposable hosted verification, do not auto-launch Studio.

Do not add a second launcher entry, change shortcut behavior, alter installation scope or bypass the existing single-instance mutex.

## Verification design

### Automated regression coverage

Extend the synthetic STA native-launcher harness and its Node runner. Use only synthetic child processes and disposable temporary state; do not access a real profile, open a browser or require the production service.

Before the fix, reproduce the stop-requested-plus-exit path and demonstrate that the waiting message and workspace control remain stale. After the fix, verify:

1. Delayed exit followed by service termination clears the waiting message, disables **Open workspace**, clears setup-code state and leaves **Stop and close** available.
2. Declining the close confirmation leaves the service and workspace state unchanged.
3. Ordinary graceful shutdown closes normally without forced termination.
4. A fresh launcher instance has no stale stop state and can start normally.
5. Existing NEXT-07 setup-code selection, copying, confirmation and clearing checks remain green.

Use bounded waits and clean up every synthetic process in `finally`/test cleanup. Keep any shortened test timeout or confirmation control behind harness-only invocation of the named production methods, not a production test mode.

Add an installer-source regression check that requires exactly one post-install launch entry targeting `Studio.exe`, with `nowait`, `postinstall`, `skipifsilent` and `runasoriginaluser`, and without `unchecked`. Existing installer verification must continue to prove silent setup, both scopes, all shortcut choices, populated upgrade, reinstall, persistence and uninstall behavior.

### Full and hosted verification

Run the focused launcher and setup tests before and after implementation, TypeScript, all Node tests, the production build and all browser scenarios. Build and hash the Windows development bundle and verify packaged startup, orderly shutdown and persistence. Privately push the checkpoint, inspect both hosted Windows runs and record actual suite totals from logs. Download the selected unsigned installer and independently match its SHA-256 to the hosted log and sidecar.

### Interactive Windows acceptance

Using the hash-verified unsigned installer and synthetic/disposable profiles only, verify:

1. The finish page shows **Launch Fire Alarm Design Studio**, checked by default.
2. Finishing with it selected launches Studio; repeating installation and clearing it finishes without launching Studio.
3. A delayed close shows the waiting message only while the service remains active, then changes to the service-stopped message with **Open workspace** disabled.
4. Canceling the close confirmation preserves the running workspace.
5. Normal stop/close and a fresh restart work with project persistence intact.

Record pass/fail text only. Do not retain setup codes, credentials, screenshots containing secrets, clipboard captures, recovery material or account databases. NEXT-10 and the installer addition remain **Implemented; awaiting interactive verification** until these checks pass.

## Documentation and delivery

Update `README.md`, `TESTING.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `STATUS.md` and `evidence/current.json` with actual results and remaining acceptance gates. Keep the PR draft and unmerged. Supply the exact hash-verified installer for owner testing and distinguish automated verification from interactive acceptance.
