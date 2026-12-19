# Resume 0.10.0 on dev/0.10.0-incomplete

## December 19, 2026 · M7 Task 6 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 5 final correction base `d3e8ca4e852b57b1a7978768e0e38e1685ef1a7a` (tree `4892ebc0632544a5224b28dab2bbfc059303da22`). Draft PR #14 remains open and unmerged. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. Task 5's final independent review is clean. Task 6 is implemented; independent Task 6 review is pending. Full report: `.superpowers/sdd/task-6-report.md`.

Changed `shared/equipment.ts`, `shared/equipmentResolution.ts`, `shared/placementDecisions.ts`, `server/engineering.ts`, `tests/equipment.test.mjs` and `tests/equipment-server.test.mjs`, plus continuity/changelog/generated status. Strict wizard and legacy Equipment intents remain separate. Deterministic wizard application uses exact configurations, explicit IDs/timestamps, installed evidence, existing-target/NAC eligibility and full-route evaluation. It changes only allowed device-load fields, never repairs route membership, and adds no device, placement decision or run. Placement-linked changes and stale selection bindings fail closed; identical refresh reuses the exact bound selection. The server independently reconstructs and structurally compares the complete project including engineering and ordered arrays. The configured-group schema moved to Equipment with a compatible resolver re-export to avoid a module cycle; `projectEqual()` is exported for structural tests.

Direct Node 24.19.0 results: pre-edit focused baseline 84/84; RED 53 tests / 27 pass / 26 fail; focused GREEN 61/61; Equipment/engineering/placement regressions 121/121; TypeScript clean. Full Node 428/431 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher `Clipboard.GetText()` / `ExternalException` failure. Production build passed; existing chunk/module-directive warnings remain and the new static Equipment-to-placement import adds a dynamic-import warning. Clean installation added 83 packages with zero vulnerabilities. The initial full verification timed out during Node and is not counted as passed. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task6-*.log`; final local/remote SHA record: `artifacts/diagnostics/m7-task6-checkpoint.log`.

Next - Review Task 6 and confirm its final private local/remote commit SHA in the ignored checkpoint log, then execute Task 7 only within the approved plan. Do not add wizard UI, combined placement+Equipment Accept, acceptance recovery/ledger or migration here. Real evidence-preview configurations and pairings remain Unknown/blocked. No merge, release, installation, real-equipment enablement or engineering approval.

## December 19, 2026 · M7 Task 5 second review correction implemented, final follow-up pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched correction base `550fb8a9d5fb0999864567830155d6f29d0cf912`. Draft PR #14 remains open and unmerged. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. The sole retained Important finding is corrected; final follow-up review is pending. Original report and both correction records: `.superpowers/sdd/task-5-report.md`.

Changed only `shared/placement.ts`, `tests/placement-decisions.test.mjs` and continuity/changelog/generated status. `v2ApplicableEvidenceMatches()` now requires both sorted identity/cardinality equality and order-independent canonical content equality for sealed applicable facts and referenced sources versus retained Equipment evidence. Seven same-ID probes cover fact value, unit, allowed placement-only conditions, verification, source reference, locator and source title. The server’s existing fact/source content loops were not changed or weakened. Fixed v1 smoke/M6 digests and real Unknown/blocked controls pass unchanged.

Direct Node 24.19.0 results: second-review RED 8 tests / 0 pass / 8 fail, with all seven leaves demonstrating passing numeric replay; GREEN 8/8 for the new group, focused 93/93 and 128/128 including placement/engineering; TypeScript clean; one full Node run 391/394 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher `Clipboard.GetText()` failure. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task5-review2-*.log`.

Next - Re-review this final content-integrity correction and confirm the new private local/remote commit SHA in the appended ignored report. Do not start Task 6 or add wizard UI/combined Accept. Standalone v2 remains refused after evidence validation. No merge, release, installation, migration, real-equipment enablement or engineering approval.

## December 19, 2026 · M7 Task 5 review corrections implemented, follow-up review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 5 base `e109cf0b91a1e61570d26dd1395a1b4ab3aae4ab`. Draft PR #14 remains open and unmerged. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. All six independent Task 5 findings are corrected; follow-up review is pending. Original report and appended correction record: `.superpowers/sdd/task-5-report.md`.

Changed `shared/placement.ts`, `shared/placementDecisions.ts`, `server/engineering.ts`, `tests/fixtures/placement-decision.mjs` and both placement Node suites, plus continuity/changelog/generated status. V2 embedded proposals now require complete canonical replay equality and systematic mirrored-field checks. One shared selected-condition/geometry applicability predicate drives generation and exact applicable fact/source-set checks during finalization and installed-server validation. Synthetic Table A packages now meet Task 1 publication contracts. Wall HS uses the v1 longer-wall center and `min(5%, 0.5 ft)` inward offset. Corrected true-square and explicit encompassing-square boundary controls require exactly `placement-coverage-boundary`. Fixed v1 smoke/M6 digests and replay remain unchanged.

Direct Node 24.19.0 results: review-fix RED 85 tests / 43 pass / 42 fail (36 leaf probes and six parents; one findings setup error corrected explicitly); category GREEN 27/27, 18/18 and 7/7; focused GREEN 85/85 and 120/120; TypeScript clean; full Node 383/386 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher `Clipboard.GetText()` failure. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task5-review-*.log`.

Next - Re-review the corrections and confirm the new private local/remote commit SHA in the appended ignored report. Do not start Task 6 or add wizard UI/combined Accept as part of this correction. Standalone v2 remains refused after evidence validation. Positive HS Table A cases are synthetic only; real evidence-preview configurations and pairings remain blocked. No merge, release, installation, migration, real-equipment enablement or engineering approval.

## December 19, 2026 · M7 Task 5 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 4 base `b7063fb6950f6abcb25a1ec35b39e9cf14642c34`. Draft PR #14 remains open and unmerged. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. Task 5 is implementation complete and self-reviewed; main-agent review is pending. Full report: `.superpowers/sdd/task-5-report.md`.

Changed `shared/placement.ts`, `shared/placementDecisions.ts`, `shared/engineering.ts`, `server/engineering.ts`, the two placement Node suites and their fixtures. Explicit v1/v2 schemas and raw-version dispatch preserve all legacy v1 behavior. V2 seals exact configuration/resolved evidence, inputs/outputs, deterministic device IDs, NAC assignment and Equipment bindings; offline replay verifies seals and regenerates without catalogs. Finalization independently reconstructs devices and route bindings, verifies selection snapshots, and compares full configurations plus referenced facts/sources. Standalone server Accept rejects v2 after evidence validation because combined acceptance remains a later task. Fixed smoke and M6 strobe controls retain their recorded digests.

Direct Node 24.19.0 results: RED 41 tests / 24 pass / 17 intended failures; finalization-drift RED 0/1 then GREEN 1/1; focused GREEN 42/42 and 77/77; TypeScript clean; full Node 340/343 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher clipboard failure. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task5-*.log`.

Next - Review Task 5 and confirm its final private local/remote commit SHA in the ignored report, then execute Task 6 only within the approved plan. Do not add wizard UI or combined Accept here. Positive HS algorithm cases are synthetic only; real evidence-preview configurations remain blocked. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 19, 2026 · M7 Task 4 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 4 base `3d6829f77e407dfe4e3ecee09f483351bc906583`. Draft PR #14 remains open and unmerged. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. Task 4 is implementation complete and self-reviewed; main-agent review is pending. Full report: `.superpowers/sdd/task-4-report.md`.

Added `shared/wizardElectrical.ts`, `tests/wizard-electrical.test.mjs`, `tests/m7-arithmetic.test.mjs` and four fixtures in `tests/fixtures/electrical.json`. The adapter's async membership digest and synchronous evaluator use identical canonical SHA-256 content. Evaluation calls existing `calculate()` once and selects by exact route ID. Selected current is a Decimal partial subtotal only; full-route load/drop includes all resolved members and stays unavailable when an unselected member is unresolved. Per-NAC/shared-supply capacities remain separate, and missing aggregate inputs are Unavailable rather than Pass. `membershipCurrent` marks stale bindings and `acceptBlocked` is advisory preview state only, not a later-task acceptance implementation.

Direct Node 24.19.0 results: RED 5 tests / 4 pass / 1 expected missing-adapter failure; focused GREEN 42/42; TypeScript clean; full Node 321/324 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher clipboard failure. The initial focused overload expectation was corrected from -40 to the existing continuous-capacity result -50 (100 mA limit, 10 mA reserve, 90 mA usable, 140 mA load); no production code changed for that correction. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task4-*.log`.

Next - Review Task 4 and confirm its final private local/remote commit SHA in the ignored report, then execute Task 5 only within the approved plan. Do not add placement, server, wizard UI or acceptance-builder scope here. No electrical operation changed. Real IPA pairings remain Unknown and blocked; real derived/published currents and the scoped Studio allowance remain unchanged. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 19, 2026 · M7 Task 3 review corrections implemented, follow-up review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 3 base `db3939f66cbbd9b51124079b0cb4c61fdc8ec854`. Draft PR #14 remains open. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. The independent reviewer's three Task 3 findings are implemented; follow-up review is pending. The original report and appended correction record are `.superpowers/sdd/task-3-report.md`.

For `referenced-selections` runs, `currentRunBasis()` now filters the run's original package pins by exact canonical membership in current project pins, preserving original order and ignoring unrelated additions. Missing or changed original pins remain visible through the changed basis and stale result; unmarked historical runs retain every current project package. The real API persistence test imports a publishable configured-model-only synthetic package, saves through revision/lease APIs, restarts the service and compares the complete restored selection and exact configuration identity/digest. One shared `flattenSupplementalConditions()` helper now serves both prior flattening paths without changing fixed historical controls.

Direct Node 24.19.0 results: RED 29 tests / 27 pass / 2 failures, comprising the intended unrelated-package currentness failure and a fixture-only HTTP 400 import rejection. The fixture was corrected to exclude the intentionally incomplete model and to create an empty project at revision 0 before the engineering save; the real API save/restart/reopen test then passed. Focused GREEN 29/29; saved-run/archive regression 38/38; TypeScript clean; full Node 294/297 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher clipboard failure. No new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task3-review-fix-*.log`.

