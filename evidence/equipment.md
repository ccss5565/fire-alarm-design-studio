# 0.6.0 catalog-first equipment-review implementation evidence

## December 16, 2026 · Implementation complete; owner acceptance pending

- Branch/worktree: `dev/0.6.0-incomplete` in `artifacts/worktrees/equipment-0.6.0`.
- Specification: `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md` (owner-approved December 16, 2026).
- Plan: `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` (owner-approved December 16, 2026, "approve plan"), executed inline without subagents.
- Application/source specification/project schema: `0.6.0` / `0.1.0` / `1`; no project or catalog database migration.
- Implementation head (remote-matched): `787f401cfa53d0fbefccccf126bd6b2e7438ef4b` (`test: verify equipment review edge cases and failure paths`).
- PR #7 and `dev/0.5.0-incomplete` are untouched. A separate 0.6.0 draft PR remains pending; no merge is authorized.
- All fixtures are synthetic (`Synthetic` manufacturer, `TEST-*` models). No real manufacturer data, production NFPA content, real-equipment enablement, or professional approval is included.

## Task-by-task red/green record

| Task | Commit | Red observed | Green result |
|---|---|---|---|
| 1 Contracts, setting-group context, fixtures | `78de3b0` | Missing-module/export failures for `shared/equipment.ts` and `settingGroups` | Equipment tests 3/3; full Node 201 pass / 2 environmental |
| 2 Shortlist, setting choices, fact resolution | `3003bad` | Missing `panelOptions`/`shortlistModels`/`settingChoices`/`resolveModelFacts`/`evaluateGroup` exports | Focused 7/7; catalog/compatibility/equipment 24/24 |
| 3 Candidate application + arithmetic fixtures | `70c1c25` | Missing `applyEquipmentCandidate`/`previewEquipment` exports | Equipment tests 10/10; full Node 208 pass / 2 environmental |
| 4 Multi-group run context + staleness | `0f7bf41` | Missing `equipmentRunContext` and group-aware staleness behavior | Focused 29/29; full Node 210 pass / 2 environmental; catalog-worksheet 2/2 |
| 5 Server equipment intent | `cc7fddb` | `equipment` command rejected (400) and `validateEquipmentAcceptance` absent | Focused 44/44; full Node 213 pass / 2 environmental |
| 6 Client transaction + Review → Equipment UI | `b8c51f6` | No Equipment tab / Apply equipment control in Chromium | `tests/equipment.spec.ts` 1/1; full Chromium 48/48; Node 213 / 2 environmental |
| 7 Edge cases + UI gaps | `787f401` | Scenario-first against implemented UI; the `{n} selected` count/checkbox initially ignored saved-evidence gating (found while writing scenario 8) and was corrected before the run | Equipment spec 10/10; full Chromium 57/57 zero skips; Node 213 / 2 environmental |

The 2 Node failures in every run are `spawnSync pwsh ENOENT` in `tests/office.test.mjs` (PowerShell 7 unavailable this session) — a previously recorded environmental limitation, not a code regression.

## Deviations from the approved plan (all recorded in CHANGELOG.md)

