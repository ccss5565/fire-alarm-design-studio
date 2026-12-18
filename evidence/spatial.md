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

## Owner synthetic acceptance checklist — ALL PENDING

1. ⬜ Pending — create a New construction project, calibrate a floor, draw a Room; Place devices → Place smoke detectors; confirm the spacing-grid ghost preview, Accept, and that `S-01…` devices persist across reload.
2. ⬜ Pending — Place heat detectors in a Room the same way; confirm the ceiling attestation, the ghost preview, and `H-` labels after Accept.
3. ⬜ Pending — Place strobes: confirm the catalog model picker (mounting and rating labeled), the coverage-count ghost preview along the longer walls, and `V-` labels after Accept.
4. ⬜ Pending — Place horn strobes with the Sleeping area attestation: confirm the picker restricts to low-frequency (520 Hz) models; with only standard-tone models installed, confirm the blocking finding appears and nothing is placed. Also confirm a ceiling-mount horn strobe model places a centered ceiling coverage grid.
5. ⬜ Pending — Place pull stations: confirm proposals appear beside each Door route crossing the Room; in a Room without Door routes, confirm the blocking `placement-exit-unmarked` finding and no ghost.
6. ⬜ Pending — toggle Coverage on: confirm the per-family translucent coverage overlays with visible gaps, the legend, inclusion in print output, and that the toggle state persists across reload.
7. ⬜ Pending — export a backup and re-import it; confirm every placed family replays with no placement integrity findings.

No merge, release, migration, installation, real-equipment enablement, or professional approval is authorized. The milestone merge stays with the owner per ADR 006 prerequisites (draft PR, green Windows verification on the exact candidate, recorded owner acceptance, owner approval); the independent software/security review happens once on the release candidate (ADR 006).
