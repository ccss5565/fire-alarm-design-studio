# Changelog

## 0.1.1 · In development · December 12, 2026

- **NEXT-01** — Added a separate local profile with a verified SQLite backup and restore for 0.1.0 data. Existing destination databases remain intact. Simple and Advanced mode preferences now live separately from the project database.
- **NEXT-04** — Generated multi-size Windows and PWA icons from the flame artwork. The launcher uses the embedded icon.
- **Verification** — The original 13 tests passed before edits. Four new checks passed for migration, corrupt input, preferences and icon sizes.
- **NEXT-01–03** — Added per-user and all-users setup, destination checks, shortcut choices and interactive retention controls. All 16 synthetic retention combinations passed locally. Silent removal preserves user data.
- Expanded device hit areas after a saved Advanced mode exposed a gap between labels and symbols.
- **Installer checks** — The first Windows build compiled but returned exit code 1 on upgrade. Added per-invocation logging and explicit date separators for the destination probe.
- **Installer rerun** — Both Windows jobs passed on 06f65d8 after the probe fix. Tested a populated 0.1.0 upgrade, both install scopes, four shortcut combinations, reinstall and silent removal. Interactive visual checks remain open.
- **NEXT-05** — Added per-page scale suggestions from PDF text and offline English OCR. Ask before applying a ratio, offer editable inch or fractional measurements, remember the door width, and allow separate scaled details. Lengths crossing detail boundaries stay unresolved. The synthetic scan test now selects the suggestion button even when the recognized text matches the ratio.
- **Packaging** — Corrected the OCR license file name after local packaging stopped on a missing notice. All 15 Node checks and seven browser scenarios had passed.
- **Pending** — Calculations, independent review and remaining Windows visual checks.

## 0.1.0 · Unreleased development

Preserved the original 0.1.0 working draft, established a private development branch, traceability ledger, verification workflow and project boundaries.

Local SQLite revisions, shared drawing workspace, synthetic samples, editable geometry, calibration, review findings, visible SVG and project backup import/export.

Added original-backed images and PDF pages, plus a limited straight-line DXF preview.

Bundled development runtime and Windows launcher. Added private CI packaging and installation checks.

Recorded the first tested unsigned Windows development installer and isolated clone verification in [the evidence log](evidence/0.1.0.md).
