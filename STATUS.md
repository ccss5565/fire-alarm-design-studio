# Development status

Application 0.10.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [e521ca2](https://github.com/ccss5565/fire-alarm-design-studio/commit/e521ca2b27b7280ec5e60a42cd4def554f6a928d). Newer work needs separate verification.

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

0.10.0 M7 Task 13 verified pushed candidate e521ca2b27b7280ec5e60a42cd4def554f6a928d (tree e818c54e3cb15814c919898f66c104ae99ddaccc), preserving implementation tree aa0b8f658db05ddac5b22686e4cf1fc09d830352. Local and fresh-clone TypeScript, build, assets, status/diff and Chromium 110/110 with zero skips passed; direct Node was 660/663 with zero skips and the same launcher clipboard plus two office spawnSync pwsh ENOENT failures. Startup npm run verify stalled during Node and remains incomplete. Hosted push run 50594537804/job 156115522391 passed 663/663 Node, 110/110 Chromium, packaged service/storage and all 16 retention combinations, but failed overall retrieving unsigned-internal-windows-x64 from baseline run 49031028276 and skipped installer checks. PR run 50594540678/job 156115530147 passed 663/663 Node but Chromium was 99 pass / 11 fail / 0 skip; packaging, retention and installer checks did not run. Neither failed workflow is promoted into the green dashboard run table. Fresh-clone identity/status/fsck, separate interrupted/disconnected synthetic tests and manual reconnect/divergent-merge/non-force-dry-run reconciliation passed; these are not fresh-maintainer or separate-office review. Task 13 remains incomplete pending green hosted Windows. All 14 owner demonstrations remain Pending; fresh-maintainer identification is separately pending. Final handoff is the commit of this entry; actual SHA/remote comparison is in ignored .superpowers/sdd/task-13-report.md. Application/source specification/project schema remain 0.10.0/0.1.0/1; no migration, merge, release, installation, real-equipment enablement or engineering approval is claimed.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Completed Task 12 gate** - Independent specification and quality re-review approved correction head `17b6fc7d78078a24af7debc84337f447dce19679` (tree `71fd29786faa56b5844b01b1dd5b4661a05bec80`) and explicitly authorized Task 13. The private local/remote checkpoint matches. Fresh reviewer focused Node passed 119/119 and Chromium 44/44; recorded full Chromium passed 110/110. Full direct Node remains 660/663 with the two inherited office `spawnSync pwsh ENOENT` failures and unchanged launcher clipboard case. Report: `.superpowers/sdd/task-12-report.md`.

**Current Task 13 — incomplete / hosted blocked** - Exact local candidate verification, evidence and synthetic recovery are recorded in `evidence/manufacturer.md` and `evidence/recovery.md`, including the separate unchecked 14-item owner checklist. Verified pushed candidate `e521ca2b27b7280ec5e60a42cd4def554f6a928d` (tree `e818c54e3cb15814c919898f66c104ae99ddaccc`) preserves implementation tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`. Hosted push run `50594537804` passed Node 663/663, Chromium 110/110, packaged service/storage and all 16 retention combinations, but failed baseline artifact retrieval and skipped installer checks. PR run `50594540678` passed Node 663/663 but Chromium was 99 pass / 11 fail / 0 skip; packaging/retention/installer steps did not run. Fresh-clone identity/status/fsck, separate interrupted/disconnected synthetic tests and manual reconnect/divergent-merge/non-force-dry-run reconciliation passed. Next resolve both hosted failure modes in separately authorized work and rerun green on the new exact candidate; fresh-maintainer identification is separately pending with the main agent. Application/source specification/project schema are 0.10.0/0.1.0/1; no migration. Draft PR #14 remains open and unmerged; owner acceptance, merge, release, installation, real-equipment enablement and engineering approval are not claimed.

**Harness and fixture boundary** - Legacy production Equipment/Placement entry surfaces remain deliberately replaced, not retained as hidden competing UI. The test-only workflow harness preserves strict assertions against the real legacy components through an isolated same-origin route; nothing is added to production `dist`. Browser tests use deterministic locators and explicit restored coverage preferences. New 400/784 sq ft synthetic ratings are scoped locally to wizard/recovery/offline fixtures, and `tests/fixtures/m7-catalog.mjs` is unchanged after the shared-rating regression was reverted.

**Remaining scope and gates** - Task 13 fresh/interrupted/disconnected synthetic recovery and final evidence handoff are recorded; exact-candidate green hosted Windows remains blocked by missing baseline artifact retrieval on push and 11 PR Chromium failures. Fresh-maintainer next-task identification is separately pending. All 14 owner demonstrations in `evidence/manufacturer.md` remain Pending. Real IPA/HS/P2RLED configurations and pairings remain inspectable, Unknown and blocked. Independent software/security review happens once on the release candidate. No owner acceptance, engineering approval, merge, release, migration, installation or real-equipment enablement is claimed.

**Prior Task 10 record** - Task 10 shared client recovery, retained exact intent identity, synchronous locks, success-only project/Undo installation, committed-snapshot adoption and explicit identical-retry/new-draft rules are implemented above their recorded bases. Third-review corrections complete initial IndexedDB persistence before query/save and make account-scoped asynchronous cleanup/writer invalidation fail closed. Application/source specification/project schema remain 0.10.0/0.1.0/1; no migration. M6 PR #13 is merged and all prior version branches remain retained. Full Task 10 evidence and correction records are in `.superpowers/sdd/task-10-report.md` and `artifacts/diagnostics/m7-task10-*.log`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
