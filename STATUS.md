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

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 6 is implemented red-first above remote-matched Task 5 final correction base `d3e8ca4e852b57b1a7978768e0e38e1685ef1a7a` (tree `4892ebc0632544a5224b28dab2bbfc059303da22`) on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Task 5's final independent specification and quality review is clean. Task 6 adds strict configured Equipment wizard contracts, deterministic explicit selection identities/timestamps, exact configuration sealing, existing-target/NAC eligibility, placement-linked reconfiguration safeguards and independent full-project server reconstruction. Only allowed device-load mappings apply; no route repair, device/placement-decision creation, derived-current/allowance persistence or calculation-run creation is permitted. Legacy standalone Equipment behavior remains separate. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Independently review Task 6 and confirm its private checkpoint/remote SHA, then execute Task 7 under the approved plan. Do not add wizard UI, combined placement+Equipment Accept or acceptance recovery/ledger to Task 6. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Pre-edit focused baseline passed 84/84. RED was 53 tests, 27 passed and 26 failed for the intended missing wizard behavior. Focused GREEN passed 61/61 and Equipment/engineering/placement regressions passed 121/121; TypeScript passed. Full Node passed 428/431: two inherited local `spawnSync pwsh ENOENT` office failures plus the persistent local Windows `Clipboard.GetText()` / `ExternalException` failure in the unchanged launcher test. Production build passed with existing warnings and a new static-import-related dynamic-import warning. Clean installation added 83 packages with zero vulnerabilities; the initial full verification timed out during Node and is recorded as incomplete. No post-implementation e2e result is claimed. Logs are `artifacts/diagnostics/m7-task6-*.log`; the report is `.superpowers/sdd/task-6-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
