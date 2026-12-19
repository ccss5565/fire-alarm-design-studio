# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [9f0abd7](https://github.com/ccss5565/fire-alarm-design-studio/commit/9f0abd72b19c5007ee47bd23c4f8a65fe67b7aea). Newer work needs separate verification.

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

0.10.0 M7 Task 8 independent-review corrections are implemented red-first above remote-matched base 9f0abd72b19c5007ee47bd23c4f8a65fe67b7aea, with independent follow-up review pending before Task 9. All seven findings are addressed: main/identity/coordination use rollback journals and FULL synchronization; a dedicated sidecar excludes second live services; existing committed/pending replay precedes unrelated integrity gating; recovery verifies pending and committed rows against exact Revision saved identity/digest/adjacent transition and stored revision/update; rejection is forbidden inside a project transaction and persists only allowlisted messages; worker failure handling and cleanup are bounded. Actual subprocess crash tests cover project-only, identity-only, before-commit and after-commit boundaries. Review RED: 24 tests, 14 pass / 10 intended fail. GREEN: focused 24/24, related persistence/startup 60/60 and TypeScript clean. Full direct Node: 512/514, with only two inherited spawnSync pwsh ENOENT office cases; the intermittent unchanged launcher Clipboard.GetText failure did not occur and remains a known environmental concern. No new e2e, endpoint transaction matrix, UI/client recovery, schema-version change, additional migration, release, installation, real-equipment enablement or engineering approval is claimed. Report: .superpowers/sdd/task-8-report.md. Next is independent follow-up review, then Task 9.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 9 is implemented red-first above remote-matched base `3f8fb2bdb629fbd3ca28741d70f9dd784cf48d83` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Both wizard paths now use the durable acceptance ledger and existing project transaction, with an authenticated visibility-scoped status query, pending/committed replay, canonical identity conflicts, sanitized known rejection and restart reconciliation. `save()` explicitly routes combined placement+Equipment while retaining legacy commands. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Independently review Task 9 and confirm the private checkpoint/remote SHA, then execute Task 10 only within the approved plan. Do not add Task 10 client outcome-unknown recovery or wizard UI to this task. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - RED was 22 tests, 1 passed and 21 intended failures. Final wizard API passed 22/22; focused acceptance/Equipment/combined/interruption suites passed 111/111 and TypeScript passed with no diagnostics. Full direct Node passed 534/536, with only the two inherited local `spawnSync pwsh ENOENT` office failures; the intermittent unchanged launcher `Clipboard.GetText()` / `ExternalException` limitation did not occur in this run. Pre-edit clean installation succeeded and verification completed TypeScript/build before reaching 512/514 with the same office failures and stopping without e2e. No post-implementation e2e was run. Logs are `artifacts/diagnostics/m7-task9-*.log`; the report is `.superpowers/sdd/task-9-report.md`. Baseline Chromium remains 79/79 and is not a Task 9 result.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