- Fixture gained a fourth assertion `test-nac-hs-p` (shortlisting requires an assertion) with explicit `currentLimit: null` (the partial model has no documented NAC current; an `unknown` final evaluation would block Apply forever), and assertion evidence cites two distinct verifiers (catalog store publication requires ≥ 2 distinct verifiers per assertion's facts).
- A second synthetic panel `test-panel-2` (TEST-P2) supports the panel-change staleness scenario.
- The `settingsContext` test helper was restructured so `conditions` is applied inside the helper; the panel worksheet selection forms a third setting group with empty settings (the plan expected two).
- The deselection fixture gives the deselected horn-strobe an explicit all-zero load: the engine treats absent loads as unknown (missing never becomes zero), and the owner-approved §12.2 deselected totals (144/324 mA standby/alarm, 3.618 Ah raw, 4.77576 Ah required, 2.22424 Ah remaining, supply 194/1,606 mA) presuppose explicit zeros. The approved numbers are unchanged and now verified against the engine.
- Run-context `assignments` remain the existing route-assignment computation (zero in the fixture); staleness tests pin rule packages and runs into project engineering exactly as the real save flow does; the legacy-run test omits the `settingGroups` key rather than setting it to `undefined`.
- Server package-digest recomputation strips the `digest` field first; whole-project equality uses a key-order-insensitive deep compare (`canonicalize` rejects binary fractions such as factor 1.2); Set-valued path comparisons are explicit membership checks; the failed-group message includes the evaluation state.
- The Review modal defaults to the Issues tab to preserve existing behavior and tests (Equipment remains the first tab). Browser scenarios use the actual `Calculations.tsx` labels; the Equipment tab is a `tab` role; the placement tool stays active after placement; saved evidence renders in an open details section; estimate numbers render with `maximumFractionDigits: 12`.
- Panel-change run staleness in the Issues tab is covered by Task 4 unit tests; the browser fixture installs no rule package, so the browser scenario verifies the explicit panel-change alert and no-write behavior instead.

## Observed verification (implementation head `787f401`)

Using the recorded Node 24.19.0 binary (`artifacts/runtime/m4-node/node_modules/node/bin/node.exe`); log `artifacts/diagnostics/equipment-implementation-local.log`:

- TypeScript `--noEmit`: passed.
- Production build (`vite build`, icons, OCR assets, cache): passed; existing nonfatal chunk-size, Lucide `use client`, placementDecisions import and NO_COLOR/FORCE_COLOR warnings remain.
- Node: 213 pass / 2 fail — both `spawnSync pwsh ENOENT` environmental (see above).
- Chromium: 57/57 passed, zero skips (48 inherited + 9 new equipment edge scenarios).
- `scripts/status.mjs` regeneration and `--check`: passed. `git diff --check`: passed.
- Limitation: `npm ci` was not rerun this session — the shimmed npm CLI is bound to a managed Node 24.21.0 without Argon2 support; the dependency tree is unchanged from the verified baseline and verification used the recorded runtime directly.

Hosted Windows checks, fresh-clone recovery, and the interrupted/disconnected rehearsals passed at this head; records are in `evidence/recovery.md` and the final `HANDOFF.md` entry. Hosted push run 49944878711/job 153941980726 and PR #9 run 49944884634/job 153942000517 succeeded at verification-docs head `29a6687801ca0e85cadda7e46456eefdf174c29e`; the recovery clone matched independent GitHub commit/tree IDs (228 tracked files) and repeated the same totals (`artifacts/diagnostics/equipment-recovery.log`). One non-reproducing PR-run failure at Task 5 head `cc7fddb` is recorded in `evidence/recovery.md`.

## Owner synthetic acceptance checklist (all Pending)

1. Open a new project, place 3 horn-strobes and 2 smoke detectors, and set the battery worksheet (24 h standby, 30 min alarm, factor 1.2, 7 Ah battery, 50 mA base auxiliary, 0 mA other).
2. Open **Review → Equipment**, choose manufacturer `Synthetic`, panel `TEST-P1`, horn-strobe model `TEST-HS-A` and SLC model `TEST-SLC-1`; confirm the unsaved preview shows Required 5.13876 Ah and Remaining 1.86124 Ah with provenance tags, then **Apply equipment** and confirm the Saved indicator and six sealed selections.
3. Reload and reopen Review → Equipment; confirm the saved evidence lists TEST-P1 and per-device selections.
4. Give HS-01 explicit zero loads in Calculations → Devices, then deselect HS-01 in Equipment; confirm Required 4.77576 Ah / Remaining 2.22424 Ah and that Apply leaves HS-01's zeros untouched.
5. Choose `TEST-HS-B`; confirm the prohibited alert, disabled Apply and that no save occurs.
6. Choose `TEST-HS-P`; confirm undocumented values stay Unavailable (never zero) and Apply records only documented fields.
7. Stage a candidate and dismiss with Escape, then Cancel; confirm nothing was written.
8. After a successful Apply, select panel `TEST-P2`; confirm the panel-change review alert and that no save occurs.
9. Place another horn-strobe after saved evidence; confirm it is excluded (`3 selected`, listed under New unassigned devices) until **Add to group** (`4 selected`).
10. Export a project backup and confirm the sealed equipment evidence is present.

Acceptance, independent software/security review, qualified professional review, office/field acceptance and release remain separate gates. A passing test suite is not engineering approval.