Next - Re-review the corrections and verify the new local/remote commit SHA in the appended correction record, then execute Task 4 only within the approved plan. Do not alter Task 6 wizard/application behavior, real pairings, derived currents or Studio allowances here. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 19, 2026 · M7 Task 3 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 2 correction base `221047747ca852017a4bf61de4039d0b02963d24`. Draft PR #14 remains open. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. Task 3 is implementation complete and self-reviewed; main-agent review is pending. Full report: `.superpowers/sdd/task-3-report.md`.

Selection snapshots additively retain a complete immutable configuration and reject evidence previews or nullable six-key settings. `selectionSettings()` uses only that sealed tuple for new records; historical records retain the assertion/fact overlay. Exact multi-group identity includes package/model/configuration, settings and supplemental conditions, and unions/sorts membership by selection ID and digest. New contexts carry `selectionBasis: 'referenced-selections'`; currentness ignores unrelated additions but detects exact-reference deletion/replacement. Historical unmarked currentness is unchanged. The existing catalog-application context construction awaits asynchronous grouping and adds the marker; no wizard behavior was introduced.

Direct Node 24.19.0 results: RED 29 tests / 21 pass / 8 intended failures; focused GREEN 29/29; saved-run/archive regression 38/38; TypeScript clean; full Node 294/297 with only the two inherited `spawnSync pwsh ENOENT` office cases and unchanged launcher clipboard failure. Historical flat/grouped fixed digests, replay and JSON bytes pass unchanged. Pre-edit verification stopped at the inherited failures and did not run e2e; no new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task3-*.log`.

Next - Review Task 3 and confirm the final private local/remote commit SHA in its report, then execute Task 4 only within the approved plan. Do not add resolver, arithmetic, placement, server or wizard acceptance scope here. Real pairings remain Unknown and blocked. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 19, 2026 · M7 Task 2 review corrections implemented, follow-up review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`, above remote-matched Task 2 base `f64429bb8bf5310cbbe54705a5c9ab273985c151`. Draft PR #14 remains open. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. The independent reviewer's three Task 2 findings are implemented; follow-up review is pending. The original report and appended fix record are `.superpowers/sdd/task-2-report.md`.

Required current mappings now reject facts that omit any applicable selected six-key setting or supplemental condition; established documentary qualifiers remain supported. HS derivation selects exactly one referenced strobe and one horn, never the first of duplicates. Duplicate component references produce blocking `derived-current-unavailable` and no derived value or allowance. Precision assertions prove HS 15 cd has no `configuration-condition-mismatch`, while HS 30 cd has a blocking horn mismatch and still exposes derived 86 mA with `hs-horn-high-2400-t3@1`. Real models remain inspection-only, Unknown and disabled.

