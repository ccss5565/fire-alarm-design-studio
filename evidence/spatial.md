# 0.9.0 M6 spatial device placement implementation evidence

## December 18, 2026 · Implementation complete; owner acceptance pending

- Branch/worktree: `dev/0.9.0-incomplete` in `artifacts/worktrees/spatial-0.9.0`.
- Specification: `docs/superpowers/specs/2026-12-17-m6-spatial-device-placement-design.md` (owner-approved December 17, 2026, "approved", checkpoint `ab50c4d`), with spec Amendment 1 (ceiling-mount strobes, low-frequency sleeping-area rule; owner directive December 17, 2026, checkpoint `07bfb13`).
- Plan: `docs/superpowers/plans/2026-12-17-m6-spatial-device-placement.md` (owner-approved December 17, 2026, "approved" in direct response to the amended-plan approval request, checkpoint `5b4896f`), executed inline without subagents.
- Application/source specification/project schema: `0.9.0` / `0.1.0` / `1`; no project or catalog database migration. Version 0.8.0 is skipped — reserved by the shelved `dev/0.8.0-incomplete` pathway-reuse branch (owner priority decision December 17, 2026: new construction first).
- Implementation head (remote-matched): `ab77788f41ac3bbb59cce2b90636e7edd6e9867d` (Task 6 checkpoint).
- Parent: verified, remote-matched `61bb2ad4465c2a5124b25391b5b4bd87c587e9c4` (0.7.0 milestone merge). `main` and all prior version branches are untouched. A separate 0.9.0 draft PR remains pending; no merge is authorized.
- All fixtures are synthetic. No real manufacturer data, production NFPA content, real-equipment enablement, or professional approval is included. No audibility claims anywhere; the low-frequency tone fact governs model eligibility only.

## Task-by-task red/green record

| Task | Commit | Red observed | Green result |
|---|---|---|---|
| 1 Per-operation placement definitions | `b27bd48` | Missing exports (`placementOperationSchema` etc.) | New family tests 3/3; placement suite 32/32; full Node 232 pass / 2 environmental; TypeScript clean |
| 2 Family strategies + generalized schemas | `43ce58e` | Missing exports | New family tests 8/8 plus Task 1's 3/3; full placement suites 40/40; full Node 240 pass / 2 environmental; TypeScript clean |
| 3 Per-family acceptance + server validation | `30f7df3` | `familyLabelPrefix` not exported | New Task 3 tests 4/4; targeted suites 85/85; full Node 243 pass / 3 environmental; TypeScript clean |
| 4 Family-aware placement UI | `1cdf7ce` | No `Place devices` toolbar button in Chromium | New `tests/placement-families.spec.ts` 3/3; existing placement spec 12/12; TypeScript clean |
| 5 Coverage overlays + legend | `c67bbbc` | No `Coverage` toggle existed | Family suite 4/4; full Node 243 pass / 3 environmental; TypeScript clean |
| 6 Edge/failure browser coverage | `ab77788` | Three browser reds: missing sleeping-area low-frequency finding element; `Place devices` enabled for read-only; modified ghost-accept rejected 400 | Family suite 10/10; Node regression 16/16; full Chromium 78/78 zero skips; full Node 244 pass / 3 environmental; TypeScript clean |

The Node environmental failures are: 2× `spawnSync pwsh ENOENT` in `tests/office.test.mjs` (PowerShell 7 unavailable this session, recorded since earlier milestones) and 1× `System.Windows.Forms.Clipboard.GetText` in `tests/launcher.test.mjs` (clipboard unavailable to the harness process; first observed at Task 3, reproduces in isolation, launcher sources untouched). None is a code regression.

## Production defects found by Task 6 scenarios (all fixed red-first)

