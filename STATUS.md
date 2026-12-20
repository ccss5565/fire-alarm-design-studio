# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [a394322](https://github.com/ccss5565/fire-alarm-design-studio/commit/a394322d55a488f78973f5614f1daedca4caab6e). Newer work needs separate verification.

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

0.10.0 M7 Task 12 is implemented and locally verified above remote-matched base a394322d55a488f78973f5614f1daedca4caab6e (tree b602a735cd2fcf878a9fdf1df2b64d6aef13b7fd), with independent Task 12 review pending before Task 13. Generated scope now produces sealed deterministic staging, non-persisted ghosts/coverage and one atomic combined placement+Equipment Accept without a wizard-created run. Reopen/Undo/Redo, archive/restore/re-import, sealed offline replay/rationale and recovery-aware dropped-response reconciliation are covered. Browser tests use deterministic locators and explicit restored preferences; legacy Placement assertions use the real component through the isolated test-only workflow harness. New synthetic 400/784 sq ft ratings are scoped locally and the shared M7 catalog fixture is unchanged. Final installed Chromium passed 95/95 with zero skips; focused wizard/recovery/offline passed 16/16 and placement/history 13/13. Direct Node archive/recovery passed 10/10 and regressions 81/81. Fresh TypeScript/build passed. Full direct Node: 659 tests / 657 pass / 2 fail / 0 skip, only the inherited spawnSync pwsh ENOENT office cases. Earlier RED and corrected-fixture logs remain retained. No hosted Windows run, fresh recovery or owner acceptance is claimed. No schema change, migration, merge, release, installation, real-equipment enablement or engineering approval is claimed. Report: .superpowers/sdd/task-12-report.md. Next is independent Task 12 review, then Task 13 final evidence/acceptance handoff.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current Task 12 correction implementation** - All six independent-review findings are corrected red-first above remote-matched base `1145b99f8c4218db6d50239b01ba9bdbec13066c` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open and unmerged. Exact sealed configuration/Room-shape coverage drives generated/persisted/offline overlays; reopen restores authoritative results without a new draft/revision/run; preview and final Accept share placed-route preparation but only Accept builds/submits the combined transaction once; Simple displays the complete selected tuple. The full Chromium matrix now covers the previously missing arithmetic, placement, forged-intent, staleness, generated pending, recovery, M6 and archive/corruption workflows. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration.

**Next Task 12 gate** - Independently re-review all corrections and confirm the normal private commit/fetch/remote SHA, then execute Task 13 only after review passes. Final installed Chromium passed **110/110 with zero skips**; adjacent browser matrix 44/44. Focused final Node archive/recovery/wizard-actions/combined suites passed 26/26. TypeScript/build passed. Full direct Node was **663 tests / 660 pass / 3 fail / 0 skip**, only two inherited `spawnSync pwsh ENOENT` office cases and the unchanged intermittent launcher clipboard case. Logs are `artifacts/diagnostics/m7-task12-review-*`; report `.superpowers/sdd/task-12-report.md`.

**Harness and fixture boundary** - Legacy production Equipment/Placement entry surfaces remain deliberately replaced, not retained as hidden competing UI. The test-only workflow harness preserves strict assertions against the real legacy components through an isolated same-origin route; nothing is added to production `dist`. Browser tests use deterministic locators and explicit restored coverage preferences. New 400/784 sq ft synthetic ratings are scoped locally to wizard/recovery/offline fixtures, and `tests/fixtures/m7-catalog.mjs` is unchanged after the shared-rating regression was reverted.

**Remaining scope and gates** - Independent Task 12 review and Task 13 final evidence/owner acceptance handoff remain pending. Real IPA/HS/P2RLED configurations and pairings remain inspectable, Unknown and blocked. Independent software/security review happens once on the release candidate. No owner acceptance, engineering approval, release, migration, installation or real-equipment enablement is claimed.

**Prior Task 10 record** - Task 10 shared client recovery, retained exact intent identity, synchronous locks, success-only project/Undo installation, committed-snapshot adoption and explicit identical-retry/new-draft rules are implemented above their recorded bases. Third-review corrections complete initial IndexedDB persistence before query/save and make account-scoped asynchronous cleanup/writer invalidation fail closed. Application/source specification/project schema remain 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained. Full Task 10 evidence and correction records are in `.superpowers/sdd/task-10-report.md` and `artifacts/diagnostics/m7-task10-*.log`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
