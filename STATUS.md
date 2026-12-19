# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [3ef1463](https://github.com/ccss5565/fire-alarm-design-studio/commit/3ef1463ee4878196520d22e3a6033ce03b1d9335). Newer work needs separate verification.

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

0.10.0 M7 Task 8 is implemented red-first above remote-matched base 3ef1463ee4878196520d22e3a6033ce03b1d9335, with independent review pending. Shared acceptance kinds/status and complete canonical intent digests are implemented. The additive identity.acceptances ledger serializes first requests and identical retries with BEGIN IMMEDIATE, returns committed results without reapply, sanitizes pre-commit rejection metadata, requires commit inside the project revision transaction, and reconciles pending restart rows to committed, retryable or sticky integrity-blocked states from stored revision/audit evidence. Service initialization performs recovery before listening. RED: expected missing ledger module, 0 pass / 1 fail; a later sticky-integrity regression also failed before correction. GREEN: acceptance 11/11 and acceptance/interrupt/accounts 15/15; TypeScript clean. Final full Node: 498/501, with only two inherited spawnSync pwsh ENOENT office cases and the unchanged launcher Clipboard.GetText failure. The concurrent control produced two revisions without coordination and exactly one with the ledger. No endpoint transaction matrix, UI/client recovery, schema-version change, migration, release, installation, real-equipment enablement or engineering approval is claimed. Report: .superpowers/sdd/task-8-report.md. Next is Task 8 independent review, then Task 9.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner explicitly approved the 0.10.0 M7 written specification and written implementation plan on December 18 with **"approved swarm it"**. Task 8 is implemented red-first above remote-matched Task 8 base `3ef1463ee4878196520d22e3a6033ce03b1d9335` on distinct private branch `dev/0.10.0-incomplete`; draft PR #14 is open. The additive durable ledger serializes first requests and identical retries, returns committed results without reapply, sanitizes pre-commit rejection metadata and reconciles restart evidence to committed, retryable or sticky integrity-blocked states. Startup recovery runs before listening. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained.

**Next** - Independently review Task 8 and confirm the private checkpoint/remote SHA, then execute Task 9 only within the approved plan. Do not add the endpoint transaction matrix or wizard UI/client recovery to Task 8. The independent software/security review happens once on the release candidate. Server/API work follows M7. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - RED was 1 test, 0 passed and the expected missing-ledger-module failure; a later sticky-integrity regression also failed before correction. GREEN passed acceptance 11/11 and acceptance/interrupt/accounts 15/15; TypeScript passed with no diagnostics. Final full direct Node passed 498/501: two inherited local `spawnSync pwsh ENOENT` office failures plus the persistent local Windows `Clipboard.GetText()` / `ExternalException` failure in the unchanged launcher test. The concurrent control produced two revisions without coordination and exactly one with the ledger. Clean installation added 83 packages with zero vulnerabilities. The pre-edit `npm run verify` passed TypeScript/build, encountered the three known failures and did not reach e2e. No post-implementation e2e result is claimed. Logs are `artifacts/diagnostics/m7-task8-*.log`; the report is `.superpowers/sdd/task-8-report.md`. Baseline Chromium remains 79/79 from `artifacts/diagnostics/m7-baseline-e2e.log` and is not a Task 8 result.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