- `src/Placement.tsx` — sleeping-area horn-strobe projects whose installed models were all rated-but-standard-tone rendered no finding; the panel now derives the blocking `placement-low-frequency-required` finding.
- `src/Editor.tsx` — the toolbar `Place devices` button was missing the `disabled={readOnly}` guard every sibling tool had.
- `server/engineering.ts` `validatePlacementAcceptance` — compared expected/submitted projects with `same()`; `canonicalize` throws on any binary-fraction device coordinate, so every modified-proposal accept with browser-realistic float drop coordinates was rejected with a generic 400 (latent since Task 3; no prior test accepted a modified proposal). Fixed to `projectEqual`, matching the documented pattern used elsewhere in the same file; a permanent Node regression test pins float-coordinate acceptance.

## Deviations from the approved plan (all recorded in CHANGELOG.md)

- Task 1: the new `tests/placement-families.test.mjs` reuses the existing `syntheticPlacementDefinition`/`syntheticFact` fixture factories instead of the plan's hand-rolled fixtures.
- Task 2: mounting/tone ride as `conditions` keys (`mounting`: `wall`|`ceiling`, `tone`: e.g. `low-frequency-520hz`) on checked catalog facts — the plan's "sourced textual fact value" is schema-impossible (`fact.value` is decimal-only); `conditions` is the established categorical channel (candela/waveform precedent). `GRID_PLACEMENT_OPERATIONS` needed an explicit export from `shared/rules.ts` (Task 1 left it module-private). The per-operation refinement in the decision schema requires family/pin only for the non-grid operations (the plan text applied the full rule to both schemas; legacy smoke decisions would otherwise fail to load). `src/Placement.tsx` constraint displays became conditional.
- Task 3: strobe decisions replay **shallow** without a catalog package (sealed outputs/findings returned after device-link verification; the pinned package digest already covers the model facts — deep replay still runs whenever the package is supplied, and server validation always supplies it). Pull-station proposals/decisions seal the crossed `Door` routes as `exitDoors` (doors are live project geometry, not digest-pinned catalog content; without sealing, historical replay would depend on mutable routes). `familyLabelPrefix` is the identity map (family codes already match the label prefixes). The pull-acceptance `FAMILY_DOORS` fixture moved to midpoints on Room edges (strict project parsing rejects negative coordinates).
- Task 4: the fixture builders define the placement definition with the package's own id (`prepareRulePublication` rejects mismatched identities); the ceiling-model selection precedes package selection in the scenario (the operation derives from the model's documented mounting); the synthetic strobe catalog publishes once per service; `tests/fixtures/catalog.d.mts` gains the missing `syntheticFact`/`syntheticModel`/`syntheticSource` declarations.
- Task 5: pull stations (F) are excluded from coverage overlays entirely — exit adjacency is a placement constraint, not a coverage area (plan was silent on F). The header Coverage toggle is hidden below 780 px (the button overflowed the 390 px phone viewport — `workspace.spec.ts` scroll-width check caught it; mobile keeps the saved preference). `server/profile.ts`'s strict preferences schema gains `coverage: z.boolean().default(false)`; legacy stored preferences without the key still parse.
- Task 6: the isolated-service catalog test passes an explicit `catalogPath` 6th argument to `start()` (the catalog store otherwise defaults to a shared `studio.catalog.sqlite` beside the project DB). The `createFamilyProject` fixture floor is now 1200×800 (was 10000×10000) so ghost drags land at sane plan deltas; `tests/placement.spec.ts`'s own fixture is untouched (its drag assertions assume ~1:1 mapping). The heat-grid drag is calibrated through the sheet's fit-zoom (17 screen px ⇒ exactly 17 plan px) rather than fixed pixels. Each pointermove step of a ghost drag seals as its own modification, so the modification assertion targets the last entry rather than a length of 1.

## Observed verification (implementation head `ab77788`, Task 7 run)

Using the recorded Node 24.19.0 binary (`artifacts/runtime/m4-node/node_modules/node/bin/node.exe`); logs `artifacts/diagnostics/spatial-local.log` and `spatial-e2e.log`:

- TypeScript `--noEmit`: passed.
- Production build (`vite build`, icons, OCR assets, cache): passed; existing nonfatal chunk/dynamic-import warnings remain.
- Node: 247 tests — 244 pass / 3 fail, all recorded environmental cases (see above).
- Chromium: 78/78 passed, zero skips (72 inherited + 6 new Task 6 scenarios).
- `scripts/status.mjs` regeneration and `--check`: passed. `git diff --check`: passed.

