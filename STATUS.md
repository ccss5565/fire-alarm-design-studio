# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [7f2ca53](https://github.com/ccss5565/fire-alarm-design-studio/commit/7f2ca53). Newer work needs separate verification.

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

0.10.0 M7 Task 1 independent review is clean. Task 2 is implemented red-first above remote-matched Task 1 base 7f2ca53c422791403124dc9e9685a96ce5b9dfbc and is self-reviewed, with main-agent review pending. Exact package/model/configuration resolution, full-condition/source/review/unit/mapping validation, canonical resolver digests, strict configured groups and evidence-aware installed-model browsing are included. Real HS preview exposes separate derived 70/86 mA and the scoped 15 cd Studio allowance; P2RLED exposes published 35/38 mA RMS directly. Derived/allowance values do not enter appliedFields or run.sourceFacts. Expected RED: 1 pass / 18 fail with the legacy control passing. Focused GREEN: 50/50; TypeScript passed. Full Node: 282/285, with two inherited local spawnSync pwsh ENOENT office cases and an unchanged launcher Clipboard.GetText failure reproduced in isolation. Baseline Chromium remains 79/79 and no new e2e result is claimed. Real IPA-4000 pairings with HS-24WR/P2RLED remain Unknown and disabled; no manufacturer originals, customer data, exact real compatibility assertions or transferred 27/68 counts were added. Full report: .superpowers/sdd/task-2-report.md. Next is Task 2 review/private checkpoint confirmation, then Task 3 under the approved plan. The independent software/security review happens once on the release candidate. No release, migration, installation, real-equipment enablement, or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 1 independent review is clean. Task 2 is implemented red-first above remote-matched Task 1 base `7f2ca53c422791403124dc9e9685a96ce5b9dfbc` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. The exact resolver, strict configured-group schema, evidence-aware installed-model browser and 19 resolver tests are implemented and self-reviewed; main-agent review is pending. Real IPA-4000 + HS-24WR/P2RLED pairings remain Unknown and blocked pending exact evidence. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Review Task 2 and confirm its private checkpoint/remote SHA, then execute Task 3 under the approved plan. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Task 2 expected RED was 1 pass / 18 fail with the legacy characterization control passing; focused GREEN passed 50/50 and TypeScript passed. Full Node passed 282/285: two inherited local `spawnSync pwsh ENOENT` office failures plus a reproducible local Windows `Clipboard.GetText` failure in the unchanged launcher test, also reproduced in isolation. No new e2e result is claimed. Task 2 logs are `artifacts/diagnostics/m7-task2-*.log` and the full report is `.superpowers/sdd/task-2-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log`; existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
