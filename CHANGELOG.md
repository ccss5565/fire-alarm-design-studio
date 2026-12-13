# Changelog

## 0.1.1 · In development · December 12, 2026

- Restored UTF-8 punctuation after the remote status comparison failed on b29f0d1. Local status check passed.
- Windows 0.1.1 at 183a863b55751343406e670f2aee1ddb81736e13 passed push 49059637166 and PR 49059640306. Push passed 21 Node tests, nine browser scenarios, both scopes, four shortcut choices, populated upgrade, reinstall and uninstall. Local Edge launch failed and Chrome timed out. See evidence/installer-retry.md. Independent local checksum pending.

- Earlier attempt at 0.1.1 NEXT-01–06, base 26923ac, spec 0.1.0, schema 1 unchanged. Both Windows jobs 49037430058 and 49037433787 failed at step 12. Removed duplicated fixture code inside the icon expression in windows/verify-installer.ps1. Parser errors fell from eight to zero. npm ci hit EPERM, initial verification lacked tsc. Offline npm install restored tools. Type check, 21 tests and build passed. Browser retry encountered port 46218 in use. Hosted verification and installer digest pending. Local Git metadata read-only. Reconcile with remote before continuing to M1.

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