Hosted Windows checks: push run 50328660539/job 155250197785 succeeded at verification-docs head `24c9324f046e19cbfe06455ecf396811cdfd59a6` (2026-12-18). Fresh-clone recovery and the interrupted/disconnected rehearsals are recorded in `evidence/recovery.md` (log `artifacts/diagnostics/spatial-recovery.log`). Draft PR #13 (0.9.0) is open against `main`.

## Owner acceptance bundle (December 18, 2026)

Unsigned portable development bundle built at final head `1a3031c15d32bf6d395f8a32c8f208abb4fc788d` for the acceptance walkthrough below: `artifacts/Studio-8xq617` (git-ignored, inside the spatial worktree) with `Studio.exe`, bundled Node v24.19.0 (verified — Argon2-capable), rebuilt `dist`, `service.mjs`, notices and START.txt; the packaged-service smoke test passed (service, isolated dependencies, static assets, orderly shutdown, project persistence, synthetic publication, Decimal calculation and restart replay verified). Build/packaging was run directly with the recorded 24.19.0 binary because the session PATH `node` is the Kimi Electron shim (24.21.0), which fails packaging and would bundle the wrong runtime. Not a release; no installation or production use authorized.

## Amendment 2 — dimension-entered rooms (December 18, 2026)

Owner acceptance exposed three environment/usability gaps, none present in fixture-based tests: (1) hand-drawn rooms can never satisfy the exact-rectangle placement requirement (1e-9 tolerance, raw pointer floats, no snapping); (2) the Review proposal button requires an explicit **Reviewed rule package** selection unless the project pins a package (by design); (3) UI-created projects have no code profile, so generation blocks with `placement-code-profile-unresolved` (deliberate gate; no adoption UI exists). Owner directive: "I would rather not trace a room ever & the software do it for me", simple and fast.

Implemented test-first (reds: missing `dimensionedRoom` export; no `Add room` button): `shared/geometry.ts` `dimensionedRoom` + `src/Editor.tsx` **Add room** (Drawing section; Width/Depth in feet; confirmed-scale required; read-only disabled; exact axis-aligned rectangle centered on the sheet). Spec Amendment 2 appended. New browser scenario green: Add room → Confirm room geometry → Review proposal → ghost → Accept → reload persistence. Full verification: TypeScript clean, Node 246 pass / 2 fail (recorded `spawnSync pwsh ENOENT` cases only; the intermittent clipboard case did not occur this run), Chromium 79/79 zero skips (logs `artifacts/diagnostics/addroom-node.log`, `addroom-e2e.log`).

Owner directive the same day: automatic room detection from imported architect plans is wanted as its own future milestone with parallel-agent execution explicitly authorized ("I want this! And Swarm it!"). Recorded in TASKS.md and spec Amendment 2; own spec/plan/acceptance cycle required.

### Acceptance-environment seeding (not a product change)

The owner profile catalog was empty (verified read-only: zero packages), which would have blocked every checklist item. Seeded with the same synthetic fixtures the browser suites use, via the server's own `openCatalog`/`importPackage`/`attestPackage` code path (script `artifacts/seed-m6-acceptance.mjs`, run with the recorded Node binary while Studio is closed):

- Five rule packages `synthetic.acceptance.<operation>` (one per operation), each with synthetic G3 reconciled + G4 reviewed attestations scoped `operation@1`.
- Catalog package `synthetic.acceptance.strobes`: Wall Strobe C (wall, 900 sq ft), Ceiling Horn Strobe C (ceiling, 900 sq ft), Wall Horn Strobe LF (wall, 520 Hz low-frequency), Wall Horn Strobe Standard (wall, standard tone) — all source-checked synthetic facts.
- Sample project **M6 Acceptance Sample (synthetic)**: New construction, calibrated floor (100 px = 10 ft), synthetic code profile, five rule pins + catalog pin, no routes/devices — the walkthrough starts here.

