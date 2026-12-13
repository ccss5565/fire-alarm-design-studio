# One-Time Setup Code Clipboard Design

**Date:** December 13, 2026  
**Application:** 0.3.1  
**Branch:** `dev/0.3.1-incomplete`  
**Tracked issue:** NEXT-07  
**Status:** Approved design; implementation complete; awaiting interactive verification

## Purpose

Make first-administrator setup usable without manually transcribing the one-time code. The Windows launcher must support mouse selection, native Ctrl+C, an accessible **Copy setup code** action, and ordinary Ctrl+V into the existing browser field while preserving the one-time setup and authentication boundaries.

This is a development-only change for synthetic accounts and disposable profiles. It does not change the setup-code generation, credential rules, authenticator enrollment, recovery, project schema, or release gates.

## Observed behavior

`windows/Studio.cs` appends the setup code to a WinForms `Label`. A label does not provide text selection or native copying, and the launcher has no copy action. The browser's **Setup code** input already uses `autoComplete="off"`; service tests already verify rejection of an incorrect setup code.

NEXT-08 and NEXT-09 are Verified and remain unchanged. NEXT-10 launcher shutdown state is a separate task.

## Approaches considered

1. **Read-only text field and copy button — approved.** Native WinForms selection, keyboard, clipboard, and accessibility behavior meet the requirement with a small focused change.
2. **Copy button only.** Rejected because it would not support mouse selection or Ctrl+C.
3. **Custom selectable label.** Rejected because custom keyboard and accessibility behavior would be less reliable than native controls.

## Launcher presentation

Add a first-run panel to the existing launcher. It appears only while the local service reports that administrator setup is required.

The panel contains:

- the label **First administrator setup code**;
- a single-line read-only `TextBox` containing the exact setup code;
- an accessible button named **Copy setup code**;
- the existing status area for concise copy confirmation or fallback instructions.

The text field must support mouse selection, Ctrl+A, Ctrl+C, tab navigation, and ordinary read-only text inspection. It must not accept edits or expose a password-style mask because the user must confirm the value while enrolling. No autofill or persistent browser storage is added.

The launcher may grow vertically while the panel is visible. Existing **Open workspace** and **Stop and close** controls remain visible and usable. Normal startup without first-run setup retains the existing compact presentation.

## Setup-code lifecycle

Keep generating the code in the launcher and passing it only through the existing `STUDIO_SETUP_CODE` child-process environment variable.

When service output reports **Administrator setup required**, populate the read-only field with the exact code and show the panel. When service output reports ordinary startup without setup, clear and hide the panel. Also clear and hide it if the service exits, so a stale launcher cannot continue presenting an old code.

Do not write the code to logs, files, console output, accessible names, screenshots, test artifacts, or browser storage. The code remains visible only in the dedicated first-run field until it is cleared.

## Clipboard behavior and errors

The **Copy setup code** button copies the exact field value using the native Windows clipboard. On success, show:

> Setup code copied. Paste it into the Setup code field in Studio.

Do not repeat the code in the confirmation.

If clipboard access fails, leave the code available in the read-only field and show:

> Copy failed. Select the setup code and press Ctrl+C.

The fallback must not log the exception or code. Clipboard failure does not stop the local service, close the launcher, or alter identity state.

The browser input remains an ordinary text input with `autoComplete="off"`. Ctrl+V must paste the complete value without trimming or changing its characters. Existing server-side validation remains authoritative for incorrect codes.

## Test strategy

### Focused Windows UI regression

Add a test-only C# harness and a Node test runner that compile the production launcher source with the harness. The harness uses a synthetic setup code and does not start the service, open a browser, install Studio, or access an existing profile.

Exercise the actual launcher controls and methods:

- the setup field exists, is read-only, and contains the exact synthetic value;
- native selection/copy places the complete value on the clipboard;
- the copy button places the same value on the clipboard and shows confirmation without repeating it;
- the ordinary-startup and service-exit paths clear and hide the field and copy action;
- normal launcher layout retains its existing open and close controls.

The test runs in an STA thread because Windows clipboard access requires it. Any test clipboard content is synthetic and is overwritten or cleared before the harness exits.

### Existing and full verification

Run the focused launcher test before implementation and confirm it fails because the selectable field and copy action do not exist. After implementation, run the focused test, account/service tests, TypeScript, the complete Node and browser suites, and Windows packaging. The existing incorrect-code service check must continue to pass.

Record exact test totals and the packaged executable hash. Hosted Windows verification must compile the same launcher and run the same focused regression in a disposable runner.

### Required interactive Windows acceptance

With the verified unsigned 0.3.1 build and a fresh disposable profile:

1. Select the setup code with the mouse and copy it using Ctrl+C.
2. Paste it into **Setup code** using Ctrl+V and confirm the complete value is accepted.
3. Repeat first-run setup using tab navigation and **Copy setup code**, then paste and complete enrollment.
4. Confirm the copy confirmation appears and does not repeat the code.
5. Paste an incorrect synthetic code and confirm setup still rejects it.
6. After administrator enrollment, confirm the launcher no longer exposes the setup-code field or copy action.

Record only pass/fail results and sanitized errors. Do not retain actual setup codes, clipboard captures, credentials, authenticator secrets, recovery kits, screenshots containing secrets, or account databases.

## Acceptance criteria

NEXT-07 is development-complete after focused and complete automated checks pass. It remains awaiting interactive verification until native selection, button and keyboard copying, successful paste, incorrect-code rejection, confirmation, and post-enrollment clearing pass on Windows. No merge, release, schema migration, or professional engineering approval is implied.