Direct Node 24.19.0 results: RED 23 tests / 19 pass / 4 intended failures, with the precision control passing; focused GREEN 54/54; TypeScript clean; one full Node run 286/289 with only the two inherited `spawnSync pwsh ENOENT` office cases and the persistent unchanged launcher clipboard failure. Pre-fix `npm run verify` stopped at those same Node failures and did not run e2e; no new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task2-review-fix-*.log`.

Next - Re-review the corrections and verify the new local/remote commit SHA in the appended fix record, then execute Task 3 only within the approved plan. Do not touch UI/server/placement or later-task scope here. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 19, 2026 · M7 Task 2 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on distinct private `dev/0.10.0-incomplete`, above remote-matched Task 1 base `7f2ca53c422791403124dc9e9685a96ce5b9dfbc`. Draft PR #14 remains open at https://github.com/ccss5565/fire-alarm-design-studio/pull/14. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. Task 1 independent review is clean; Task 2 is implementation complete and self-reviewed, with main-agent review pending. Full report: `.superpowers/sdd/task-2-report.md`.

Task 2 adds the exact configuration resolver and evidence-aware installed-model browser. It verifies package/model/configuration identity and digests, full selected conditions, source/review/unit/mapping allowlists, assertion fact evidence, compatibility and canonical result digests. Legacy `EquipmentGroup` accepts an optional configuration pin while the strict configured schema requires it and all six settings. Browsing retains real HS/P2RLED evidence previews without assertions or a compatibility claim. Real HS derived 70/86 mA and the separate 15 cd Studio allowance never become applied/source facts; P2RLED uses published 35/38 mA RMS directly. Real pairings remain Unknown and blocked.

Verification uses the direct Node 24.19.0 binary. RED: 1 pass / 18 fail with the legacy control passing. Focused GREEN: 50/50; TypeScript clean. Full Node: 282 pass / 3 fail / 285 total — two inherited `spawnSync pwsh ENOENT` office cases plus an unchanged launcher `Clipboard.GetText` failure that also reproduces in isolation. No resolver regression or new e2e result is claimed. Logs: `artifacts/diagnostics/m7-task2-*.log`.

Next - Review Task 2 and confirm the final local/remote SHA in its report, then execute Task 3 only within the approved plan. Do not touch UI/server/placement or later-task scope here. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 18, 2026 · M7 plan approved; Task 1 implemented, review pending

Continue in `artifacts/worktrees/manufacturer-0.10.0` on distinct private `dev/0.10.0-incomplete`, above remote-matched Task 1 base `3c94f6d32b4326bdf66bbd0091d87ab5fe331e01`. Draft PR #14 is open at https://github.com/ccss5565/fire-alarm-design-studio/pull/14. Application/source specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration.

The owner explicitly approved both the written M7 specification and the written implementation plan on December 18 with **"approved swarm it"**, authorizing subagent-driven execution of `docs/superpowers/plans/2026-12-18-m7-manufacturer-catalog.md`. Task 1 is implemented red-first and self-reviewed; independent/main-agent review remains pending. The full implementation and verification report is `.superpowers/sdd/task-1-report.md`.

Task 1 adds strict versioned complete/evidence-preview configurations, exact revision/digest/evidence verification, supplemental-condition isolation, optional model configuration/capability evidence, acceptance identity contracts, the sole scoped 70 mA HS 15 cd Studio allowance, and separate real inspection/synthetic complete fixtures. Publication/import reject malformed configurations explicitly; real IPA/HS/P2RLED models publish only as inspectable disabled evidence. No manufacturer originals or real project/customer data are tracked; no exact real compatibility assertion or 27/68 count transfer exists.

Verification: RED 0 pass / 1 fail (`ERR_MODULE_NOT_FOUND` for `shared/acceptance.ts`); focused GREEN 41/41; TypeScript clean; full Node 264 pass / 2 fail / 266 total, with only the inherited local `spawnSync pwsh ENOENT` failures in `tests/office.test.mjs`. The pre-edit `npm run verify` stopped at the same two failures and did not reach e2e; no new e2e pass is claimed. Logs are `artifacts/diagnostics/m7-task1-*.log`.

Next - Review Task 1, confirm the pushed commit/remote SHA recorded in the report, then proceed to Task 2 only within the approved plan. Server/API work follows M7. No merge, release, installation, migration, real-equipment enablement or professional approval.

## December 18, 2026 · M7 manufacturer-catalog branch baseline verified

M6 is complete and must not be merged again. PR #13 merged into `main` as `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0`, tree `fe7faa0402d88bfc352123631e13bf9c37a24ceb`, with parents `bcfbde7c008e1f63f0323c2830b34807728e5c98` and exact candidate `a473f4365eca492217c26b7ade1e413ff79b61ef`. The merged tree matched the candidate exactly. Hosted Windows push run 50417273571/job 155558397557 and PR run 50417281363/job 155558424014 both succeeded on that exact candidate. Owner synthetic acceptance was 7/7. The retained `dev/0.9.0-incomplete` post-merge documentation head is `8ab90964c9f3147a01bbe9f462513cb3fbc41ac3`.

M7 begins as application 0.10.0 on distinct private branch `dev/0.10.0-incomplete` in `artifacts/worktrees/manufacturer-0.10.0`, created at verified `origin/main` commit `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0`. Source specification/project schema remain 0.1.0/1; no migration. Clean `npm ci --ignore-scripts` installed 83 packages with zero vulnerabilities. The pre-edit baseline passed TypeScript, production build and asset scripts, and Chromium 79/79 with zero skips; Node passed 246/248, with only the two known local `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs`. Logs are `artifacts/diagnostics/m7-baseline.log` and `m7-baseline-e2e.log`.

Next - Checkpoint the 0.10.0 metadata and baseline, open a separate draft PR, then prepare a source-backed M7 manufacturer-catalog specification for explicit owner approval. After specification approval, prepare a separate test-first implementation plan and obtain explicit plan approval before any production or test implementation. Scope is the Potter IPA-4000, Potter HS-24WR and System Sensor L-Series LED P2RLED, with two documented candela settings per appliance, exact manual revision/page evidence, independent current/load/voltage-drop checks, save/reopen reproduction, separate manufacturer ratings and Studio allowances, exact-configuration compatibility, and actionable blocks for missing or conflicting evidence. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

## December 18, 2026 · Owner synthetic acceptance complete — 7/7; merge decision pending

The owner accepted all seven revised checklist items in `evidence/spatial.md` on the rebuilt unsigned Amendment 2 bundle. Item 1 passed with "all of that worked", item 2 with "that worked too", and items 2–7 were completed with "I tested all of them". This covers all five placement families, sleeping-area low-frequency filtering, door/no-door pull-station behavior, coverage overlays and persistence, and backup/re-import replay.

Latest documentation-checkpoint verification: TypeScript and production build clean, Node 246 pass / 2 fail (only the recorded `spawnSync pwsh ENOENT` environmental cases), Chromium 79/79, status/diff clean (`artifacts/diagnostics/roadmap-docs-verify.log`). Application/specification/schema remain 0.9.0/0.1.0/1; no migration. Draft PR #13 is open and the owner approved its merge December 18, 2026. `origin/main` at `bcfbde7` has been merged into the branch, resolving only `CHANGELOG.md`/`TASKS.md` conflicts while preserving the detailed M7 roadmap. Merged-candidate local verification passed TypeScript, production build, Node 246/248 (2 recorded environmental cases) and Chromium 79/79. Confirm hosted Windows verification on the exact merged candidate, then merge PR #13 with a merge commit and retain the branch. M7 manufacturer-data work follows the milestone merge. No release, migration, installation, real-equipment enablement, or professional approval.

## December 18, 2026 · Amendment 2 (Add room) implemented during acceptance; re-walk pending

Owner acceptance is in progress. Item 1 exposed that hand-drawn rooms can never pass the exact-rectangle placement gate (1e-9, raw pointer floats, no snapping); the owner directed dimension-entered rooms ("simple & fast"). Amendment 2 implemented test-first: `dimensionedRoom` in `shared/geometry.ts`, **Add room** (Drawing section) in `src/Editor.tsx`. Verified: TypeScript clean, Node 246/248 (2 recorded environmental), Chromium 79/79 zero skips (logs `artifacts/diagnostics/addroom-node.log`, `addroom-e2e.log`). Two more environment gaps found and recorded: explicit **Reviewed rule package** selection is required for unpinned projects (by design), and UI-created projects lack a code profile (`placement-code-profile-unresolved`; no adoption UI yet). Acceptance environment seeded with synthetic fixtures + sample project per `evidence/spatial.md`. The owner also directed a future auto-room-detection milestone with parallel-agent execution authorized (spec Amendment 2, TASKS.md). Re-walk of the revised 7-item checklist (`evidence/spatial.md`) is pending on a rebuilt bundle. No merge, release, migration, installation, real-equipment enablement, or professional approval.

## December 18, 2026 · Implementation and verification complete; owner acceptance pending

All seven tasks of the owner-approved plan `docs/superpowers/plans/2026-12-17-m6-spatial-device-placement.md` (including spec Amendment 1: ceiling-mount strobes, low-frequency sleeping-area rule) are complete on `dev/0.9.0-incomplete`, executed inline, test-first, without subagents, in `artifacts/worktrees/spatial-0.9.0`. Implementation head `ab77788f41ac3bbb59cce2b90636e7edd6e9867d` with verification-docs head `24c9324f046e19cbfe06455ecf396811cdfd59a6` above it; the handoff head is the commit of this entry. Application/source specification/project schema are `0.9.0` / `0.1.0` / `1`; no migration. `main` and all prior version branches are untouched; 0.8.0 stays reserved by the shelved pathway-reuse branch.

Verification at `24c9324` (logs `artifacts/diagnostics/spatial-local.log`, `spatial-e2e.log`): TypeScript clean, production build clean, Node 244 pass / 3 fail (all recorded environmental cases — 2× `spawnSync pwsh ENOENT` in `tests/office.test.mjs`, 1× `System.Windows.Forms.Clipboard.GetText` in `tests/launcher.test.mjs`), Chromium 78/78 with zero skips, status regeneration/check and `git diff --check` clean. Hosted Windows push run 50328660539/job 155250197785 succeeded at `24c9324`. Draft PR #13 (0.9.0) is open. Fresh-clone recovery at `24c9324` matched independent GitHub commit/tree IDs (243 tracked files), installed with zero vulnerabilities, and repeated the same totals plus the 3/3 disposable recovery exercises with a clean tree and `git fsck --full` (`artifacts/diagnostics/spatial-recovery.log`, `evidence/recovery.md`).

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0); the session-default Node 24.21.0 shim lacks Argon2. Rebuild `dist/` before any Playwright run after UI source changes (server-only changes need no rebuild). A fresh worktree needs `npm ci --ignore-scripts` plus the full build before tests (`dist/coverage.json` is untracked). The catalog store defaults to a shared `studio.catalog.sqlite` beside the project DB — isolated-service tests must pass an explicit `catalogPath` 6th argument to `start()`.

Pending gates: owner synthetic acceptance (`evidence/spatial.md` checklist, all 7 Pending) and the milestone merge per ADR 006 prerequisites (draft PR, green Windows verification on the exact candidate, recorded owner acceptance, owner approval). The independent software/security review happens once on the release candidate (ADR 006) — it is not a pre-merge gate. A merge, release, migration, installation, production NFPA content, real-equipment enablement and professional approval remain unauthorized. Existing M3/M4 acceptance and independent review gates remain separate. `STUDIO_FACTOR=off` stays off.

Next - Await owner direction for synthetic acceptance (`evidence/spatial.md` checklist).

## December 17, 2026 · Owner synthetic acceptance complete (7/7); independent review pending

Owner acceptance of the full `evidence/survey.md` checklist is complete — all 7 items accepted on unsigned development bundles (items 1–3 at handoff head `d2cff3d`, items 4–7 on rebuilt bundle `artifacts/Studio-eIgpu6` at amended head `6d177ca3ba5690de101aeb9832c077a60b4c2b80`). Amendment 1 (owner-directed, December 17): relocated/demolished survey marking is hidden in Simple mode for New construction projects (`advanced || project.work === 'Existing system'` gate in `src/Survey.tsx`; presentational only; spec Amendment 1 appended). Verified at the amended head: TypeScript clean, Node 229/231 (2 recorded environmental `spawnSync pwsh ENOENT`), Chromium 68/68 zero skips, status/diff clean (log `artifacts/diagnostics/survey-marking-gate.log`). Item 6 part 2 (read-only) was accepted on automated evidence (no read-only user in this single-operator workspace, owner decision).

Pending gates: the independent software/security review is deferred by owner decision (December 17, 2026) until right before the release candidate — it is not a pre-merge gate for 0.7.0. The merge question for draft PR #11 per the milestone procedure remains with the owner. A merge, release, migration, installation, production NFPA content, real-equipment enablement and professional approval remain unauthorized. Existing M3/M4 acceptance and independent review gates remain separate. `STUDIO_FACTOR=off` stays off.

## December 17, 2026 · Implementation and verification complete; acceptance gates pending

All seven tasks of the owner-approved plan `docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md` are complete on `dev/0.7.0-incomplete`, executed inline, test-first, without subagents, in `artifacts/worktrees/survey-0.7.0`. Verified head (remote-matched): see the commit recorded in `git rev-parse HEAD`/`origin/dev/0.7.0-incomplete` — the implementation head is `ba899238688ee9652a27a3acad0b8f730934021a` with verification-docs head `eca92f79f3ff6b17cfa0dbdda28e8f7bb456ebf8` above it. Application/source specification/project schema are `0.7.0` / `0.1.0` / `1`; no migration.

Verification at `eca92f7` (logs `artifacts/diagnostics/survey-local.log`, `survey-e2e.log`): TypeScript clean, production build clean, Node 229 pass / 2 fail (both the recorded `spawnSync pwsh ENOENT` environmental cases in `tests/office.test.mjs`), Chromium 66/66 with zero skips, status regeneration/check and `git diff --check` clean. Hosted Windows push run 50181580274/job 154755576004 succeeded at `eca92f7`; draft PR #11 (0.7.0) is open and its PR-event run is triggered by this handoff push. Fresh-clone recovery at `eca92f7` matched independent GitHub commit/tree IDs (238 tracked files), installed with zero vulnerabilities, and repeated the same totals plus the 3/3 disposable recovery exercises with a clean tree and `git fsck --full` (`artifacts/diagnostics/survey-recovery.log`, `evidence/recovery.md`).

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0); the session-default Node 24.21.0 shim lacks Argon2. Rebuild `dist/` before any Playwright run after UI source changes. A fresh worktree needs `npm ci --ignore-scripts` plus the full build before tests (`dist/coverage.json` is untracked).

Pending gates: owner synthetic acceptance (`evidence/survey.md` checklist, all 7 Pending) and independent software/security review. A merge of PR #11, release, migration, production NFPA content, real-equipment enablement and professional approval remain unauthorized. Existing M3/M4 acceptance and independent review gates remain separate.

Hosted at the handoff head: Windows verification run 50183687679/job 154762886503 succeeded (push trigger) and draft PR #11's required check passes via that run; no separate pull_request-event run exists (recorded in `evidence/recovery.md`).

Next - Await owner direction for synthetic acceptance (`evidence/survey.md` checklist).


## December 17, 2026 · Plan owner-approved; Task 1 executing

Continue inline without subagents in `artifacts/worktrees/survey-0.7.0` on `dev/0.7.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The plan checkpoint is remote-matched at `6cbb630546f17d597997e05a3485d8044752d7d5`. Application/source specification/project schema are `0.7.0` / `0.1.0` / `1`; no migration.

The owner explicitly approved `docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md` on December 17, 2026 ("YES" in direct response to the plan-approval request). This authorizes test-first implementation of that plan only, executed inline with `superpowers:executing-plans`; no subagents. No merge, release, migration, production NFPA content, real-equipment enablement, or professional approval is authorized.

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0, resolved from the main checkout root); the session-default Node 24.21.0 shim lacks Argon2. Rebuild `dist/` before any Playwright run after UI source changes.

Next - Execute the plan from Task 1 (survey contracts, independent fixtures, supersede reduction), red-first, checkpointing each task per AGENTS.md. Existing M3/M4 acceptance and independent review gates remain separate.

## December 17, 2026 · Implementation plan awaiting owner approval

