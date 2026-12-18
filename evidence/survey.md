# 0.7.0 M5 existing-system survey implementation evidence

## December 17, 2026 · Implementation complete; owner acceptance pending

- Branch/worktree: `dev/0.7.0-incomplete` in `artifacts/worktrees/survey-0.7.0`.
- Specification: `docs/superpowers/specs/2026-12-17-m5-existing-system-survey-design.md` (owner-approved December 17, 2026, "approved", checkpoint `9fcb047`).
- Plan: `docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md` (owner-approved December 17, 2026, "YES" in direct response to the plan-approval request, checkpoint `d1af557`), executed inline without subagents.
- Application/source specification/project schema: `0.7.0` / `0.1.0` / `1`; no project or catalog database migration.
- Implementation head (remote-matched): recorded in HANDOFF.md after the Task 7 checkpoint; see the commit list below.
- All prior version branches and the merged 0.6.0 state on `main` are untouched. A separate 0.7.0 draft PR remains pending; no merge is authorized.
- All fixtures are synthetic. No real manufacturer data, production NFPA content, real-equipment enablement, photos (deferred post-release by owner decision; FAS-063 stays partially open), deficiency capture (FAS-065 deferred), or professional approval is included.

## Task-by-task red/green record

| Task | Commit | Red observed | Green result |
|---|---|---|---|
| 1 Sealed survey contracts + fixtures | `30699eb` | `ERR_MODULE_NOT_FOUND: ../shared/survey.ts` | Survey tests 5/5; full Node 222 pass / 2 environmental; TypeScript clean |
| 2 Project `survey` field + acceptance builder | `4217833` | `ERR_MODULE_NOT_FOUND: ../shared/surveyAcceptance.ts` | Survey tests 8/8; full Node 225 pass / 2 environmental; TypeScript clean |
| 3 Server survey intent | `ecc42fb` | `validateSurveyAcceptance` not exported | Survey tests 12/12; focused projects/engineering/equipment 41/41; full Node 229 pass / 2 environmental; TypeScript clean |
| 4 Client transaction + survey mode UI | `047bdff` | No `Survey` button in Chromium (calibration succeeded first) | `tests/survey.spec.ts` 1/1; full Chromium 60/60 zero skips; Node 229 / 2 environmental |
| 5 Status marking + SVG legend | `0bb08a5` | No `survey-legend` element (marking flow already worked) | Survey spec 2/2, stable 6/6 across `--repeat-each=3`; full Chromium 61/61 zero skips |
| 6 Edge/failure browser coverage | `ba89923` | Scenario-first against implemented paths; no production change needed | Survey spec 7/7; full Chromium 66/66 zero skips; TypeScript clean |

The 2 Node failures in every run are `spawnSync pwsh ENOENT` in `tests/office.test.mjs` (PowerShell 7 unavailable this session) — a previously recorded environmental limitation, not a code regression.

## Deviations from the approved plan (all recorded in CHANGELOG.md)

- `verifySnapshot` in `shared/survey.ts` is called with an explicit `SurveyDeviceRecord | SurveyPathwayRecord` type parameter; TypeScript cannot infer the generic from the envelope union. No behavior change.
- The fresh `survey-0.7.0` worktree required `npm ci --ignore-scripts` plus the full build before the suite could run (`dist/coverage.json` is an untracked build artifact; old worktrees carried their own `node_modules` and `dist`). The system npm (Node 24.21.0) installed dependencies; all verification ran under the recorded Node 24.19.0 binary.
- The save-command staging/revision guard in `server/api.ts` also rejects `survey` on revision 0 (mirroring placement/equipment); the plan text only extended the historical-restore expression.
- Task 3 tests: the calibrated-floor variant reuses the base project ID (`surveyProject()` mints a fresh project ID per call, tripping the identity check before the calibration check), and the save-API test acquires the editor lease after project creation (required for revision > 0, as in `tests/projects.test.mjs`).
- The pathway icon is the already-imported lucide `Waypoints`; the plan's `Route as RouteIcon` would collide with the design `Route` type import (the plan pre-authorized this fallback).
- The toast **Finish** button also shows for the Survey pathway tool (previously gated on `painting` only; the scenario clicks Finish), and the instruction toast gained Survey/Survey-pathway texts (the device fallback rendered an empty label).
- Editor prop bindings matched the plan (`p`, `f`, `rev`, `actor`, `readOnly`, `store`) — no deviation needed.
- Task 5 scenario: mark clicks target list rows by status (`em` text) instead of first/last button position. Superseded records drop out of `currentSurvey`, reordering surviving rows after the first mark, and `toContainText('relocated')` also matched the `Mark relocated` button label; the positional plan clicks nondeterministically marked the same device twice (observed in both directions across runs before the fix; stable 6/6 after).
- The `catalogModel` pin shape (`{ package: PackagePin; modelId; modelRevision }`) was corrected in the plan document itself before implementation (imports `packagePinSchema` from `./catalog.ts`); no in-flight deviation.

## Observed verification (implementation head, Task 7 run)

Using the recorded Node 24.19.0 binary (`artifacts/runtime/m4-node/node_modules/node/bin/node.exe`); logs `artifacts/diagnostics/survey-local.log` and `survey-e2e.log`:

- TypeScript `--noEmit`: passed.
- Production build (`vite build`, icons, OCR assets, cache): passed; existing nonfatal chunk/dynamic-import warnings remain.
- Node: 231 tests — 229 pass / 2 fail, both `spawnSync pwsh ENOENT` environmental (see above).
- Chromium: 66/66 passed, zero skips (59 inherited + 7 new survey scenarios).
- `scripts/status.mjs` regeneration and `--check`: passed. `git diff --check`: passed.
- `npm ci --ignore-scripts` completed in the fresh worktree with zero vulnerabilities.

