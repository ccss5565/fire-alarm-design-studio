# Resume 0.3.0 on dev/0.3.0-incomplete

## M2 floor geometry

FAS-098 and 337. Created dev/0.3.0-incomplete at 8b0116f. Owner requires a separate branch for every version including patches. Updated AGENTS.md, RELEASE.md, .github/workflows/verify.yml, scripts/check-recovery.mjs and tests/recovery.test.mjs. Preserve earlier branches and PR 1.

December 13, 2026. Base 8b0116f74693ea261996bd5427f3c344da5a62b8. Application 0.3.0, specification 0.1.0, schema 1. No migration, deployment or release.

FAS-036 and 114. Tracing and floor edits passed local verification with 36 Node and 15 Chromium cases. Fixed a shared detail corner and a layer dialog that closed on toggle. Hosted checks pending.

Changed CHANGELOG.md, DATABASE.md, ENGINEERING.md, HANDOFF.md, PROGRESS.md, README.md, REQUIREMENTS.md, STATUS.md, TASKS.md, TESTING.md, evidence/current.json, evidence/m2.md, package-lock.json, package.json, shared/design.ts, shared/electrical.ts, shared/geometry.ts, src/Calculations.tsx, src/Editor.tsx, src/Plan.tsx, src/Sheet.tsx, src/style.css, tests/geometry.spec.ts, tests/geometry.test.mjs, windows/START.txt, windows/Studio.cs.

Next - Finish FAS-034 and 035 import fidelity and offline identification, then FAS-037 revised-plan comparison. Private draft PR 1 stays open. Keep the separate office test pending. Release and qualified review remain open.

See [M2 verification](evidence/m2.md). Follow AGENTS.md and ADR 005. Keep installed 0.1.1 and the existing profile untouched. The shared OneDrive checkout has read-only Git metadata at 26923ac. Compare normalized source blobs against the actual GitHub development head before editing. Use the isolated matching checkout if available. Direct GitHub shell DNS failed. Use the private connector with an expected parent and verify the returned tree and head. See evidence/recovery.md for previous recovery drills.
