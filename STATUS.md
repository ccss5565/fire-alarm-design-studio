# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [db3939f](https://github.com/ccss5565/fire-alarm-design-studio/commit/db3939f66cbbd9b51124079b0cb4c61fdc8ec854). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 155558424014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/155558424014) | a473f43 (Earlier or different build) | 2026-12-19 00:27:44 | PR (248 Node, 79 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 343 | 0 | 0 | 0 |
| [Run 155558397557](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/155558397557) | a473f43 (Earlier or different build) | 2026-12-19 00:25:46 | Push (248 Node, 79 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 343 | 0 | 0 | 0 |
| [Run 153101964572](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153101964572) | 644f9ea (Earlier or different build) | 2026-12-16 02:36:26 | PR attempt 2 (200 Node, 47 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 263 | 0 | 0 | 0 |
| [Run 153097539947](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153097539947) | 644f9ea (Earlier or different build) | 2026-12-16 02:27:07 | Push (200 Node, 47 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 263 | 0 | 0 | 0 |
| [Run 153064611428](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064611428) | da15e0b (Earlier or different build) | 2026-12-16 01:20:10 | PR (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 153064576936](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064576936) | da15e0b (Earlier or different build) | 2026-12-16 01:21:24 | Push (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 152954901266](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954901266) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:37 | PR (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 152954864905](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954864905) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:24 | Push (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

0.10.0 M7 Task 3 independent-review corrections are implemented red-first above remote-matched Task 3 base db3939f66cbbd9b51124079b0cb4c61fdc8ec854, with follow-up review pending. Marked referenced-selection runs retain only original catalog pins that remain canonically unchanged, ignoring unrelated additions while detecting original dependency deletion or revision/digest replacement; historical unmarked contexts retain the all-current-package path. Complete configured selection envelopes and exact configuration identity/digest now survive real API package import, revisioned project save, service restart and fresh reload. Supplemental-condition flattening uses one shared canonical helper without changing fixed flat/grouped digests, replay or JSON bytes. Review-fix RED: 29 tests, 27 passed and 2 failed — the intended unrelated-package currentness failure plus a fixture-only HTTP 400 import rejection; the importable configured-model subset and empty-project revision-0 setup corrected the fixture without production changes. Focused GREEN: 29/29; saved-run/archive regressions: 38/38; TypeScript passed. Full Node: 294/297, with two inherited local spawnSync pwsh ENOENT office cases and the persistent unchanged launcher Clipboard.GetText failure. Baseline Chromium remains 79/79 and no new e2e result is claimed. Real IPA-4000 pairings with HS-24WR/P2RLED remain Unknown and disabled; no manufacturer originals, customer data, exact real compatibility assertions, derived applied currents or transferred 27/68 counts were added. Report: .superpowers/sdd/task-3-report.md. Next is follow-up review/private checkpoint confirmation, then Task 4 under the approved plan. The independent software/security review happens once on the release candidate. No release, migration, installation, real-equipment enablement, or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 3 and its independent-review corrections are implemented red-first above remote-matched Task 3 base `db3939f66cbbd9b51124079b0cb4c61fdc8ec854` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Complete immutable configurations persist through real API save/service-restart reload, exact grouped identity/membership prevents candela and package bleed, and marked run currentness retains only unchanged original selection/package dependencies. Historical unmarked behavior and flat/grouped run digests/replay remain byte-stable. Follow-up Task 3 review is pending. Real IPA-4000 + HS-24WR/P2RLED pairings remain Unknown and blocked pending exact evidence. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Re-review the Task 3 corrections and confirm their private checkpoint/remote SHA, then execute Task 4 under the approved plan. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Task 3 review-fix RED was 29 tests, 27 passed and 2 failed: the intended unrelated-package currentness failure plus a fixture-only HTTP 400 import rejection. The importable configured-model subset and empty-project revision-0 setup corrected the fixture without production changes. Focused GREEN passed 29/29, saved-run/archive regressions passed 38/38 and TypeScript passed. Full Node passed 294/297: two inherited local `spawnSync pwsh ENOENT` office failures plus the persistent local Windows `Clipboard.GetText` failure in the unchanged launcher test. No unrelated failure was changed and no new e2e result is claimed. Logs are `artifacts/diagnostics/m7-task3-review-fix-*.log`; the original report and appended correction record are `.superpowers/sdd/task-3-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log`; existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