Seeding executed December 18, 2026 with Studio closed (owner-confirmed): all five rule packages published with synthetic G3/G4 attestations, the four-model strobe catalog published, and the sample project created. One seeding defect found and corrected during the walkthrough: the script initially inserted the sample project at revision 0, but the editor-lease endpoint requires revision ≥ 1 (the app's initial creation save stores revision 1), so the project opened read-only with "Editing access interrupted". Corrected the stored row to revision 1 and updated the seed script to insert at revision 1; the owner reloaded and editing access was restored. The owner's existing projects were not modified. Acceptance bundle rebuilt at the Amendment 2 head: `artifacts/Studio-Yxhw0V` (unsigned, git-ignored; bundled Node v24.19.0; packaged-service smoke test passed). No production content; the reviewed-package and code-profile gates are unchanged.

## Owner synthetic acceptance checklist — COMPLETE, 7/7 ACCEPTED (revised for Amendment 2 and the seeded environment)

The owner explicitly accepted item 1 ("all of that worked") and item 2 ("that worked too"), then confirmed the remaining walkthrough with "I tested all of them". Items 3–7 are therefore owner-accepted on that statement.

1. ✅ Accepted December 18, 2026 — open **M6 Acceptance Sample (synthetic)**; Drawing → **Add room** → Width 30, Depth 20 → **Create room**; Place devices → **Place smoke detectors** → Room-1 → **Confirm room geometry** → after Saved, reopen Place devices → smoke → select Room-1, Ceiling condition **Flat, smooth, unobstructed**, Reviewed rule package `synthetic.acceptance.rectangular-smoke-grid` → **Review proposal** → ghost grid → **Accept placement** → `S-01…` persist after closing and reopening the project.
2. ✅ Accepted December 18, 2026 — same flow with **Place heat detectors** (package `synthetic.acceptance.rectangular-heat-grid`); confirm `H-` labels after Accept.
3. ✅ Accepted December 18, 2026 — **Place strobes**: Strobe model **Wall Strobe C**, package `synthetic.acceptance.wall-strobe-coverage`; confirm the ghost preview along the longer walls and `V-` labels after Accept.
4. ✅ Accepted December 18, 2026 — **Place horn strobes**: tick **Sleeping area** and confirm the model picker restricts to **Wall Horn Strobe LF** (the standard-tone model disappears); also place **Ceiling Horn Strobe C** without Sleeping area (package `synthetic.acceptance.ceiling-strobe-coverage`) and confirm the centered ceiling grid.
5. ✅ Accepted December 18, 2026 — **Place pull stations**: draw a Door route crossing the room edge first (More tracing tools → **Trace door**, click both jambs on the boundary); confirm one proposal per crossing Door beside it; a room without Door routes shows the blocking `placement-exit-unmarked` finding with no ghost.
6. ✅ Accepted December 18, 2026 — toggle **Coverage** on: confirm the per-family translucent overlays with visible gaps, the legend, inclusion in print output, and persistence across reload.
7. ✅ Accepted December 18, 2026 — **Export** → **Project backup**, then re-import the `.fads` file; confirm every placed family replays with no placement integrity findings.

Owner synthetic acceptance is complete (7/7), and PR #13 merged into `main` as `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0` (tree `fe7faa0402d88bfc352123631e13bf9c37a24ceb`; parents `bcfbde7c008e1f63f0323c2830b34807728e5c98` + exact verified candidate `a473f4365eca492217c26b7ade1e413ff79b61ef`). The merged tree exactly matches the candidate and `dev/0.9.0-incomplete` is retained. Local merged-candidate verification passed TypeScript, production build, Node 246/248 (2 recorded environmental cases) and Chromium 79/79. Exact-candidate hosted Windows push run 50417273571 and PR run 50417281363 both passed. Earlier hosted run 50414758760 at documentation-only head `8c5fb8f` passed 248/248 Node tests but failed after one 90-second browser timeout and cascading temporary-fixture cleanup errors; it is superseded by the two green exact-candidate runs. This merge is development history only: no release, migration, installation, real-equipment enablement, or professional approval; the independent software/security review happens once on the release candidate (ADR 006).