Continue inline without subagents in `artifacts/worktrees/survey-0.7.0` on `dev/0.7.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The specification-approval checkpoint is remote-matched at `e4407606a9ca2d387ed73ef201b854ea68bf9b55`. Application/source specification/project schema are `0.7.0` / `0.1.0` / `1`; no migration.

The completed test-first implementation plan is `docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md`. It contains seven inline tasks covering sealed survey record contracts with supersede-chain reduction and independent fixtures, the additive project `survey` section and acceptance builder, the guarded server `survey` intent with structural equality and intent-less-change guard, the success-only `acceptSurvey` transaction, the Survey canvas mode with capture/pathway forms and fast re-entry, relocated/demolished marking with the SVG status legend, edge/failure browser coverage including a read-only API replay, and complete local/hosted/recovery verification. Self-review recorded spec coverage, placeholder freedom and type consistency in the plan document.

The plan awaits explicit owner approval. No production or test implementation has occurred; planning changed documentation only. Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0, resolved from the main checkout root); the session-default Node 24.21.0 shim lacks Argon2.

Next - Obtain explicit owner approval of the implementation plan. Only then load `superpowers:executing-plans` and execute inline from Task 1, red-first; no subagents. No merge, release, migration, production NFPA content, real-equipment enablement, or professional approval. Existing M3/M4 acceptance and independent review gates remain separate.

## December 17, 2026 · M5 survey specification owner-approved; implementation plan next

The owner explicitly approved the written specification `docs/superpowers/specs/2026-12-17-m5-existing-system-survey-design.md` on December 17, 2026 with "approved", above specification checkpoint `9fcb047e311a4c814e76c3ad5d65879e6caecc47`. This records written-specification approval only: on-plan structured survey capture without photos, a separate additive digest-sealed `survey` layer that never enters calculations, superseding existing/new/relocated/demolished records, a guarded server `survey` intent and success-only client writes. No implementation, implementation planning beyond preparing the plan document, migration, merge, release, production NFPA content, real-equipment enablement, or engineering approval is authorized by that approval. Application/source specification/project schema remain `0.7.0` / `0.1.0` / `1`.

Next - Prepare and privately checkpoint the separate test-first implementation plan `docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md`, then obtain explicit owner plan approval before any production or test implementation. Existing M3/M4 acceptance and independent review gates remain separate.

## December 17, 2026 · M5 survey specification awaiting owner approval

Continue inline without subagents in `artifacts/worktrees/survey-0.7.0` on `dev/0.7.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at verified, remote-matched 0.6.0 milestone-completion base `e64d582` (above the PR #9 merge into main). Application/source specification/project schema are `0.7.0` / `0.1.0` / `1`; no migration. All prior version branches and the merged 0.6.0 state remain untouched.

The owner approved the design direction in sections. The written specification is `docs/superpowers/specs/2026-12-17-m5-existing-system-survey-design.md`: on-plan survey capture on a calibrated floor plan (no free-form mode); structured device capture (kind, model with optional installed-catalog link, address, circuit ID, notes, verified/inferred confidence) without photos — photos deferred post-release by owner decision, FAS-063 stays partially open; simple verified/inferred pathway capture as evidence; a separate additive digest-sealed `survey` section beside `engineering` that never enters design arrays, calculations, coverage, BOM or rules; existing/new/relocated/demolished marking via superseding sealed records (latest-per-ID reduction); a server `survey` intent with positive base revision, strict schema, digest recomputation, whole-project structural equality outside `survey`, and mutual exclusion with upgrade/placement/equipment intents; success-only client writes with staged-capture retry; read-only viewer enforcement; archive/integrity coverage. Deficiency capture (FAS-065) and the reuse/spare-capacity bridge are deferred by owner decision.

Changed package.json, package-lock.json, windows/Studio.cs, windows/START.txt, the new specification, CHANGELOG.md, PROGRESS.md, HANDOFF.md, TASKS.md, evidence/current.json. Documentation and version metadata only; no production or test code changed. No verification rerun needed for this documentation checkpoint; the pre-branch verified state is recorded in the 0.6.0 entries below. Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0, resolved from the main checkout root); the session-default Node 24.21.0 shim lacks Argon2.

Next - Obtain explicit owner approval of the written specification. Only after that approval, prepare and privately checkpoint a separate test-first implementation plan, then obtain explicit plan approval before any implementation. No merge, release, migration, production NFPA content, real-equipment enablement, or professional approval. Existing M3/M4 acceptance and independent review gates remain separate.

## December 17, 2026 · 0.6.0 merged into main; milestone complete

The 0.6.0 catalog-first equipment-review milestone is complete. PR #9 was merged into `main` with merge commit `aff59abe51c65751e238649f4b580d71e59a7c1b` (tree `df5510753cb59b99d19cc6956eb1e043535ef9e5`, parents `1870df5924da4b3046ff33b6e54e5f1a9791751c` + `a8b8b0767f09a882c7a3d761c8ca61e38bc7d8ef`), verified against independently fetched `origin/main`. The version branch `dev/0.6.0-incomplete` and all prior versions are retained; its tip is `9eecf3aef1518ef6d8938b9110aa3a35ba63818a` (docs-only above the merged candidate), remote-matched. Work continues in `artifacts/worktrees/equipment-0.6.0` for any post-merge records only; new versions need their own `dev/<version>-incomplete` branch per AGENTS.md.

Gates passed before merge: owner synthetic acceptance 10/10 (`evidence/equipment.md`), independent software/security review completed with no changes requested (owner-confirmed December 17, recorded in `evidence/review-0.6.0.md`), and verification on the exact merge candidate — TypeScript and production build clean, Node 216 pass / 3 fail (two recorded environmental `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs`; the third, `launcher setup code`, is load flakiness that passes 2/2 in isolation), Chromium e2e 59/59 with zero skips (logs `artifacts/diagnostics/merge-verify.log`, `merge-e2e.log`). Hosted Windows run 50150599512 succeeded on the candidate head; sibling run 50150613208 failed without a retrievable log (private-repo sign-in wall) — the identical step passed on the sibling run at the same head and locally, recorded as non-reproducing like the earlier `cc7fddb` case in `evidence/recovery.md`. If its log is ever retrieved and shows a real defect, treat the head as suspect until explained.

Environment note: plain `npm run verify` on this machine resolves a shim Node (v24.21.0) lacking Argon2, causing spurious 500s in account tests. Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (v24.19.0); rebuild `dist/` before any Playwright run after UI source changes.

This merge is development history only. Release, migration, installation, production NFPA content, real-equipment enablement and qualified professional approval all remain unauthorized. The temporary acceptance-only `STUDIO_FACTOR=off` bypass is off by default and must not ship enabled. Remaining separate gates: M3/M4 independent reviews, office/field acceptance, release.

Next - Await owner direction. No pending task.

## December 17, 2026 · acceptance items 1–6 verified; heading added; test race fixed

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. This checkpoint extends the December 16 verified head with: owner-verified acceptance items 1–6 (results and two observations in `evidence/equipment.md`), a visible **Estimated power** heading in the equipment preview (`src/Equipment.tsx`, owner request), and a test-only race fix in the deselection browser scenario (wait for the Saved indicator before opening Review; the `acceptEquipment` guard correctly refused an Apply issued during an in-flight autosave — no application code changed). Verification after the changes: TypeScript and production build clean, equipment spec 10/10, full Chromium 57/57, Node 213 pass / 2 fail (recorded `spawnSync pwsh ENOENT` environmental cases). Items 7–10 of the owner acceptance checklist remain Pending, then independent review; merge of PR #9, release, migration, real-equipment enablement and professional approval remain unauthorized.

## December 16, 2026 · 0.6.0 equipment review verified; owner acceptance next

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. Verified head `29a6687801ca0e85cadda7e46456eefdf174c29e` (tree `81573e2b562beb59cb87fed7c4c7d1c9e3051f15`), above implementation head `787f401cfa53d0fbefccccf126bd6b2e7438ef4b`; this handoff commit extends them with documentation only. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #9 (draft, 0.6.0) is open against `main`; PR #7 merged earlier and `dev/0.5.0-incomplete` is retained untouched.

