# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [0c59f2f](https://github.com/ccss5565/fire-alarm-design-studio/commit/0c59f2f030f65996d4f0aa8be1405b6c70c651a0). Newer work needs separate verification.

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

0.10.0 M7 Task 7 is implemented red-first above remote-matched base 0c59f2f030f65996d4f0aa8be1405b6c70c651a0, with independent review pending. The strict combined placementEquipment builder derives placed and route-assigned devices, recalculates NAC membership, applies configured Equipment with explicit identities and finalizes v2 using actual ordered selection bindings. Generated NAC appliances receive explicit zero non-NAC/SLC inputs before sourced nacMa is applied. The API enforces mutual exclusion and positive leased revisions. The server independently verifies installed packages, G3/G4 evidence, exact configuration/facts/sources and immutable runs/history, rebuilds from the stored base and requires full structural project equality. RED: 2 tests, 0 passed and 2 expected missing-module failures. Focused GREEN: 50/50; combined/Equipment/placement regressions: 134/134; TypeScript passed. Full Node: 487/490, with two inherited local spawnSync pwsh ENOENT office cases and the persistent unchanged launcher Clipboard.GetText failure. The pre-edit npm run verify timed out during tests after TypeScript/build and was not green. Baseline Chromium remains 79/79 and no new e2e result is claimed. No wizard UI/client recovery, durable ledger, manufacturer originals, customer data or real-equipment enablement was added. Report: .superpowers/sdd/task-7-report.md. Next is Task 7 independent review/private checkpoint confirmation, then Task 8. No release, migration, installation or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 7 is implemented red-first above remote-matched Task 7 base `0c59f2f030f65996d4f0aa8be1405b6c70c651a0` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. The strict combined builder derives placed/route-assigned devices, applies configured Equipment with explicit identities and finalizes v2 using actual ordered selection bindings. The API accepts only the mutually exclusive positive-revision command; independent server validation reloads exact installed evidence, preserves runs/history and structurally compares the complete rebuilt project. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Independently review Task 7 and confirm the private checkpoint/remote SHA, then execute Task 8 only within the approved plan. Do not add wizard UI/client recovery or the durable acceptance ledger to Task 7. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - RED was 2 tests, 0 passed and two expected missing-module failures. Focused GREEN passed 50/50 and combined/Equipment/placement regressions passed 134/134; TypeScript passed with no diagnostics. Full direct Node passed 487/490: two inherited local `spawnSync pwsh ENOENT` office failures plus the persistent local Windows `Clipboard.GetText()` / `ExternalException` failure in the unchanged launcher test. Clean installation added 83 packages with zero vulnerabilities. The pre-edit `npm run verify` timed out during tests after TypeScript/build and is not green. No post-implementation e2e result is claimed. Logs are `artifacts/diagnostics/m7-task7-*.log`; the report is `.superpowers/sdd/task-7-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log` and is not a Task 7 result.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
