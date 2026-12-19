# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [3d6829f](https://github.com/ccss5565/fire-alarm-design-studio/commit/3d6829f77e407dfe4e3ecee09f483351bc906583). Newer work needs separate verification.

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

0.10.0 M7 Task 4 is implemented red-first above remote-matched base 3d6829f77e407dfe4e3ecee09f483351bc906583, with main-agent review pending. The shared wizard electrical adapter canonically binds floor/route/NAC/sorted current members, calls existing calculate() exactly once, selects by exact route ID, labels the Decimal selected-device subtotal partial, and preserves all-member full-route capacity and radial-drop results. Unresolved unselected current and missing resistance remain unavailable; explicit zero stays resolved. Invalid/missing/deleted/mixed/wrong-kind/wrong-floor routes, stale membership, overload, negative margin and unavailable aggregate NAC/I/O/P-Link inputs block the advisory Accept state. Separate per-NAC 3 A and shared-supply 10 A results never substitute for one another. Four independent fixtures pin HS derived 280/344 mA and P2RLED published 140/152 mA loads with exact hand-derived voltage results. RED: 5 tests, 4 passed and 1 expected missing-module failure. Focused GREEN: 42/42; TypeScript passed. Full Node: 321/324, with two inherited local spawnSync pwsh ENOENT office cases and the persistent unchanged launcher Clipboard.GetText failure. Baseline Chromium remains 79/79 and no new e2e result is claimed. Electrical algorithms, real IPA pairings, HS derived 70/86 mA, the scoped 15 cd 70 mA Studio allowance and P2RLED published 35/38 mA RMS remain unchanged. No acceptance builder, placement/server/wizard UI, manufacturer originals, customer data or real-equipment enablement was added. Report: .superpowers/sdd/task-4-report.md. Next is Task 4 review/private checkpoint confirmation, then Task 5. No release, migration, installation or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 5 is implemented red-first above remote-matched base `b7063fb6950f6abcb25a1ec35b39e9cf14642c34` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Placement now has explicit strict v1/v2 contracts, configuration-bound evidence selection, sealed offline v2 replay, caller-assigned IDs/NAC bindings and required Equipment selection bindings. Finalization independently reconstructs intermediate devices/routes and verifies exact selection configuration and retained evidence. Legacy v1 behavior and fixed smoke/M6 strobe digests remain unchanged. Standalone Accept refuses v2 pending the later combined workflow. Main-agent Task 5 review is pending. Real IPA-4000 + HS-24WR/P2RLED pairings remain Unknown and blocked pending exact evidence. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Review Task 5 and confirm its private checkpoint/remote SHA, then execute Task 6 under the approved plan. Do not add wizard UI or combined Accept to Task 5. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Task 5 RED was 41 tests, 24 passed and 17 intended v2 failures, with all legacy controls passing. The added finalization-drift regression failed before its fix and passed afterward. Focused GREEN passed 42/42 and 77/77 including placement/engineering; TypeScript passed. Full Node passed 340/343: two inherited local `spawnSync pwsh ENOENT` office failures plus the persistent local Windows `Clipboard.GetText` failure in the unchanged launcher test. No unrelated failure was changed and no new e2e result is claimed. Logs are `artifacts/diagnostics/m7-task5-*.log`; the report is `.superpowers/sdd/task-5-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log`; existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