All eight tasks of the owner-approved plan are complete. Verification at the verified head: TypeScript, production build, 213/215 Node tests (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 57/57 Chromium scenarios with zero skips, status/diff checks (log `artifacts/diagnostics/equipment-implementation-local.log`); hosted Windows push run 49944878711/job 153941980726 and PR run 49944884634/job 153942000517 both succeeded; fresh-clone recovery matched independent GitHub commit/tree IDs (228 tracked files), installed with zero vulnerabilities, passed the same totals plus the disposable interrupted/disconnected recovery exercises, and ended with a clean tree and `git fsck --full` (log `artifacts/diagnostics/equipment-recovery.log`, record `evidence/recovery.md`). One earlier PR run at Task 5 head `cc7fddb` failed `npm run verify` without a retrievable log this session; the identical step passes on every later head — if the owner retrieves that log and it shows a real defect, treat the head as suspect until explained.

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe`; the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime (plain `npm ci --ignore-scripts` worked in the recovery clone). Rebuild `dist/` before any Playwright run after UI source changes.

Next - Owner performs the synthetic acceptance checklist in `evidence/equipment.md` (all items Pending), then independent software/security review of `dev/0.6.0-incomplete`. Merge of PR #9, release, migration, production NFPA content, real-equipment enablement and professional approval all remain unauthorized pending those gates. Existing M3/M4 acceptance and independent review gates remain separate.

## December 16, 2026 · Implementation verified locally; hosted checks and recovery next

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. Remote-matched implementation head `787f401cfa53d0fbefccccf126bd6b2e7438ef4b` (`test: verify equipment review edge cases and failure paths`). Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

All eight tasks of the owner-approved plan `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` are complete. Local verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 213/215 Node tests (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 57/57 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; log `artifacts/diagnostics/equipment-implementation-local.log`. The per-task red/green record, all deviations and the owner synthetic acceptance checklist (all Pending) are in `evidence/equipment.md`.

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe`; the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime. `npm ci` was not rerun this session; the dependency tree is unchanged from the verified baseline. Rebuild `dist/` before any Playwright run after UI source changes (the test server serves `dist/`).

Next - Check the hosted Windows runs for the pushed head, perform exact-head fresh-clone recovery plus interrupted and disconnected rehearsals per `evidence/recovery.md`, then record the final handoff. Owner synthetic acceptance, independent software/security review, a separate 0.6.0 draft PR, merge, release, migration, real-equipment enablement and professional approval all remain unauthorized/pending gates.

## December 16, 2026 · Plan owner-approved; Task 1 executing

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at remote-matched M4 documentation base `4fab9c4339c82d705c88effcf2c431b46a365eb1`; the implementation-plan checkpoint is remote-matched at `96cd6feb3362f37bd05d54f5be3868a33795e5bf`. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

The owner explicitly approved `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` on December 16, 2026 with "approve plan". This authorizes test-first implementation of that plan only, executed inline with `superpowers:executing-plans`; no subagents. No merge, release, migration, production NFPA package, real-equipment enablement, or professional approval is authorized.

Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (Node 24.19.0); the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime. The 2 `tests/office.test.mjs` failures from `spawnSync pwsh ENOENT` are a recorded environmental limitation (PowerShell 7 unavailable this session), not a regression. Planning-source baseline at `bfffd3c` passed TypeScript, production build, 198/200 Node tests and 47/47 Chromium scenarios (`artifacts/diagnostics/spec-review-baseline.log`).

Next - Execute the plan from Task 1 (equipment contracts, setting-group context, synthetic fixtures), red-first, checkpointing each task per AGENTS.md. Existing M3/M4 acceptance and independent review gates remain separate.

## December 16, 2026 · Implementation plan awaiting owner approval

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at remote-matched M4 documentation base `4fab9c4339c82d705c88effcf2c431b46a365eb1`; the specification-approval checkpoint is remote-matched at `b6226ada792a4de26252fbf2c9b2daa80a6f9342`. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

The completed test-first implementation plan is `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md`. It contains eight inline tasks covering equipment contracts and synthetic fixtures, shortlist/settings/fact resolution, deterministic candidate application against the corrected §12.2 arithmetic (supply used 264 mA / remaining 1,536 mA; deselected 194/1,606 mA; explicit worksheet `other` = 0), the additive optional `settingGroups` run context with group-aware `currentRunBasis` staleness and unchanged legacy-run behavior, the server `equipment` intent with installed-evidence reconstruction and structural equality, the placement-style success-only `acceptEquipment` client transaction, the tabbed Review → Equipment Simple/Advanced UI, edge/failure-path Chromium coverage, and complete local/hosted/recovery verification. Self-review recorded spec coverage and type consistency in the plan document.

The plan awaits explicit owner approval. No production or test implementation has occurred; planning changed documentation only. Review-session re-verification at `bfffd3c` under Node 24.19.0 passed TypeScript, production build, 198/200 Node tests and 47/47 Chromium scenarios; both Node failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs` (PowerShell 7 unavailable this session). Log: `artifacts/diagnostics/spec-review-baseline.log`. Invoke verification steps directly with `artifacts/runtime/m4-node/node_modules/node/bin/node.exe`; the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime.

Next - Obtain explicit owner approval of the implementation plan. Only then load `superpowers:executing-plans` and execute inline from Task 1, red-first; no subagents. No merge, release, migration, production NFPA package, real-equipment enablement, or professional approval. Existing M3/M4 acceptance and independent review gates remain separate.

## December 16, 2026 · Written specification owner-approved; implementation plan next

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at remote-matched M4 documentation base `4fab9c4339c82d705c88effcf2c431b46a365eb1`; the specification-review correction checkpoint is remote-matched at `6629fa6a3ac1cb0ee205c6e8e7d328a741e28ed8`. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

The owner explicitly approved the corrected written specification `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md` on December 16, 2026 with "approved". This records written-specification approval only, including the reviewed §12.2 engine-consistent supply fixture (264/1,536 mA; deselected 194/1,606 mA; explicit worksheet `other` = 0 mA). No implementation, implementation planning beyond preparing the plan document, migration, merge, release, production NFPA content, real-equipment enablement, or engineering approval is authorized by that approval.

Review-session re-verification at `bfffd3c` under Node 24.19.0 passed TypeScript, production build, 198/200 Node tests and 47/47 Chromium scenarios; both Node failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs` (PowerShell 7 unavailable this session). Log: `artifacts/diagnostics/spec-review-baseline.log`. Invoke verification steps directly with the 24.19.0 binary at `artifacts/runtime/m4-node/node_modules/node/bin/node.exe`; the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime.

Next - Prepare and privately checkpoint the separate test-first implementation plan `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md`, then obtain explicit owner plan approval before any production or test implementation. The plan must cover the additive multi-group `RunContext` representation without breaking historical-run replay, complete bulk provenance, atomic equipment Apply with the placement-style success-only client pattern, synthetic fixtures with the corrected §12.2 arithmetic, and full local/hosted/recovery verification. Do not retarget PR #7. Existing M3/M4 acceptance and independent review gates remain separate.

## December 16, 2026 · Specification reviewed and corrected; awaiting owner approval of corrected text

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at remote-matched M4 documentation base `4fab9c4339c82d705c88effcf2c431b46a365eb1`. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

The written specification `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md` was reviewed against the actual code. All code references, the `currentRunBasis` latest-selection provenance gap, the flat `RunContext.settings` multi-group limitation, the `acceptPlacement` success-only versus `acceptUpgrade` candidate-before-success contrast, and all battery fixture arithmetic were verified accurate. One substantive discrepancy was corrected with owner approval of the review finding: the §12.2 supply fixture excluded the retained 50 mA base auxiliary load, while `shared/electrical.ts` composes supply used as auxiliary-used plus worksheet other plus device other/NAC/SLC contributions. The fixture now uses engine-consistent supply used 264 mA / remaining 1,536 mA (deselected variant 194 mA / 1,606 mA) and states explicit worksheet `other` = 0 mA. See `evidence/equipment-design.md`.

Review-session re-verification at remote-matched `bfffd3c86ed7a7f83c1438e5a6673e5c5c8ad92e` under the recorded Node 24.19.0 binary passed TypeScript, production build, 198/200 Node tests and 47/47 Chromium scenarios with zero skips; log `artifacts/diagnostics/spec-review-baseline.log`. The 2 Node failures are `spawnSync pwsh ENOENT` in `tests/office.test.mjs` — PowerShell 7 was unavailable in this session (previously recorded environmental limitation), not a code regression. The session-default Node 24.21.0 shim lacks Argon2 and its npm CLI; verification steps were invoked directly with the 24.19.0 binary.

Next - Obtain explicit owner approval of the corrected written specification. Only after that approval, prepare and privately checkpoint a separate test-first implementation plan, then obtain explicit plan approval before implementation. Do not retarget PR #7. No implementation, merge, release, installation, production NFPA content, real-equipment enablement, or engineering approval is authorized. Existing M3/M4 acceptance and independent review gates remain separate.

## December 16, 2026 · Catalog-first equipment-review specification awaiting written review

Continue inline without subagents in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`; fetch and compare the latest remote checkpoint before editing. The branch began at remote-matched M4 documentation base `4fab9c4339c82d705c88effcf2c431b46a365eb1`. Application/source specification/project schema are `0.6.0` / `0.1.0` / `1`; no migration. PR #7 and `dev/0.5.0-incomplete` remain untouched.

The owner approved the design direction in sections. The written specification is `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md`: **Review → Equipment**, panel manufacturer/model selection, installed-catalog-only horn-strobe/SLC/other suggestions, descriptive search, catalog-derived settings, bulk selection groups with per-device exceptions, automatic sourced electrical values, immediate unsaved estimates, one sealed selection per target, complete multi-group calculation provenance, and one atomic Apply revision. Missing facts never become zero; a shortlist is not final compatibility; one failed required group blocks the whole Apply; cancellation/failure writes nothing. Synthetic fixtures and independent arithmetic are required. Real manufacturer candidates remain disabled under existing gates.

The clean pre-edit baseline and final design-checkpoint verification each passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, status check and diff check using Node 24.19.0/PowerShell 7.5.4. Clean installation added 83 packages with zero vulnerabilities. Outputs are `artifacts/diagnostics/equipment-design-baseline.log` and `equipment-design-checkpoint.log`; see `evidence/equipment-design.md` and `evidence/current.json`. Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Private remote checkpoint and draft PR are pending.

Next - Review the written specification. Only after explicit written-specification approval, prepare and privately checkpoint a separate test-first implementation plan, then obtain explicit plan approval before implementation. Do not retarget PR #7. No implementation, merge, release, installation, production NFPA content, real-equipment enablement, or engineering approval is authorized by this design checkpoint. Existing M3/M4 acceptance and independent review gates remain separate.

## December 15, 2026 · M4 merged; acceptance and independent reviews next

All eight M4 tasks are complete in `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`. Exact implementation candidate `8607a0a10132482e67834bb4eb6ac07766a68b7e`, tree `6ae281697e28bd3f173550bdffcd04887ff64f9c`, passed local clean, hosted Windows push 49659766625, hosted PR 49659776937, and fresh-clone recovery verification. Each software run passed 198/198 Node and 44/44 Chromium scenarios with zero failures/skips; hosted runs also passed all 16 retention combinations and disposable packaged install/upgrade/reinstall/uninstall checks.

Changed final evidence files are `evidence/m4.md`, `evidence/recovery.md`, `evidence/current.json`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `CHANGELOG.md`, generated status/requirements, and Task 8 plan checkboxes. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; no migration. PR #7 remains draft/open/unmerged.

Next - Run final status/verification/status/diff checks, commit as `docs: record M4 placement verification`, push normally, fetch and compare exact SHAs. Owner should then perform the **Pending** synthetic checklist in `evidence/m4.md`: Simple/Advanced, independent 40 × 20 ft points `(10,10)` and `(30,10)`, invalid Modify, byte-stable Reject, Accept/Undo/reload, rationale/staleness and offline reopen. Independent software/security review, qualified professional review, office/field acceptance and release remain separate. Do not merge, release, install on owner/office machines, or enable production NFPA content.

## December 15, 2026 · M4 Task 7 verified; private checkpoint next

Continue inline without subagents in `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`, above remote-matched Task 6 checkpoint `12f36ca07b7e8aefc87c7643cf932cff2336e1f`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; draft PR #7 remains draft/unmerged.

Task 7 changes are `src/Placement.tsx`, `tests/placement.spec.ts`, `tests/placement.test.mjs`, and `tests/placement-decisions.test.mjs`, plus continuity/evidence/changelog/plan records. Exact rationale now includes G3/G4 reviewer/scope, source identity/digest/locator, constraint/grid evidence and explicit no-manufacturer wording. Accept follows `proposal.acceptable`, so informational pairwise findings no longer block valid modified proposals. Failed/stale Accept preserve exact stored bytes; failed Accept retains both modified ghosts and makes one request without retry.

Focused verification passed 62/62 Node contracts and 10/10 placement Chromium scenarios with zero failures/skips; diff checks passed. The impossible at/above-minimum removal phrase and non-public multi-input/version scenarios are explicitly resolved in `evidence/m4.md`; no impossible coverage is claimed. Owner synthetic acceptance checklist is present and Pending.

Complete clean verification passed TypeScript, production build, 198/198 Node tests and 44/44 Chromium scenarios with zero failures/skips under Node 24.19.0 and PowerShell 7.5.4; clean installation added 83 packages and reported zero vulnerabilities. Output is `artifacts/diagnostics/m4-placement-local.log`. Nonfatal chunk-size, Lucide, placementDecisions import and NO_COLOR/FORCE_COLOR warnings remain. No development server was started by this task.

Next - Run `npm run status`, inspect the final diff, complete Task 7 plan checkboxes, commit as `test: verify M4 smoke placement workflows`, push normally, fetch and compare exact SHAs. Then execute Task 8 hosted Windows, exact-candidate fresh-clone recovery, interrupted/disconnected exercises and handoff. No migration, merge, release, production NFPA package, or professional approval.

## December 15, 2026 · M4 Task 6 verified; private checkpoint next

Continue inline without subagents in `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`, above remote-matched Task 5 base `87d886f6bd60510a736141510fe9bc9b1158d6b4`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; draft PR #7 remains draft/unmerged.

Task 6 implements the Simple/Advanced proposal panel, separate saved Room confirmation, exact reviewed package/ceiling evidence, local-only ghost Modify/Reject/regeneration, current-digest atomic Accept with retained failures, replay/issues, and accepted-device historical rationale/staleness. Changed implementation/test files are `src/Placement.tsx`, `src/Editor.tsx`, `src/Sheet.tsx`, `src/style.css`, `tests/placement.spec.ts`, `tests/fixtures/placement-rules.d.mts`, `tests/signedIn.ts`, and `tests/revisions.spec.ts`; `src/placementActions.ts` needed no change. RED/focused/final logs are `artifacts/diagnostics/m4-placement-browser-red.log`, `m4-task6-focused.log`, and `m4-task6-local.log`.

Final complete verification passed TypeScript, production build, 198/198 Node tests and 43/43 Chromium scenarios with zero failures/skips under Node 24.19.0 and PowerShell 7.5.4. The initial clipboard exception and retry are retained; a synthetic clipboard probe and unchanged launcher then passed. Browser integration corrections use a separate real placement service and port-scoped sessions to respect the existing per-account catalog limit, plus an exact legacy selector. No production limit or launcher behavior changed. Nonfatal chunk-size, Lucide, placementDecisions import and NO_COLOR/FORCE_COLOR warnings remain.

Next - Run `npm run status`, inspect the final diff, commit as `feat: review and explain smoke detector proposals`, push normally, fetch and compare exact SHAs. Then execute Task 7: map specification sections 5–12 to observed tests, close missing cases test-first, and explicitly record that ordinary removal cannot remain at/above the deterministic minimum. Do not claim that impossible scenario. Clean installation/status/full verification and owner-checklist preparation precede the Task 7 private checkpoint. No migration, merge, release, production NFPA package, or professional approval.

## December 15, 2026 · M4 Task 5 verified; private checkpoint next

Continue inline without subagents in `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`, above remote-matched Task 4 checkpoint `757cc3b540ede6bc29f65968bc351f9e67c7508b`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; draft PR #7 remains draft/unmerged.

Task 5 implements atomic authenticated placement Accept with exact intent, current-project and snapshot replay validation, exact installed package/G3/G4 evidence, deterministic whole-project device/engineering diffs, immutable history, existing lease/revision/role/transport checks, and revision/package-pinned audit records. Failed requests insert nothing; the client preserves the component-local proposal and adds current/Undo state only after success. Red/focused logs are `artifacts/diagnostics/m4-task5-accept-red.log` and `m4-task5-focused.log`; focused verification passed 29/29 tests and TypeScript. Complete verification passed TypeScript, production build, 198/198 Node tests and 34/34 Chromium scenarios with zero failures/skips; see `artifacts/diagnostics/m4-task5-local.log`.

Next - Commit as `feat: accept smoke placement atomically`, push normally, fetch and compare exact SHAs. Then implement Task 6 Simple/Advanced proposal UI, non-persisted ghost editing, real Chromium workflows, and per-device historical rationale. No migration, merge, release, production NFPA package, or professional approval.

## December 15, 2026 · M4 Task 4 checkpoint 757cc3b

The owner approved `docs/superpowers/plans/2026-12-15-m4-smoke-placement.md`. Continue inline without subagents in `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`, above remote-matched Task 3 checkpoint `25bf3ad6f3b2f895969dec0d0aa9cf8a79dff4c4`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; draft PR #7 remains draft/unmerged.

Task 4 adds strict optional placement decisions, sealed snapshot/input integrity, deterministic acceptance candidates and intent metadata, snapshot-only replay, immutable history, exact staleness findings, historical-import preservation, encrypted archive/restore coverage, and read-only corrupted-evidence handling. New files are `shared/placementDecisions.ts`, `tests/placement-decisions.test.mjs`, and `tests/fixtures/placement-decision.mjs`; placement/engineering contracts and project/archive tests are extended. Red logs are `artifacts/diagnostics/m4-task4-decisions-red.log` and `m4-task4-history-red.log`. Focused verification passed 26/26 tests and TypeScript. Complete verification passed TypeScript, production build, 190/190 Node tests, and 34/34 Chromium scenarios with zero failures/skips; see `artifacts/diagnostics/m4-task4-local.log`.

Next - Task 4 is privately pushed and remote-matched at `757cc3b540ede6bc29f65968bc351f9e67c7508b`; implement Task 5 atomic server-side Accept with existing lease/revision/authority checks and failed-Accept proposal retention. No UI proposal, migration, merge, release, production NFPA package, or professional approval.

## December 15, 2026 · M4 implementation plan awaiting separate approval

The completed test-first plan is `docs/superpowers/plans/2026-12-15-m4-smoke-placement.md`. It contains eight inline tasks and 36 unchecked steps covering explicit Room-geometry confirmation, additive placement packages with exact G3/G4 evidence, independent Decimal grid fixtures, conservative Modify coverage checks, sealed offline decisions, atomic server Accept, Simple/Advanced ghost UI and rationale, complete local/hosted Windows verification, and fresh-clone recovery.

Self-review corrected the canonical numeric boundary, replay profile/input snapshots, Accept intent flow, and modified-grid wall/neighbor checks. Planning-source verification passed TypeScript, production build, all 149 Node tests, and all 34 Chromium scenarios with zero failures/skips; see `artifacts/diagnostics/m4-plan-initial.log`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; no M4 production code or tests have been implemented. Continue above remote-matched specification-approval checkpoint `f977743ade60840ced95e04e8de85cc2c720e19d`; draft PR #7 remains draft/unmerged.

Next - Obtain explicit owner approval of the implementation plan. Only then load `superpowers:executing-plans` and execute inline from Task 1; no subagents. No merge, release, migration, production NFPA package, or professional approval.

## December 15, 2026 · M4 written specification owner-approved

The owner explicitly approved `docs/superpowers/specs/2026-12-14-m4-smoke-placement-design.md` with “approve m4 specification.” This records written-specification approval only. No M4 application behavior, production rule package, migration, merge, release, professional approval, or implementation is authorized by that approval.

Continue in isolated `artifacts/worktrees/m4-0.5.0` on `dev/0.5.0-incomplete`, above specification checkpoint `2470191c9242e1a038e4f0101dfe6d45c8f0e4c4` and base `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`. Draft PR #7 remains draft and unmerged at `https://github.com/ccss5565/fire-alarm-design-studio/pull/7`.

The approval-turn baseline used Node `24.19.0`, npm `11.17.0`, and PowerShell `7.5.4`; TypeScript, production build, all 149 Node tests, and all 34 Chromium scenarios passed with zero failures/skips. Output is retained in `artifacts/diagnostics/m4-spec-approval-node-24.19.0.log`.

Next - Prepare and privately checkpoint `docs/superpowers/plans/2026-12-15-m4-smoke-placement.md`, then obtain explicit implementation-plan approval before any production or test implementation. Execute any subsequently approved work inline and test-first; no subagents.

## December 14, 2026 · M4 smoke-placement specification awaiting written review

Use the isolated `artifacts/worktrees/m4-0.5.0` worktree on `dev/0.5.0-incomplete`. The verified specification checkpoint `2470191c9242e1a038e4f0101dfe6d45c8f0e4c4` was privately pushed and remote-matched above base `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`. Draft PR #7 is `https://github.com/ccss5565/fire-alarm-design-studio/pull/7`; keep it draft and unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration is planned.

The owner approved the design direction in sections. The written specification is `docs/superpowers/specs/2026-12-14-m4-smoke-placement-design.md`: smoke detectors only; one confirmed rectangular room and confirmed scale; flat/smooth/unobstructed ceilings; exact reviewed adopted-code/manufacturer evidence; deterministic offline Decimal grids; ghost preview and Accept/Modify/Reject/Undo; per-device rationale; and additive sealed schema-1 decision records. No generic spacing default, AI coordinates, routing/circuits, production NFPA package, or placement implementation is included.

The clean baseline and subsequent design-checkpoint verification each passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4 from the existing local M3 toolset. The active Node 24.21.0 lacked Argon2; another invocation lacked `pwsh`. No production code changed. See `evidence/m4.md` and the retained diagnostic logs.

Next - Review the written M4 specification. After explicit written-spec approval, prepare a separate test-first implementation plan and obtain its approval before implementation. Documentation/version metadata only; no merge, release, professional approval, or production use.

## December 14, 2026 · Juniper Office battery sample verified

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree on `dev/0.4.0-incomplete`. The owner-requested Juniper Office implementation is privately pushed at remote-matched `558541c8cbf14c15396f882a06f311c4d1207f93`. Application/specification/schema remain 0.4.0/0.1.0/1.

`src/sample.ts` exports `batterySample()` with fresh native office geometry, 21 devices, five routes, the approved base battery worksheet and explicit synthetic zero-load device contributions. `src/main.tsx` adds the third sample card without changing Meridian Commons or Oakwood Clinic. Focused and complete results, including 149 Node tests and 34 Chromium scenarios with zero failures/skips, are recorded in `evidence/juniper-office-sample.md`.

The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`. Its tree `0c76f2adbd2e89102a7de22daaa7a10df94a4fbc` exactly matches development head `ae5713cccecbff79818d738522e739951b6d6a0b`; the development branch is retained. Codex completed code review on that head with no findings; no security review was recorded by its summary.

Next - The owner opens Juniper Office, checks 6.468 Ah required and 0.532 Ah remaining, changes the selected battery, applies and reloads, then opens a fresh sample copy to confirm 7 Ah remains unchanged. Existing M3 interactive, independent manual software/security/professional, office, field and release gates remain separate. The merge is development history only, not a release.

## December 14, 2026 · Task 14 in progress

M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed.

Task 14 software verification is complete at remote-matched `29791944005f35f1cafda3ae7d67e57bf1e667d0`. Fresh-clone verification and both hosted Windows runs passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations with zero failures/skips, plus packaged replay and disposable installation. Installer SHA-256 values are recorded in `evidence/m3.md`. Next obtain owner interactive synthetic acceptance and separate independent software, security, professional and office review using `evidence/m3-review.md`. Owner interactive acceptance, independent software/security/professional review, office review, field acceptance and release remain separate pending gates. Keep draft PR #6 draft and unmerged.

Use C:/Users/ccss5/dev/PlanDesk on dev/0.4.0-incomplete or a fresh clone of that branch. Fetch and verify origin before editing. The OneDrive drawing folder and earlier worktree instructions below are historical. Use Node 24.19.0 (local binary in C:/Users/ccss5/dev/m3node/node_modules/node-win-x64/bin). Application 0.4.0, spec 0.1.0, schema 1. Pre-handoff base b111a55b56e6ede9f70c63e6ef1c73ba16766624.

At handoff, 33 targeted Node tests passed with zero skips or failures across coverage, compatibility, electrical, electrical-typed, saved-calculations and upgrades. Full clean verification and Windows evidence belong to Task 14.

See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

### Earlier checkpoint

## M3 Task 12 verified · December 14, 2026

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree. Task 12 implementation `0f50a0880c1674910ace42c5a0794aaf444f4de7` is privately pushed above Task 11 documentation `bd48a057393ca25b827cec90dbe616f98f2f04a0` and matches the remote branch. Application/specification/schema remain 0.4.0/0.1.0/1. Changed implementation files are `shared/savedCalculations.ts`, `server/engineering.ts`, `server/api.ts`, `src/Editor.tsx`, `src/main.tsx`, five new saved-run/offline test and fixture files, and updated project/archive/office tests, with the changelog and Task 12 plan checkboxes.

`reproduceCalculationRun(run)` strict-parses sealed runs, verifies snapshot/input digests and deterministically reproduces canonical outputs/findings using only embedded evidence and shared operation versions. It accepts no catalog, PDF, URL, network or current-package dependency. Corruption, unsupported versions and replay mismatches return no numeric passing output. Newly appended runs pass through the same replay before project save, so a resealed mismatch returns 400 and inserts no revision. Encrypted restore preserves original evidence and results without global catalog or manufacturer originals.

Authenticated same-origin `POST /api/v1/projects/import` creates isolated historical copies with server-assigned UUIDs, retained prior-ID aliases, preserved device/route IDs and sealed bytes, and validation before persistence. Repeated copies retain alias history; no global packages or approvals are created. **Open backup** uses this flow for engineering projects and retains the legacy revision-zero flow for ordinary projects. Historical copies display read-only-history, missing-original, prior-approval and current-review limitations. Invalid imports do not persist; directly corrupted stored evidence remains exportable/read-only for diagnosis rather than being silently repaired.

Red tests confirmed absent import/replay/UI behavior. One malformed-archive test initially assumed a valid run must fail inside a malformed project; the fixture was corrected to make the run snapshot itself malformed, without changing production code for that correction. Final complete verification passed TypeScript, all 146 Node tests, production build and all 33 Chromium scenarios with zero failures or skips. Status, repository and diff checks passed.

Next - Begin Task 13 real-source validation and end-to-end NAC acceptance only within its evidence gates. Revisit `evidence/m3-source-validation.md` and the source checklist in a disposable synthetic profile; all five candidates remain disabled until exact evidence and required reviews pass. Preserve draft PR #6 unmerged and all independent engineering, source, office-workstation, security and release gates. No migration, installation, merge, release or independent approval.

## M3 Tasks 9–10 verified; Task 11 staged upgrades next · December 14, 2026

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree. Task 10 implementation `fe98c2002c2dbf698e4a4f40213c262a9d0bf8c3` is privately pushed above Task 9 documentation `aba76ae88790821060f557a0376a1ce35ff527ab` and matches the remote branch. Application/specification/schema remain 0.4.0/0.1.0/1.

Exact catalog preview/application, previous manual value/source retention, explicit mixed provenance, immutable attributed calculation runs, server canonical recomputation, five-outcome Issues and dependency staleness/integrity findings are implemented. Missing values remain blank, explicit zero and conflicts remain distinct, and controlled worksheet fields immediately show catalog replacements. Red missing-module/UI failures were observed; the stale-run fixture was completed after tracing an unavailable supply input, and a real uncontrolled-input display defect was corrected. Complete verification passed TypeScript, all 131 Node tests, production build and all 29 Chromium scenarios with zero failures or skips. The unchanged native clipboard harness passed, so Task 9's external verification blocker is cleared.

Next - Implement Task 11 read-only package impact comparison, explicit staged project upgrades and independent rollback test-first. Preserve immutable historical runs and pins, draft PR #6 unmerged and every real-source/review gate. No migration, installation, merge, release or independent approval.

## M3 Task 9 implemented; Task 10 next with clipboard verification open · December 14, 2026

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree. Task 9 implementation `5c704e63cf287d6bc930407e5455920edb32a4be` and browser-fixture correction `d62b4fbb86028f8c2ed9f671b4e482ee1938bf91` are privately pushed above verified Task 8 documentation `80da6565e97a0d3150396b4870235d6e4a3ed39d` and matched the remote branch. Application/specification/schema remain 0.4.0/0.1.0/1.

Coverage, source/fact drafts, original PDF hashing and attachment, comparison, recovery, immutable catalog/rule packages, import, rollback and separate G3/G4 history are implemented. All six focused catalog scenarios, TypeScript and production build pass. The complete browser fixture initially exhausted 24 recovery codes; reusable synthetic admin sessions fixed that test-only defect and all 27 Chromium scenarios pass. Two complete runs each passed 121 of 122 Node tests before the unchanged native clipboard harness raised ExternalException; the original focused retry failed identically. Do not modify launcher code for this environmental issue or claim full verification.

Next - Implement Task 10 explicit catalog selections, preserved manual worksheets, immutable calculation runs and staleness test-first. Rerun complete verification when Windows clipboard access recovers. Preserve draft PR #6 unmerged and every real-source/review gate. No migration, installation, merge, release or independent approval.

## M3 Task 8 verified; Task 9 catalog administration UI next · December 14, 2026

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree. Task 8 implementation `7660378dcc7f496b4b7ed2eca095005c30b063a9` is privately pushed above verified Task 7 documentation `bf88323558ea999e5eda1ee9d2e71cb8e7d45b63` and matched the remote branch. Application/specification/schema remain 0.4.0/0.1.0/1.

Recursive tri-state applicability, strict typed rule evaluation, source conflicts, exact Decimal thresholds, five separate outcome counts, deterministic package outputs and unresolved code-profile findings are implemented. Raw manufacturer limits and Studio reserve remain separate. Red missing-export failures were observed. Pure electrical operations moved into `shared/electricalOperations.ts` to remove an import cycle while preserving worksheet exports. All 26 focused tests and TypeScript pass. One full run stopped at the unchanged external clipboard failure after 120 passing Node tests; the original harness passed unchanged on retry, and the complete rerun passed TypeScript, all 121 Node tests, production build and all 21 Chromium scenarios with zero failures or skips.

Next - Privately checkpoint this documentation, then implement Task 9 source-first catalog coverage and administrator package UI test-first. Preserve draft PR #6 unmerged and every real-source/review gate. No migration, installation, merge, release or independent approval.

## M3 Task 7 verified; Task 8 five-outcome rules next · December 14, 2026

Task 7 implementation `573d7c2be0dafdf88247d5b919ae03a86637bde6` is privately pushed above verified Task 6 checkpoints `e70525f5aa072109d587e71ce45d64206d337412` and `32fb2ff4662b6764b102e5bd90d8251cb6cfe49f`. Application/specification/schema remain 0.4.0/0.1.0/1.

Four pure typed electrical operations and independent hand-derived JSON fixtures now cover exact Decimal outputs, integer reserve ceiling, missing/invalid inputs, explicit zero and radial conditions. The existing worksheet uses numeric-boundary adapters and all original tests remain green. The plan's zero-extra radial expectation was corrected from 0.36 V to the independently derived 0.4 V. Red missing-export failures were observed. All 13 focused tests and TypeScript pass; full verification passed TypeScript, all 111 Node tests, production build and all 21 Chromium scenarios with zero failures or skips.

Next - Privately checkpoint this documentation, then implement Task 8 versioned applicability and rule evaluation with all five outcomes test-first. Preserve draft PR #6 unmerged and every real-source/review gate. No migration, installation, merge, release or independent approval.

## M3 Task 6 verified; Task 7 typed Decimal calculations next · December 14, 2026

Use the isolated `artifacts/worktrees/m3-0.4.0` worktree on `dev/0.4.0-incomplete`. Task 6 implementation `629e04ffa795bb89a7b3c42094198a45ff0e21d7` is above verified Task 5 documentation `57a97ce5e73008aa57731417f199d95b4d25e182` and matches the private remote. Application/specification/schema remain 0.4.0/0.1.0/1.

Strict schema-1 engineering envelopes, snapshot/input integrity findings, exact changed-package/selection validation, elevated-authority and lease checks, offline unchanged-evidence edits, and corrupted-evidence read-only GET diagnostics are implemented test-first. Red missing-module failures were observed. All 16 focused engineering/project/archive tests and TypeScript pass. An earlier external Windows clipboard failure blocked one complete run and its focused retry; a later read-only probe and the original unmodified test passed. Complete verification then passed TypeScript, all 103 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. Status and diff checks passed.

Next - Privately checkpoint this verified Task 6 documentation, then begin Task 7 typed Decimal calculations test-first. Preserve draft PR #6 unmerged and every real-source/review gate. No migration, installation, merge, release or independent approval.

## M3 Task 5 verified; Task 6 schema-1 evidence pins next · December 14, 2026

Task 5 above `b4ec78597fe64b9f7b4e058bb96a2f004501bc14` adds authenticated versioned catalog reads, administrator-only source/draft/import/publication/review/rollback mutations, bounded verified PDF handling, sanitized structured errors, per-account mutation limits and independent catalog startup/shutdown. Application/specification/schema remain 0.4.0/0.1.0/1. Implementation checkpoint `4d973bf86e9fa7155457a69cf71f0ee1da40849e` was privately pushed and matched the remote branch.

The red run observed expected 404/405 missing-route failures. All 22 focused catalog/package/office/project tests and TypeScript pass. Complete verification passed TypeScript, all 94 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. Catalog corruption in a disposable profile leaves projects working and produces only sanitized catalog-unavailable responses. Office mode has no rate-limit bypass. Status and diff checks passed.

Next - Privately checkpoint the verified Task 5 documentation, then begin Task 6 schema-1 evidence pins and project snapshots test-first. Preserve all real-source gates and draft PR #6 unmerged. No migration, installation, merge, release or independent engineering/security/source/office approval.

## M3 Task 3 verified; private checkpoint and Task 4 next · December 14, 2026

Task 3 above `64cb1c5076c61a09aa4b540c03cb1e072543b475` adds separate catalog SQLite storage, recoverable PDF attachment staging and verified non-overwriting backup/restore. Red tests confirmed the store and recovery modules were absent. All 19 focused tests and TypeScript pass; full verification passed TypeScript, 79 Node tests, production build and 21 Chromium scenarios with zero failures or skips.

`studio.catalog.sqlite` initializes five tables at catalog user version 1 without changing `studio.sqlite`. Attachment IDs and filenames are generated UUIDs; only PDF signatures and at most 16 MiB are accepted. Recovery promotes exact final bytes and leaves missing/truncated files unavailable. Backup manifests and restore verify database/attachment SHA-256 and byte counts, including metadata-only catalogs and tamper rejection. Destinations are exclusively created and never overwritten. The CLI is `node scripts/catalog-recovery.mjs backup <catalog> <new-directory>` or `restore <backup> <new-directory>`.

The first implementation run exposed missing source-directory initialization and PDF-validation wording, both corrected. One initial restore error did not recur in ten isolated repetitions or subsequent focused/full runs. Final status/diff checks and private push remain to be recorded at the checkpoint.

Next - Commit/push Task 3, then implement Task 4 immutable drafts, publication, corrections, exact review attestations and rollback test-first. Application/specification/schema remain 0.4.0/0.1.0/1. All real candidates and the preferred pairing remain disabled; G3/G4, independent source review, Indiana adoption and lawful NFPA access remain open. No migration, installation, merge, release or independent approval.

## M3 Task 2 verified; private checkpoint and Task 3 next · December 14, 2026

Task 2 above `cc67a7b78bec6d2699aacd0b8adfe0055a15f831` adds strict model/compatibility schemas, exact scope and limit evaluation, and the complete coverage registry. Red tests confirmed missing exports/module and caught a real prohibition fall-through, now corrected. All 21 focused tests and TypeScript pass. Exact participants/revisions/settings/modules/EOL are mandatory; missing data and unsupported units return unknown, while documented prohibitions and opposing checked rows remain explicit.

`public/coverage.json` retains 14 panel/system and 11 device/accessory targets, five disabled candidates and the preferred IPA-4000 + HS-24WR research target with no compatibility claim. No real engineering facts were added.

Full verification passed TypeScript, all 71 Node tests, production build and all 21 Chromium scenarios with zero failures or skips.

Next - Commit/push Task 2, then implement Task 3 separate `studio.catalog.sqlite` storage and recovery test-first. Application/specification/schema remain 0.4.0/0.1.0/1. No migration, installation, merge, release or independent approval.

## M3 Task 1 verified; private checkpoint and Task 2 next · December 14, 2026

Task 1 adds `shared/canonical.ts`, `shared/catalog.ts`, `tests/catalog.test.mjs` and `tests/fixtures/catalog.mjs` above private source checkpoint `38610f2f48c296bfc2254607fac1cb5a50b96f9c`. The expected missing-module red tests were observed for canonical and catalog contracts, followed by a red incomplete-draft normalization case. Eleven focused tests and TypeScript pass. Two erroneous test fixtures found on the first green attempt were corrected; production validation was not relaxed.

The implementation covers strict canonical JSON, independent SHA-256 vector verification, source/fact/package-pin contracts, original-byte metadata without local attachments, real pinpoints, null-versus-zero handling, verification precedence and non-mutating revision invalidation. Note-only revisions do not carry professional review. All data is synthetic and application/specification/schema remain 0.4.0/0.1.0/1.

Full verification passed TypeScript, all 61 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. `npm run status` and `git diff --check` passed.

Next - Commit and privately push Task 1, then begin Task 2 exact compatibility and coverage. Preserve every real-source gate in `evidence/m3-source-validation.md`; no migration, installation, merge, release or independent approval.

## M3 source register complete; Task 1 next · December 14, 2026

The owner approved the M3 implementation plan. Use the isolated worktree `artifacts/worktrees/m3-0.4.0` on `dev/0.4.0-incomplete`, recovered from remote `0162abe11018635ed86dc32ff8fb9a50bd58d510` (tree `bf7d73f1c593601c6fb72afe3c8d671fb6570af4`). Application 0.4.0, specification 0.1.0 and project schema 1 are unchanged. Do not edit or reset the stale original OneDrive checkout.

The recovered clean baseline is green with workspace-local Node 24.19.0 and PowerShell 7.5.4: TypeScript, 50 Node tests, production build and 21 Chromium scenarios passed with zero failures or skips. The first run had one environmental failure, `spawnSync pwsh ENOENT` in `tests/office.test.mjs`, before PowerShell was supplied; clean installation added 83 packages with zero reported vulnerabilities.

Read `evidence/m3-source-validation.md` before real-source work. It records ten HTTP 200 official-byte retrievals, exact revisions/hashes, unresolved documents and retention/currentness/applicability limits, all five candidates and all 25 coverage rows. Direct bytes show Potter 5403592 Rev Q (4/26) and 5403638 Rev F (07/24); earlier Rev L/E are history. The IPA-4000 panel-key and HS-24WR suffix links are unresolved. All real candidates remain disabled, IPA-4000 + HS-24WR has `compatibilityClaim: false`, G3/G4 and independent source review remain Pending, and Indiana adoption/NFPA access remain Incomplete.

Next - Checkpoint this documentation, then execute Task 1 test-first: create synthetic catalog fixtures/tests, confirm the missing-module failures, implement strict canonical/source/fact/package-pin contracts, and run focused and full verification. Real-source entry and acceptance stay in Task 13. No migration, installation, merge, release or independent engineering/security/office approval is authorized or claimed.

## M3 plan corrections · December 14, 2026

The private `dev/0.4.0-incomplete` branch starts at `574a2e47cdecf353ef19e626c2db8d1e2d824d2e`. This documentation revision builds on `8c810bacc259fb281219f11eb13b7fe02738e9ec` in draft PR #6. Application 0.4.0, source specification 0.1.0 and project schema 1 remain unchanged.

The owner approved the written design. The revised [implementation plan](docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md) and [source checklist](docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md) still await implementation approval. See PROGRESS.md and evidence/current.json for affected files, requirement groups and observed checks. The clean local baseline passed TypeScript, 50 Node tests including clipboard, build and 21 Edge scenarios. The earlier clipboard failure did not recur. Verify the latest remote SHA and Windows jobs separately.

After approval, complete the source access and identity register before Task 1. Compare Potter 5403592 Rev Q and 5403638 Rev F with the earlier leads. Check the IPA-4000 panel key and HS-24WR suffix independently. The HS-24 horn entry cannot establish coverage for the HS-24WR candidate. G3 and G4 are open. Missing evidence blocks the affected real claim while synthetic work can proceed. No M3 implementation, migration, installation, merge, release or professional acceptance. Keep the office workstation review pending.

## 0.3.1 NEXT-10 launcher shutdown and installer launch implementation

December 13, 2026. The owner-approved plan is docs/superpowers/plans/2026-12-13-launcher-shutdown-installer-launch.md. Red checkpoint 8fe3690 reproduced the original delayed-event defect with Service exit left the stale waiting message. Checkpoint ecdb553 extracts named CloseService and ServiceStopped transitions: delayed exit now clears the waiting state, disables Open workspace and reports that the local service stopped. Canceled confirmation preserves the workspace; repeated closes do not close service input again; production retains graceful five-second waiting without forced termination. Both launcher tests and TypeScript pass.

Checkpoint 698250a adds one Inno Setup post-install entry for **Launch Fire Alarm Design Studio**, checked by default, using nowait, postinstall, skipifsilent and runasoriginaluser without unchecked. The installer regression failed for the missing Run section before implementation; both setup tests and TypeScript now pass.

Clean local verification passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. Clean npm ci installed 83 packages with zero reported vulnerabilities. The unsigned development bundle artifacts/Studio-xSCHdk passed packaged startup, static assets, orderly shutdown and persisted-project checks; Studio.exe SHA-256 is 9de59a7f62d3e0cca507461a54d17d4f9d58afcfb9043049a7dbf1288241b047. No owner-PC installation occurred.

Hosted push run 49176949406 and PR run 49176954948 on 5063b45966b369ffa4cec9de0eb0fa7335d33755 each passed all 50 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged startup/persistence and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The selected unsigned installer artifacts/0.3.1-5063b45/Studio-0.3.1-unsigned-dev-x64.exe matches the job log, sidecar and two independent local SHA-256 calculations: F19202148C6E59263E993E06E414288B421A9A31325CABE6861E64EBA32B6453.

Owner acceptance on December 13, 2026 confirmed that all NEXT-10 checks passed: checkbox default, selected launch, cleared opt-out, delayed close with stopped status and disabled Open workspace, canceled close, and ordinary restart with project persistence. NEXT-10 is now Verified; NEXT-07, NEXT-08 and NEXT-09 remain Verified. Only the overall Pass result was recorded; no secrets or account data were retained.

Next - Give evidence/0.3.1-review.md to the independent reviewer. It fixes the incremental 0.3.1 review base and tested source, lists security/storage/UI contracts and reproduction steps, and leaves findings and decision Pending. Preserve verified 0.3.1 evidence and draft PR 4 unmerged. Independent review and the remaining release gates are separate; no merge or release is authorized by owner acceptance or completion of the checklist alone. Application 0.3.1, specification 0.1.0 and schema 1 remain unchanged. Preserve all profiles and draft PRs 1, 2 and 4 unmerged.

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
