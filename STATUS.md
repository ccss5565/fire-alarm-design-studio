# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [e7b9c68](https://github.com/ccss5565/fire-alarm-design-studio/commit/e7b9c68790acf5b89c7d8535c311d4b209ae4ff0). Newer work needs separate verification.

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

0.10.0 M7 Task 9 independent-review corrections are implemented red-first above remote-matched base e7b9c68790acf5b89c7d8535c311d4b209ae4ff0, with independent follow-up review pending before Task 10. Arbitrary Equipment/combined reconstruction and ledger-begin exceptions now retain generic HTTP 500 outcome-unknown behavior; only known validation messages, historical integrity codes, acceptance conflicts and recognized storage failures receive specific mappings. Wizard transactions independently recheck Manager/Admin authority. Expanded both-kind real-API coverage includes fault injection, pending/byte/history preservation, restart retry, committed replay, transaction rechecks and all 20 ordered mixed-intent pairs. Review RED: 81 tests, 73 pass / 8 intended fail. GREEN: wizard 81/81, focused adjacent suites 174/174 and TypeScript clean. An intermediate Room-validation compatibility issue was corrected and affected projects/wizard suites passed 103/103. Final full direct Node: 593/595, with only two inherited spawnSync pwsh ENOENT office cases and no launcher clipboard failure. Role/edit cases use real access-endpoint session revocation and therefore do not isolate the cached-role conditional; visibility is isolated separately. No new e2e, Task 10/11 work, UI/client recovery, schema-version change, migration, release, installation, real-equipment enablement or engineering approval is claimed. Report: .superpowers/sdd/task-9-report.md. Next is independent follow-up review, then Task 10.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current third-review correction** - The two Task 10 third-review asynchronous races are corrected red-first above remote-matched base `5195f27a2c374a2c92f96879f368333567f86997` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Initial retained recovery now completes its IndexedDB transaction before installed fast-path return, authoritative query or save; failure remains outcome-unknown with zero transport/revision. Identity-bound writers invalidate synchronously on disposal/clear, all previously pending writes settle before final account deletion, exact-prefix cleanup covers malformed account-keyed records, and legitimate new same-account sessions can write after cleanup. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration.

**Next third-review gate** - Independently re-review both corrections and confirm the private checkpoint/remote SHA in `artifacts/diagnostics/m7-task10-review3-checkpoint.log`. Task 11 remains blocked until that follow-up review is complete. RED was controller 0/1, store race suite 0/6 and delayed initial-write pair 0/2. Focused tests passed 63/63, related suites 190/190, TypeScript clean; the single full direct-Node run passed 656/658 with only the two inherited `spawnSync pwsh ENOENT` office failures, and launcher tests passed. No post-correction e2e, real-browser IndexedDB or dropped-response proof was run. Logs are `artifacts/diagnostics/m7-task10-review3-*.log`; the third correction record is `.superpowers/sdd/task-10-report.md`.

**Prior Task 10 record** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. All five Important Task 10 review findings are corrected red-first above remote-matched base `3034c1b63cd063d3c48fe4afff55d27f71087e12` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. Strict Equipment and combined placement+Equipment now use immutable exact-byte recovery identity, strict runtime transport validation, safe base/current committed revision handling and session-backed retained recovery. Real production store entry points verify success-only project/stored-base/revision/Undo behavior and synchronous locks. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Independently re-review the Task 10 corrections and confirm the private checkpoint/remote SHA in `artifacts/diagnostics/m7-task10-review-checkpoint.log`. Task 11 remains blocked until that follow-up review is complete. Do not add Task 11 UI or Task 12 dropped-response browser proof here. The independent software/security review happens once on the release candidate. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Review RED was controller 28 tests / 20 pass / 8 intended fail and valid real-store 14 tests / 4 pass / 10 intended fail; raw-JSON classification was 0/1. Focused controller+store GREEN passed 42/42; related recovery/wizard/ledger/interruption/project suites passed 166/166 and TypeScript passed with no diagnostics. Final full direct Node passed 635/637, with only the two inherited local `spawnSync pwsh ENOENT` office failures; launcher tests passed. No post-correction e2e was run. Logs are `artifacts/diagnostics/m7-task10-review-*.log`; the original report and appended correction record are `.superpowers/sdd/task-10-report.md`. Baseline Chromium remains 79/79 and is not a Task 10 correction result.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
