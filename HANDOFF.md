# Resume 0.3.0 on dev/0.3.0-incomplete

## M2 development completion

December 13, 2026. Resume on private dev/0.3.0-incomplete at verified checkpoint c8b052e1660d81217ad76481b81b11af87000508 or the later hosted-evidence checkpoint recorded in Git. Application 0.3.0, specification 0.1.0, schema 1. No SQLite migration, owner-PC installation, merge or release.

M2 development now covers import fidelity within documented limits, offline reviewable architectural identification, calibrated multi-floor tracing, revised-plan comparison with retained originals and unchanged design geometry, and current-sheet SVG/print output. FAS-034, 035, 036, 037 and 114 are Awaiting verification. Identification is evidence-assisted; DXF entities are bounded; raster differences need visual review; no automatic engineering change or approval is implied.

Use the isolated checkout C:\Coding Projects\OnGuardBOS\fire-alarm-design-studio. Do not edit or overwrite the divergent OneDrive checkout. Use the workspace-local Node 24.19.0 and PowerShell 7.5.4 runtime described in evidence/m2.md; the default embedded Node lacks Argon2 support. Run npm ci --ignore-scripts and npm run verify before further changes.

Full local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips after clean dependency installation. See evidence/m2.md for the corrected import scenario and actual results.

Hosted push run 49147490838 and PR run 49147495324 each passed 44 Node tests, 20 Edge scenarios and all 16 retention combinations, plus packaged and disposable installer verification. No failures or skips. See evidence/m2.md.

Next - Obtain independent review. Preserve earlier private draft PR 1 and separate 0.3.0 draft PR 2; do not merge until review passes. The separate office workstation test and professional engineering approval remain pending. See evidence/m2.md and the implementation plan at docs/superpowers/plans/2026-12-13-milestone-2-plan-revisions.md.

See [M2 verification](evidence/m2.md). Follow AGENTS.md and ADR 005. Keep installed 0.1.1 and the existing profile untouched. The shared OneDrive checkout has read-only Git metadata at 26923ac. Compare normalized source blobs against the actual GitHub development head before editing. Use the isolated matching checkout if available. Direct GitHub shell DNS failed. Use the private connector with an expected parent and verify the returned tree and head. See evidence/recovery.md for previous recovery drills.