Hosted Windows checks: push run 50181580274/job 154755576004 succeeded at verification-docs head `eca92f7`, and run 50183687679/job 154762886503 succeeded at handoff head `aedf101` with draft PR #11's required check passing via that run (no separate pull_request-event run was created by GitHub; see `evidence/recovery.md`). Fresh-clone recovery and the interrupted/disconnected rehearsals are recorded in `evidence/recovery.md` (log `artifacts/diagnostics/survey-recovery.log`).

## Owner acceptance bundle (December 17, 2026)

Unsigned portable development bundle built at handoff head `d2cff3d` for the acceptance walkthrough below: `artifacts/Studio-AqPGBu` (git-ignored) with `Studio.exe`, bundled Node v24.19.0 (verified — Argon2-capable), rebuilt `dist`, `service.mjs`, notices and START.txt; `tests/package.mjs` smoke test passed. Build/packaging was run directly with the recorded 24.19.0 binary because the session PATH `node` is the Kimi Electron shim (24.21.0), which fails packaging and would bundle the wrong runtime; the official Node.js v24.19.0 LICENSE was fetched from `nodejs/node` and placed beside the runtime `node.exe` (the npm-installed runtime lacked it). Not a release; no installation or production use authorized.

## Amendment 1 — Simple/New-construction marking gate (December 17, 2026)

Owner directive during item 4: relocated/demolished marking is for remodels & additions and must not show in Simple mode for New construction projects. Implemented test-first (red: `Mark relocated` visible in Simple + New construction before the fix) — the panel gates marking actions on `advanced || project.work === 'Existing system'` (`src/Survey.tsx`, `advanced` passed from `src/Editor.tsx`). Presentational only; data model, server, sheet and legend unchanged. Two new Chromium scenarios (New construction hide + Advanced reveal round-trip; Existing system Simple reveal); the marking scenario now creates an Existing system project. Survey spec 9/9; full-suite results recorded in `artifacts/diagnostics/survey-marking-gate.log`. One full-suite integration failure observed and fixed before green: the New-construction scenario assumed the Simple default, but the server-side mode preference leaks across serial spec files (placement.spec leaves Advanced set; `workers: 1`) — the scenario now pins Simple explicitly and asserts `aria-pressed`, matching the worksheet/workspace spec pattern. Final: TypeScript clean, production build clean, Node 229 pass / 2 recorded environmental (`spawnSync pwsh ENOENT`), Chromium 68/68 zero skips, status/diff clean. Spec Amendment 1 appended. Acceptance bundle rebuilt at the amended head: `artifacts/Studio-eIgpu6` (unsigned, git-ignored; bundled Node v24.19.0; packaged-service smoke test passed). Item 4 was re-walked by the owner on this bundle and accepted (see checklist below).

## Owner synthetic acceptance checklist — ALL 7 ITEMS ACCEPTED (December 17, 2026)

1. ✅ Accepted December 17, 2026 (owner: "looks good") — create a project, calibrate a floor, capture three existing devices (mixed verified/inferred, one with model/address/circuit/notes, one with no optional fields — confirm it shows "Model unknown"). Verified by the owner in the unsigned acceptance bundle `artifacts/Studio-AqPGBu` at head `d2cff3d`.
2. ✅ Accepted December 17, 2026 (owner: "its ok") — capture a pathway with a label; confirm the gray dashed rendering and label. Verified by the owner in the unsigned acceptance bundle `artifacts/Studio-AqPGBu` at head `d2cff3d`.
3. ✅ Accepted December 17, 2026 (owner: "yes") — confirm surveyed items never appear as design devices/routes and the Calculations results are unchanged by capture. Verified by the owner in the unsigned acceptance bundle `artifacts/Studio-AqPGBu` at head `d2cff3d`.
4. ✅ Accepted December 17, 2026 (owner: "all checks pass") — mark one device relocated, one demolished; confirm marker styles, the four-row legend, and that the history trail (4 sealed records) survives reload. Re-walked after Amendment 1 in the rebuilt unsigned bundle `artifacts/Studio-eIgpu6` at amended head `6d177ca`: the owner additionally confirmed Mark relocated / Mark demolished do not appear for a New construction project in Simple mode, appear in Advanced mode, and the marking flow (Existing system project), marker styles, legend and reload persistence all pass.
5. ✅ Accepted December 17, 2026 (owner: "passed") — confirm Cancel/Escape writes nothing. Verified by the owner in the unsigned bundle `artifacts/Studio-eIgpu6` at amended head `6d177ca`: Cancel and Escape on a staged capture write nothing (no mark, no list entry, no save request).
6. ✅ Accepted December 17, 2026 (owner: "yep" to the recorded basis) — confirm the Survey button is disabled before calibration and for a read-only user. Part 1 (before calibration): owner-verified directly during item 1. Part 2 (read-only user): accepted on automated evidence — the workspace has no read-only user and the owner does not expect one in this single-operator installation; the Chromium scenario "a read-only user sees survey evidence without controls and a direct replay is rejected" (with server-side 403) runs green in every verification, including the amended-head run (`artifacts/diagnostics/survey-marking-gate.log`).
7. ✅ Accepted December 17, 2026 (owner: "pass") — export a backup and confirm it reopens with the survey layer intact. Verified by the owner in the unsigned bundle `artifacts/Studio-eIgpu6` at amended head `6d177ca`: the exported `.fads` backup re-imports and reopens with marks, statuses, dashed labeled pathway, legend and surveyed lists intact.
