# M7 manufacturer catalog — verification and owner acceptance evidence

December 20, 2026 · application `0.10.0` · source specification `0.1.0` · project schema `1` · branch `dev/0.10.0-incomplete` · draft PR #14

## 1. Scope, candidate and approval boundary

The owner approved the written M7 specification and separate test-first implementation plan on December 18, 2026 with **“approved swarm it”**. Tasks 1–12 and their independent per-task specification/quality reviews are complete. Independent Task 12 follow-up review approved correction head `17b6fc7d78078a24af7debc84337f447dce19679`, tree `71fd29786faa56b5844b01b1dd5b4661a05bec80`, and authorized Task 13.

Task 13 started at local/fetched-remote commit `64132c673c2985ff7f7654e6ecd70a76774676ad`, tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`. GitHub directly reported draft PR #14 open and unmerged at that head. The exact implementation content is verified below; this evidence and the subsequent hosted/recovery records are documentation-only changes.

Software verification and independent task reviews are not owner acceptance, professional/engineering approval, production release or equipment enablement. No project schema migration occurred. Owner acceptance remains entirely **Pending** in §9. Any milestone merge requires its separate owner decision under ADR 006; the once-per-release independent software/security review remains a release-candidate gate.

## 2. Command convention and retained records

For the direct-Node commands below, `NODE` is exactly:

```text
C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe
```

The observed runtime is Node `v24.19.0`, npm `11.12.1`. Its directory was prepended to `PATH` for every npm invocation; the PATH Node shim was not used. Unless otherwise stated, each task also ran `"$NODE" node_modules/typescript/bin/tsc --noEmit` with no diagnostics, `"$NODE" --test tests/*.test.mjs`, `npm run status`, `npm run status -- --check`, and `git diff --check`; the table records actual results. Full Node totals are **total / pass / fail**, all with zero skips. Existing nonfatal Vite chunk-size, Lucide module-directive and static/dynamic `placementDecisions` import warnings remained.

Detailed commands, outcomes and log names are in ignored `.superpowers/sdd/task-1-report.md` through `task-12-report.md` and `artifacts/diagnostics/m7-task*-*.log`. This section consolidates every reported red/green command rather than treating a final green suite as the only evidence.

## 3. Tasks 1–12 red/green verification record

### 3.1 Initial implementation cycles

| Task | Expected RED command and actual result | GREEN/regression commands and actual results | Full Node result |
|---|---|---|---|
| 1 — versioned configurations and fixtures | `"$NODE" --test tests/catalog-configurations.test.mjs` → 1 test, 0 pass, 1 fail, expected missing `shared/acceptance.ts`. | Focused `"$NODE" --test tests/catalog-configurations.test.mjs tests/catalog-packages.test.mjs tests/catalog.test.mjs` → 41/41/0. Independent canonical SHA-256 script matched configuration digest `fdf975cc9a9374c4dcfe631605cb499bea38408a4b7a1ebfc047f98a22b35f73`. | 266 / 264 / 2. |
| 2 — exact resolver and browsing | `"$NODE" --test tests/equipment-resolution.test.mjs` → 19 tests, 1 pass, 18 fail; legacy characterization control passed. | Focused `"$NODE" --test tests/equipment-resolution.test.mjs tests/equipment.test.mjs tests/catalog-configurations.test.mjs` → 50/50/0. | 285 / 282 / 3. |
| 3 — selection/run currentness | `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs` → 29 tests, 21 pass, 8 fail. | Same command → 29/29/0. Expanded `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs tests/saved-calculations.test.mjs tests/archives.test.mjs` → 38/38/0. | 297 / 294 / 3. |
| 4 — independent arithmetic and full-route adapter | `"$NODE" --test tests/m7-arithmetic.test.mjs tests/wizard-electrical.test.mjs` → 5 tests, 4 pass, 1 fail; four existing radial characterizations passed and the missing adapter module failed. | `"$NODE" --test tests/m7-arithmetic.test.mjs tests/wizard-electrical.test.mjs tests/electrical.test.mjs tests/electrical-typed.test.mjs` → 42/42/0. | 324 / 321 / 3. |
| 5 — v1/v2 placement evidence | `"$NODE" --test tests/placement-decisions.test.mjs tests/placement-families.test.mjs` → 41 tests, 24 pass, 17 fail. A separate intermediate-mutation finalization regression → 1 test, 0 pass, 1 fail. | Same pair → 42/42/0; expanded `"$NODE" --test tests/placement-decisions.test.mjs tests/placement-families.test.mjs tests/placement.test.mjs tests/engineering.test.mjs` → 77/77/0. Separate finalization correction → 1/1/0. | 343 / 340 / 3. |
| 6 — existing-device wizard acceptance | `"$NODE" --test tests/equipment.test.mjs tests/equipment-server.test.mjs` → 53 tests, 27 pass, 26 fail. | Same command → 61/61/0; expanded `"$NODE" --test tests/equipment.test.mjs tests/equipment-server.test.mjs tests/engineering.test.mjs tests/placement-decisions.test.mjs` → 121/121/0. Production Vite build passed. | 431 / 428 / 3. |
| 7 — atomic combined acceptance | `"$NODE" --test tests/placement-equipment.test.mjs tests/placement-equipment-server.test.mjs` → 2 tests, 0 pass, 2 fail, expected missing module. | Same pair → 50/50/0; expanded `"$NODE" --test tests/placement-equipment.test.mjs tests/placement-equipment-server.test.mjs tests/equipment-server.test.mjs tests/placement-decisions.test.mjs` → 134/134/0. | 490 / 487 / 3. |
| 8 — durable ledger/recovery | `"$NODE" --test tests/acceptance-ledger.test.mjs` → 1 test, 0 pass, 1 fail, expected missing ledger. Sticky-integrity regression also failed before its correction. | `"$NODE" --test tests/acceptance-ledger.test.mjs tests/interrupt.test.mjs tests/accounts.test.mjs` → 15/15/0; ledger alone 11/11/0. | 501 / 498 / 3. |
| 9 — atomic server API and query | `"$NODE" --test tests/wizard-api.test.mjs` → 22 tests, 1 pass, 21 fail. | Same command → 22/22/0; focused `"$NODE" --test tests/wizard-api.test.mjs tests/acceptance-ledger.test.mjs tests/equipment-server.test.mjs tests/placement-equipment-server.test.mjs tests/interrupt.test.mjs` → 111/111/0. | 536 / 534 / 2. |
| 10 — client outcome-unknown recovery | `"$NODE" --test tests/acceptance-recovery.test.mjs` → initial missing module 1/0/1; after module creation the real API error case 18 tests, 17 pass, 1 fail; duplicate-completion guard 20 tests, 19 pass, 1 fail. | Focused same command → 20/20/0; related `"$NODE" --test tests/acceptance-recovery.test.mjs tests/wizard-api.test.mjs tests/acceptance-ledger.test.mjs tests/interrupt.test.mjs tests/projects.test.mjs` → 144/144/0. | 615 / 613 / 2. |
| 11 — shared guided wizard | `"$NODE" node_modules/playwright/cli.js test tests/equipment-wizard.spec.ts` on the pre-implementation build proved both production entries lacked `data-testid="equipment-wizard"`. Obsolete competing-entry failures were not used as justification to restore those entries. | Sequential direct Playwright CLI invocations for `tests/equipment-wizard.spec.ts`, `tests/equipment.spec.ts`, and `tests/placement.spec.ts` → 5/5, 11/11 and 12/12, zero skips. `npm run check` and `npm run build` passed. No full all-spec Chromium result was claimed. | 658 / 656 / 2. |
| 12 — generated Accept, recovery and offline replay | Initial full Chromium `"$NODE" node_modules/playwright/cli.js test` → 87/95 pass, exposing the coverage-toggle race and worker-restart OTP cascades. Full Node after an attempted shared-rating change → 652/659 pass. Focused wizard/recovery/offline after incomplete fixture scoping → 13/16 pass. | Final full Chromium same command → 95/95/0 skip; focused wizard/recovery/offline → 16/16; placement/history → 13/13. Node archive/recovery `"$NODE" --test tests/archives.test.mjs tests/catalog-recovery.test.mjs` → 10/10; direct regression set → 81/81. TypeScript/build passed. | 659 / 657 / 2. |

Tasks 1–10 had no new post-implementation Chromium result; their reports do not relabel the inherited 79/79 baseline as new evidence. Task 11's three browser suites were **sequential**, not a concurrent success claim.

### 3.2 Independent-review correction cycles

| Task | RED evidence | GREEN evidence and disposition |
|---|---|---|
| 2 review | `"$NODE" --test tests/equipment-resolution.test.mjs` → 23 tests, 19 pass, 4 fail: omitted candela/selector conditions and duplicate HS strobe/horn references. | Required-current name-pattern command → 2/2; duplicate/precision command → 3/3; focused three suites → 54/54; TypeScript clean; full Node 289 / 286 / 3. Required-current facts now cover selected conditions and HS derivation requires exactly one horn and strobe. |
| 3 review | `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs` → 29 tests, 27 pass, 2 fail: unrelated-package currentness plus an invalid package-import fixture. | Same → 29/29; saved/archive expansion → 38/38; TypeScript clean; full Node 297 / 294 / 3. Exact original package dependencies, real API save/restart persistence and shared condition flattening passed. |
| 5 first review | `"$NODE" --test tests/placement-decisions.test.mjs tests/placement-families.test.mjs` → 85 tests, 43 pass, 42 fail (36 leaves plus six parents). | Category gates 27/27, 18/18 and 7/7; same pair 85/85; plus placement/engineering 120/120; TypeScript clean; full Node 386 / 383 / 3. Embedded-proposal equality, geometry preconditions, exact evidence sets, valid synthetic catalog fixtures and wall coordinates were corrected. |
| 5 second review | `"$NODE" --test --test-name-pattern="finalization rejects same-ID" tests/placement-decisions.test.mjs` → 8 tests, 0 pass, 8 fail (seven behavioral leaves plus parent). | Same target 8/8; placement pair 93/93; plus placement/engineering 128/128; TypeScript clean; full Node 394 / 391 / 3. Same-ID fact/source content drift now fails finalization. |
| 6 review | `"$NODE" --test tests/equipment.test.mjs tests/equipment-server.test.mjs tests/wizard-electrical.test.mjs` → 93 tests, 85 pass, 8 fail. Two strict-preview/Unknown controls intentionally passed. | Focused 93/93; expanded Equipment/server/engineering/placement/resolution/wizard/catalog suites 301/301; TypeScript clean; full Node 440 / 437 / 3. V1 linked changes fail closed; split-package provenance, route-scoped findings, UUID/deterministic identity and revision agreement passed. |
| 8 review | `"$NODE" --test tests/acceptance-ledger.test.mjs tests/acceptance-crash.test.mjs` → 24 tests, 14 pass, 10 fail. | Focused ledger plus genuine crash suite 24/24; related persistence/startup suites 60/60; TypeScript clean; full Node 514 / 512 / 2. Rollback journals, exclusive service ownership, replay ordering, exact recovery evidence, fixed-message rejection and bounded worker cleanup passed. |
| 9 review | `"$NODE" --test tests/wizard-api.test.mjs` → 81 tests, 73 pass, 8 fail. | Wizard 81/81; focused adjacent suites 174/174; TypeScript clean. An intermediate full run exposed two Room-validation regressions; the affected projects/wizard run then passed 103/103. Final full Node 595 / 593 / 2. Arbitrary exceptions remain outcome-unknown; transaction authorization is independently rechecked. |
| 10 first review | Controller RED 28 tests / 20 pass / 8 fail; valid real-store RED 14 / 4 / 10; raw invalid JSON classification separately failed. | `"$NODE" --test tests/acceptance-recovery.test.mjs tests/acceptance-recovery-store.test.mjs` → 42/42; related API/ledger/interruption/projects → 166/166; TypeScript clean; full Node 637 / 635 / 2. Exact immutable retained bytes, revision guards, strict response parsing and serialization passed. |
| 10 second review | Controller 4 / 1 / 3; real-store 26 / 12 / 14; confirmed-sign-out helper 0/1. | Focused recovery/controller+store 59/59; related recovery/API/ledger/interruption/projects/accounts 186/186; TypeScript clean; full Node 654 / 652 / 2. Rehydration now requires reconciliation, durable account-scoped IndexedDB state is fail-closed and sign-out cleanup is ordered. |
| 10 third review | Initial-persistence controller 0/1; store race suite 0/6; delayed initial-write pair 0/2. | Focused 63/63; related suites 190/190; TypeScript clean; full Node 658 / 656 / 2. Persistence precedes query/save and delayed old writers cannot recreate cleared recovery. |
| 11 review | Browser RED logs covered disabled viewer inspection, duplicate current steps, absent explicit reconciliation and an extra post-commit GET. | Wizard 9/9, Equipment 11/11 and Placement 12/12 sequentially; TypeScript/build clean; full Node 658 / 656 / 2. Resolver-backed evidence, read-only inspection, same-draft reconciliation and direct Snapshot adoption passed. |
| 12 review | RED logs covered three wrong 784 sq ft overlays for selected 15 cd, disabled preview Review, missing placement-linked findings and generated lock behavior. | Full Chromium 110/110, zero skips; adjacent browser matrix 44/44; TypeScript/build clean; focused Node 26/26; full Node 663 / 660 / 3. Independent follow-up review then approved specification and quality, with fresh focused Node 119/119 and Chromium 44/44. |

### 3.3 Corrections, harnesses and deviations that remain material

- Test-only corrections fixed invalid expectations/setup rather than weakening assertions: Task 3 normalized the project through its schema before byte comparison; Task 4 corrected the continuous-capacity remaining literal from −40 to −50 mA; Task 5 corrected an empty-findings probe and true-square/encompassing-square boundary controls; Task 8 corrected the concurrency barrier and bounded workers; Task 9 used the restarted endpoint and preserved the original Admin identity; Task 10 corrected React/IndexedDB harness setup, immediate rejection handlers and storage fixtures; Task 12 corrected asynchronous reopen waits, actual v1 replay mode, coverage preferences and archive selection.
- Task 11 deliberately removed competing legacy production Equipment/Placement entry surfaces. An **isolated test-only real-component workflow harness** serves the old components under `STUDIO_TEST_FOLDER/workflow-harness` and same-origin `/__workflow-test`, using the real isolated API. Nothing from that harness enters production `dist`. Equipment/Placement browser results passed sequentially; one concurrent Placement attempt failed at harness lease acquisition and cascaded into missing OTP scratch files.
- Task 12's attempted shared synthetic coverage change from 100/150 to 400/784 sq ft caused five regressions and was **fully reverted**. New 400/784 sq ft values are locally scoped only in wizard/recovery/offline fixtures; `tests/fixtures/m7-catalog.mjs` is unchanged in Task 12.
- Task 12 generated preview uses nonpersisted staging. Final Accept calls the combined builder and client acceptance once. Full-route arithmetic includes unselected members; unresolved members block Accept. Wizard Accept never creates a calculation run.
- The Task 9 role/edit transaction cases use the real access endpoint and its session revocation; they prove denial/rollback but do not isolate the cached-role conditional. Visibility is separately exercised by live sharing-table mutation.
- Task 10's production-store Node harness uses an asynchronous in-memory IndexedDB fake; it is not real-browser persistence evidence. Task 12 supplies the real Chromium dropped-response/offline evidence.

## 4. Independent arithmetic

All four fixtures contain four identical far-end appliances, 100 ft plan length, zero extra length, 8 Ω/1000 ft conductor resistance, 24 V source and 16 V minimum:

```text
Rloop = 2 × 100 × 8 / 1000 = 1.6 Ω
drop = Rloop × full load in mA / 1000
end = 24 − drop
margin = end − 16
```

| Basis | Independent current/load | Drop | End voltage | Margin |
|---|---|---:|---:|---:|
| HS 15 cd derived comparison | `4 × (42 + 28) = 280 mA` | `0.448 V` | `23.552 V` | `7.552 V` |
| HS 30 cd derived comparison | `4 × (58 + 28) = 344 mA` | `0.5504 V` | `23.4496 V` | `7.4496 V` |
| P2RLED 15 cd published combined | `4 × 35 = 140 mA` | `0.224 V` | `23.776 V` | `7.776 V` |
| P2RLED 30 cd published combined | `4 × 38 = 152 mA` | `0.2432 V` | `23.7568 V` | `7.7568 V` |

HS 70/86 mA are **derived comparisons only**, never applied manufacturer facts or `run.sourceFacts`. The separate 70 mA Studio allowance applies only to HS 15 cd regulated 24 VDC, high-volume Temporal 3 mechanical/2400 Hz cases; no 30 cd allowance is inferred. P2RLED uses published combined 35/38 mA RMS over 16–33 V DC. Arithmetic agreement does not prove compatibility, installation suitability or engineering adequacy.

## 5. Real source identities and continuing blocks

Official retrieved originals remain only under ignored `artifacts/source-research/m7/`; no originals, proprietary source contents, real customer data or secrets are committed.

| Official document | Exact observed identity | Original-byte SHA-256 | Evidence boundary |
|---|---|---|---|
| Potter HS-24 series datasheet | `8830054 Rev D`, `5/24` | `50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7` | pp. 2–3: 15/30 cd UL-maximum strobes 42/58 mA and high 2400 Hz Temporal 3 horn 28 mA; derived sums are not published combined ratings. |
| Potter EH/HS/S/CHS/CS installation manual | `550-0593`, issue `02/01/13` | `50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357` | p. 1: one-light square maxima 20 × 20 ft at 15 cd and 28 × 28 ft at 30 cd; wall lens 80–96 in. Non-square, four-light NA and sleeping-area restrictions remain blocks. |
| Potter notification compatibility | `5403592 Rev Q`, `4/26` | `5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae` | pp. 3, 5, 8: IPA column D and rows for HS-24W/P2RL/P2WL do not identify exact HS-24WR/P2RLED. Counts 27/68 are not transferred. |
| Potter IPA-4000 datasheet | `8830102-K`, `08/26` | `d4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2` | p. 1: six NACs at 3 A each, separate 10 A supply shared by NACs/I/O/P-Link and System Sensor strobe-only synchronization. No exact pairing proof. |
| System Sensor P2RLED installation instructions | `I56-0022-000`, `8/25/2023` | `d6869b5a559e403e7c852853a7d68f817581dc7d9a328e5ec413f0580d3b7590` | pp. 1, 4, 6: exact P2RLED identity and position-1 Temporal 3 High combined maxima 35/38 mA RMS over 16–33 V DC. Model-specific 15/30 cd room-size coverage remains unresolved. |

Public `5403641_ipa-4000.pdf` returned **HTTP 401** during M7. Owner-supplied Rev T metadata in the M3 register was not represented as a fresh M7 inspection.

**Real IPA-4000 pairings with HS-24WR/P2RLED remain `Unknown — exact model evidence missing` and blocked.** Real configurations remain evidence previews; no real Accept or saved numeric Pass is established. Synthetic packages alone demonstrate successful persistence, acceptance, replay and recovery.

## 6. Atomicity, server recovery, dropped responses and legacy continuity

- Both wizard kinds independently reconstruct exact stored-base results using installed package evidence, strict identities, explicit NAC membership, complete project equality and immutable history. Pre-commit failures create no partial device, decision, selection or success audit.
- Durable acceptance IDs/kinds/complete intent digests serialize first requests. Pending/committed requests do not reapply; changed same-ID content conflicts. Rejected/retryable/absent recovery requires a separate explicit identical same-ID retry; a changed draft requires explicit discard and a new ID.
- Real subprocess crash tests exercise: project/audit commit without ledger commit → one recovered committed revision; ledger identity without project commit → sticky integrity-blocked, never nonexistent replay; actual termination before commit → retryable and one explicit identical retry; actual termination after commit → original committed revision without duplication. Main/identity/coordination stores use rollback journals and FULL synchronization; exclusive per-project service ownership prevents competing recovery.
- Chromium uses `route.fetch()` followed by `route.abort()` for genuine commit-then-lost-response cases. Existing and generated flows reconcile by acceptance ID to exactly one committed revision without automatic retry. Pending locks edits/Undo/competing actions/dismissal; restart resolves durable pending state before new writes; malformed/conflicting evidence fails closed.
- Schema-1 v1 decisions/digests remain byte-stable and no migration occurred. Fixed v1 smoke input digest: `f3abaefb2391104d92625275587e51f7355d3c143084552e0f0cf2fd4e8b5d30`. M6 strobe input/decision digests: `270eef99f1d5744aed765f9e75cc799a139d27f6039af32478d89c21ba812680` and `4dc47c478eeaad2fca8f368b7ab78625abf31f0adcc03d81fe13bbd0b870981a`.
- Generated v2 decisions replay offline from sealed resolved-configuration evidence without installed catalogs. Corrupt/mismatched evidence produces no numeric Pass. Save/close/reopen/reload, Undo/Redo, archive/restore/re-import and synthetic badges retain exact identities and evidence.

## 7. Task 13 exact local candidate verification

Candidate before this documentation edit: `64132c673c2985ff7f7654e6ecd70a76774676ad`, tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`. Clean `npm ci --ignore-scripts` added 83 packages and reported zero vulnerabilities. The required startup `npm run verify` passed TypeScript/build and then stalled during its Node stage; it was stopped and is **incomplete, not green**. Its partial log is `artifacts/diagnostics/manufacturer-startup-incomplete.log`.

The bounded exact-command rerun uses `artifacts/diagnostics/run-task13-candidate.sh`; retained logs are `artifacts/diagnostics/manufacturer-local.log` and `artifacts/diagnostics/manufacturer-e2e.log`.

| Command | Actual outcome |
|---|---|
| `"$NODE" node_modules/typescript/bin/tsc --noEmit` | Passed, no diagnostics. |
| `"$NODE" node_modules/vite/bin/vite.js build` | Passed; existing nonfatal bundle/module/import warnings retained. |
| `"$NODE" scripts/icons.mjs` | Passed. |
| `"$NODE" scripts/ocr-assets.mjs` | Passed. |
| `"$NODE" scripts/cache.mjs` | Passed. |
| `"$NODE" --test tests/*.test.mjs` | Exit 1: **663 total, 660 pass, 3 fail, 0 skipped**. Only the two inherited `tests/office.test.mjs` `spawnSync pwsh ENOENT` cases and unchanged `tests/launcher.test.mjs` Windows `System.Windows.Forms.Clipboard.GetText()` failure. This is not a complete local Node pass. |
| `"$NODE" node_modules/playwright/cli.js test` | Exit 0: **110 passed, 0 failed, 0 skipped** in installed Chromium (4.2 minutes). |
| `npm run status` / `npm run status -- --check` | Both exit 0 in the bounded rerun with this new evidence file present but untracked; final regeneration/check is required after all record edits. |
| `git diff --check` | Exit 0 in the bounded rerun. |
| `git status --short --untracked-files=all` | Exit 0; listed only `?? evidence/manufacturer.md`, the new evidence file. |

The unchanged launcher failure was thrown by its temporary `LauncherTest.exe`; no unrelated launcher source was changed. PowerShell 7 remains unavailable to the two office certificate cases. Hosted Windows must establish those results on the pushed documentation candidate rather than inheriting local totals.

## 8. Hosted Windows and recovery record

### 8.1 Exact pushed candidate and hosted results

The verified pushed documentation candidate is `e521ca2b27b7280ec5e60a42cd4def554f6a928d`, tree `e818c54e3cb15814c919898f66c104ae99ddaccc`, parent `64132c673c2985ff7f7654e6ecd70a76774676ad`. Its implementation content is unchanged from the starting tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`; the commit adds the Task 13 evidence/continuity records only. Normal push/fetch/full-SHA comparison matched before the hosted and recovery observations below.

| Trigger | Run / job | Completed (UTC) | Actual result |
|---|---|---|---|
| Push | `50594537804` / `156115522391` | `2026-12-20T07:12:49Z` | **Failure overall.** `npm run verify` itself passed: Node **663/663, 0 failed, 0 skipped**; Chromium **110/110, 0 failed, 0 skipped** in 4.8 minutes. Packaged service/storage checks and all **16 retention combinations** passed. The job then failed at `Retrieve exact internal 0.1.0 baseline`: `gh run download 49031028276 -n unsigned-internal-windows-x64 -D artifacts/baseline` returned `no valid artifacts found to download`. Install/reopen/reinstall/uninstall was skipped. |
| Pull request #14 | `50594540678` / `156115530147` | `2026-12-20T07:16:33Z` | **Failure overall and in `npm run verify`.** Node **663/663, 0 failed, 0 skipped**. Chromium **99 passed / 11 failed / 0 skipped** in 7.5 minutes: one same-model Accept observed a stale-revision alert, nine later equipment-wizard cases reported missing fixture scratch files, and the Juniper Office workspace case timed out on a disabled battery input. Packaging, all 16 retention combinations, baseline retrieval and install/reopen/reinstall/uninstall did not run. |

Full retained logs are `artifacts/diagnostics/manufacturer-hosted-push-job.log` and `manufacturer-hosted-pr-job.log`; run/job metadata is retained in `artifacts/diagnostics/manufacturer-hosted-*.json`. Neither failed workflow is represented as a green result in the dashboard run table. **Exact-candidate hosted Windows verification remains unresolved and Task 13 is not complete.**

### 8.2 Fresh clone, interrupted checkpoint and disconnected recovery

Fresh single-branch clone `artifacts/recovery/manufacturer-e521ca2` recovered exactly `e521ca2b27b7280ec5e60a42cd4def554f6a928d`. Independently obtained GitHub REST commit/tree IDs matched `e521ca2b27b7280ec5e60a42cd4def554f6a928d` / `e818c54e3cb15814c919898f66c104ae99ddaccc`; `scripts/check-recovery.mjs` passed with **281 tracked files**. Initial/final `git status --short --untracked-files=all` and `git fsck --full` were clean. Clean `npm ci --ignore-scripts` installed 83 packages with zero vulnerabilities. TypeScript, production build, icons/OCR/cache assets, status generation/check and diff check passed. Chromium again passed **110/110, 0 failed, 0 skipped** in 4.0 minutes. Direct Node was **663 total / 660 pass / 3 fail / 0 skipped**, with the same launcher clipboard case at `tests/launcher.test.mjs:8` and two `spawnSync pwsh ENOENT` office cases at `tests/office.test.mjs:100` and `:158`.

Separate named disposable-repository tests each passed **1/1, 0 failed, 0 skipped**, using distinct temporary directories:

- `recovery rejects an interrupted checkpoint, preserving untracked and staged work`;
- `disconnected fetch retains the local commit and rejects stale remote evidence`.

The additional manual **synthetic** disconnected/reconnected exercise passed. It proved failed fetch, retained local commit, stale tracking evidence, reconnection, divergent ancestry, merge reconciliation preserving both sides and a successful normal non-force `push --dry-run` without changing the synthetic remote. IDs were base `eab90b5f3cfdd0754cd19f1ec048562a145b8db4`, retained local `b6da37c90add9c867a5918f3990f892776fd5c21`, divergent remote `6689ab97bb2f8cafb3f970269f05b906cc08b48c`, merged `0b95c4b8a38e38fb51633d38a1069fda24b609e3`, merged tree `b4e859ab3ac15b8cc102c0733d8edef3bb1fbec4`; remote remained `6689ab97bb2f8cafb3f970269f05b906cc08b48c` after dry-run.

Logs: `artifacts/diagnostics/manufacturer-recovery.log`, `manufacturer-recovery-e2e.log`, `manufacturer-disconnected-manual-attempt2.log`; independent GitHub IDs: `manufacturer-github-commit.json`. Disposable manual repositories: `artifacts/recovery/manual-e521ca2-r2`. These are **synthetic recovery exercises only**, not fresh-maintainer next-task identification, independent software/security review, separate-office testing or engineering approval. The main agent separately obtains fresh-maintainer identification; separate-office review remains pending.

### 8.3 Four hosted-failure corrections — local GREEN, hosted pending

The correction base is local/remote-matched `835369198235f81e4a1c13b50c90d04f3770c892`, tree `53012ce953c78f96834548987691482f7bfe15bc`. The §8.1 failed runs remain historical RED. Only their four traced causes are addressed:

1. **Expired baseline artifact:** the independently verified original `Studio-0.1.0-unsigned-dev-x64.exe` is tracked at `windows/baseline/Studio-0.1.0-unsigned-dev-x64.exe` (32,121,534 bytes; SHA-256 `2ccc6c3126e78d49fe417a9f438ba62e4fdaff42ad9da2bb0111469f71379209`). CI copies it to `artifacts/baseline`; `windows/verify-installer.ps1` and its exact hash assertion are unchanged. The workflow no longer references run `49031028276` or `gh run download`.
2. **Transient post-Accept alert:** only `waitForTimeout(250)` and the immediately following empty-alert assertion were removed. The existing PUT 200, wizard closure, accepted configuration/device identities, coverage, reopen and offline assertions remain in their original order.
3. **Worker-restart OTP mismatch:** only the wizard database filename changed to `equipment-wizard-${process.pid}.sqlite`; OTP scratch remains service-port keyed. No intentional permanent browser failure was added because the hosted PR log is the RED evidence.
4. **Disabled reloaded battery input:** an explicit `toBeEnabled()` assertion now precedes the existing fill. No timeout increased and no product alert/behavior was suppressed or changed.

| Verification | Actual outcome |
|---|---|
| `"$NODE" --test tests/repository.test.mjs` before fixture/CI correction | RED: **6 total / 5 pass / 1 fail / 0 skip**; `git ls-files --error-unmatch` found no tracked baseline. Log `m7-task13-baseline-red.log`. |
| Same repository test after correction, with fixture staged | GREEN: **6/6, 0 failed, 0 skipped**. Log `m7-task13-baseline-green.log`. |
| Direct Playwright focused same-model + Juniper scenarios, `--repeat-each=3` | GREEN: **6/6, 0 skipped**. Log `m7-task13-focused-browser-green.log`. |
| Direct Playwright complete `tests/equipment-wizard.spec.ts` | GREEN: **19/19, 0 skipped**, exercising worker lifecycle. Log `m7-task13-equipment-wizard-green.log`. |
| `npm run check && npm run build` | TypeScript, Vite, icons, OCR and cache assets passed; existing nonfatal warnings retained. Log `m7-task13-check-build.log`. |
| `"$NODE" node_modules/playwright/cli.js test` | GREEN: **110/110, 0 failed, 0 skipped** in 4.3 minutes. Log `m7-task13-full-browser.log`. |
| `"$NODE" --test tests/*.test.mjs` | **664 total / 661 pass / 3 fail / 0 skip**. Only the known launcher clipboard case and two office `spawnSync pwsh ENOENT` cases remain. Log `m7-task13-full-node.log`. |
| Status generation/check, `git diff --check`, complete untracked status | Passed; changed paths are CI/tests/records plus the baseline fixture, with no product source. Log `m7-task13-local-status.log`. |

A first local focused attempt using `npm exec` with installed Chrome failed all six enrollment attempts on synthetic setup-code mismatch before reaching either target scenario; it is retained as `m7-task13-focused-browser-attempt1-red.log` and is not correction evidence. The repository's previously successful direct Playwright/Edge invocation produced the GREEN results above without any code change between attempts.

### 8.4 Corrected candidate — both hosted workflows GREEN

The corrected candidate is `fd27405168461f31627aefaf868a24b0fad3baba`, tree `99012322b25cf0d4abea59560ddf342049a34ae1`, parent `835369198235f81e4a1c13b50c90d04f3770c892`. Normal push/fetch/full-SHA comparison matched. Its hosted results were observed directly from run/job metadata and complete logs:

| Trigger | Run / job | Completed (UTC) | Actual result |
|---|---|---|---|
| Push | `50601410000` / `156136972822` | `2026-12-20T08:32:03Z` | **Success.** Node **664/664**, Chromium **110/110**, zero failures/skips (5.7 minutes). Packaged service/storage and all **16 retention combinations** passed. Tracked baseline staging and installer hash assertion passed; both install scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall completed. |
| Pull request #14 | `50601413853` / `156136984367` | `2026-12-20T08:34:10Z` | **Success.** Node **664/664**, Chromium **110/110**, zero failures/skips (7.4 minutes). Packaged service/storage, all **16 retention combinations**, tracked baseline/hash and complete hosted installer lifecycle passed. |

The push recovery clone independently matched commit/tree and **282 tracked files**. Both jobs' baseline retrieval and installer steps have `success` conclusions; the logs contain no `Wrong upgrade baseline` or workflow error. Full logs are `m7-task13-hosted-push-50601410000-job-156136972822.log` and `m7-task13-hosted-pull_request-50601413853-job-156136984367.log` under `artifacts/diagnostics/`; corresponding run/job JSON is retained alongside them. Each run is recorded in `evidence/current.json` as **790 total / 790 passed / 0 failed / 0 skipped / 0 not run**, comprising 664 Node + 110 Chromium + 16 retention cases, with package/baseline/installer steps identified separately rather than inflating the test count.

The final documentation-only head is the commit containing this record. Its exact identity, remote comparison and own push/PR outcomes are recorded after observation in ignored `.superpowers/sdd/task-13-report.md`; no result is inherited merely from this parent candidate. Owner acceptance and the other §10 gates remain separate.

### 8.5 Documentation head and fresh-maintainer review — Task 13 still incomplete

Documentation head `820e65ac63ed0ebc1ed08ca3c0a4b97451a9f581`, tree `3bcdcaeec782415ba18833da906c7044c71254f5`, parent `fd27405168461f31627aefaf868a24b0fad3baba`, matched its fetched remote. Its PR run `50603221088` / job `156142654575` succeeded with **664/664 Node, 110/110 Chromium**, zero skips, package/storage, all 16 retention combinations, tracked baseline/hash and complete installer lifecycle. Its push run `50603216880` / job `156142640281` failed: Node 664/664; Chromium **109 passed / 1 failed / 0 skipped** at `tests/import.spec.ts:3:1`, waiting for exact `Saved`; packaging, retention, baseline and installer steps were skipped. The identical scenario passed on that head's PR run and both corrected-candidate workflows. A no-change rerun request returned 404 and was not repeatedly retried. The failed run is not included as a green result.

Fresh-maintainer agent-28 independently inspected the clean local/remote candidate, confirmed Task 13 incomplete, and identified an unchanged rerun of the failed final push followed by outcome recording and review as the next action. This satisfies fresh-maintainer next-task identification; it is not engineering approval or separate-office testing. Repository privacy was re-confirmed private before continuing. The next documentation-only handoff commit supplies a fresh exact-head push/PR verification; if the import timeout repeats, its cause must be investigated without simply increasing a timeout. Actual new-head results belong in ignored `.superpowers/sdd/task-13-report.md` so the failed historical result remains unchanged.

### 8.6 Repeated hosted `Saved` failure — diagnosis active

The documentation handoff `736a487f1a2dfba13042bb0ab161253b4132ad19` (tree `0e1ab4bed4dad483358b2779d42701e58ca7f5dc`, parent `820e65ac63ed0ebc1ed08ca3c0a4b97451a9f581`) matched its remote. Push run `50650624685` / job `156291124682`, completed `2026-12-20T16:45:57Z`, passed **664/664 Node, 110/110 Chromium**, zero skips, hosted recovery, package/storage, all **16 retention combinations**, baseline/hash and complete installer lifecycle. PR run `50650630408` / job `156291141694`, completed `2026-12-20T16:42:05Z`, passed Node 664/664 but Chromium was **109 passed / 1 failed / 0 skipped**: `tests/import.spec.ts:174:1` waited five seconds for exact `Saved` and found no element; downstream steps were skipped. The preceding head's failed scenario was `tests/import.spec.ts:3:1` at the same indicator, so this is not treated as one test-specific assertion defect.

Local focused import diagnostics passed 20/20 (`m7-task13-import-diagnostics-attempt1.log`), and the complete failure-instrumented browser suite passed **110/110, zero skips** in 5.4 minutes (`m7-task13-full-browser-diagnostics.log`). The instrumented import file separately passed 5/5 after request-failure capture was added. These are non-reproductions, not a fix. An earlier all-import repetition was 21 passed / 4 failed at the independent door-distance value assertion (`m7-task13-import-reproduction-attempt1.log`); that symptom remains separate and must not be bundled into a `Saved` correction without its own root cause.

The hosted error's missing element narrows inspection to `readOnly`/lease/recovery/save sequencing, but does not establish which component failed. Temporary failure-only diagnostics capture project API responses, request failures, page errors and resulting body text. No timeout or application behavior changed. A hosted diagnostic checkpoint is needed to capture the actual failing state; no production fix or Task 13 completion is claimed.

### 8.7 Diagnostic head GREEN and whole-branch review corrections

Exact diagnostic head `8041ca5887178720a4a5e51837b38372e4656b72`, tree `74778ffd81c46d2a33c90718782a0da9566bbe91`, matched its remote and passed both hosted workflows. Push run `50654190293` / job `156302257132`, completed `2026-12-20T17:16:47Z`, and PR run `50654195917` / job `156302273867`, completed `2026-12-20T17:17:07Z`, each passed **664/664 Node, 110/110 Chromium**, zero skips, all **16 retention combinations**, package/storage, tracked baseline/hash and the complete installer lifecycle. Push recovery matched the exact commit/tree. Neither run reproduced `Saved`; no failure-state payload was produced, no root cause or fix is claimed, and failure-only diagnostics remain. The separate door-distance repetition remains undiagnosed.

Independent whole-branch reviewers agent-30 (specification) and agent-31 (quality) inspected base `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0` through `8041ca5887178720a4a5e51837b38372e4656b72`. Both found no Critical or Important production issue. Quality approved; specification was **With fixes** for two Minor test-effectiveness issues and tracked-record closeout.

- `tests/catalog-configurations.test.mjs` now keeps bad digest, one-sided resealed source/locator/verification drift and mismatched-fact identity as separate exact controls. The first strengthened run was **23 total / 20 pass / 3 fail / 0 skip** because shared fact/evidence object references meant source and locator mutations changed both sides. Replacing only the evidence objects fixed the test setup; production code did not change. Final focused result: **23/23, zero skips** (`m7-review-catalog-drift-green-attempt2.log`).
- `tests/wizard-electrical.test.mjs` now accurately names the compatibility-with-passing-capacities control and independently proves missing per-NAC rating, per-NAC overload and shared-supply overload. Each blocks Accept without changing the other capacity's Pass result. Final focused result: **28/28, zero skips** (`m7-review-capacity-green.log`). These are characterization/regression controls for existing behavior, not a product correction.

Fresh TypeScript, production build and icons/OCR/cache scripts passed with the existing nonfatal build warnings. Complete Chromium passed **110/110, zero skips** in 3.4 minutes (`m7-review-full-browser.log`). Full direct Node is **673 total / 670 pass / 3 fail / 0 skip** (`m7-review-full-node.log`), only the unchanged launcher clipboard `ExternalException` and two office `spawnSync pwsh ENOENT` cases. Independent follow-up reviewers agent-30 and agent-31 both approved specification and quality with no remaining Critical, Important or Minor findings. The new final head's own hosted push/PR results are recorded in `.superpowers/sdd/task-13-report.md`; none is inherited from the diagnostic base.

## 9. Owner interactive acceptance checklist — all Pending

These are unchecked owner demonstrations, not prefilled acceptance. “Synthetic success” means only the conspicuously synthetic installed package can save successfully. “Real blocked” is an expected evidence-preservation result. “Legacy/offline evidence” concerns historical/sealed replay, not real-equipment enablement.

- [ ] **Pending — 1. Both entries (synthetic success):** Open the same wizard from **Place devices** and **Equipment**.
- [ ] **Pending — 2. Existing devices (synthetic success):** Select manually placed horn/strobes on one NAC, choose exact panel/model, switch 15 ↔ 30 cd, inspect rebuilt sources/arithmetic, Accept once, and confirm all existing design properties/routes remain unchanged with no placement decision.
- [ ] **Pending — 3. Generated devices (synthetic success):** Select a confirmed Room, existing NAC, equipment/configuration, review ghosts/evidence, Accept once, and confirm devices, routes, v2 decision, selections and inputs persist together with no new run.
- [ ] **Pending — 4. Simple-mode evidence (synthetic success with real evidence display):** Without Advanced, inspect document revision/date and page/table/position, distinct HS-derived/P2RLED-published bases, the separately labelled 70 mA Studio allowance and synthetic status.
- [ ] **Pending — 5. Independent checks (synthetic success with real-evidence arithmetic previews):** Compare all four fixture current/load/drop/end/margin results with §4; switch settings and confirm results/overlays rebuild without stale first/latest-fact values.
- [ ] **Pending — 6. Full route (synthetic success):** Confirm selected and unselected appliances all contribute, the selected subtotal remains separate, and an unresolved member blocks Accept.
- [ ] **Pending — 7. Route/eligibility blocks (synthetic success):** Exercise missing/mixed/wrong-floor/wrong-kind routes and wrong-family targets; confirm actionable findings and server rejection of a forged wrong-family intent.
- [ ] **Pending — 8. Real-evidence blocks (real blocked):** Confirm exact HS-24WR/P2RLED IPA pairings remain Unknown/missing exact evidence with no Accept or saved Pass; inspect HS unsupported-placement and unresolved P2RLED coverage explanations.
- [ ] **Pending — 9. Placement-linked protection (synthetic success with legacy evidence where applicable):** Confirm model/candela/mounting changes cannot silently reconfigure a linked device and decision/selection mismatches become stale/blocking.
- [ ] **Pending — 10. Failure behavior (synthetic success):** Confirm Cancel/Reject/Escape/read-only write nothing; pending Accept blocks edits/Undo/competing actions/prohibited dismissal; known failure retains the draft without automatic retry.
- [ ] **Pending — 11. Uncertain/interrupted response (synthetic success):** For both kinds, drop the response after commit and reconcile by acceptance ID after reload to exactly one revision; exercise pending/restart/retryable/absent and changed-candidate identity rules.
- [ ] **Pending — 12. Persistence (synthetic success):** Save, close/reopen and reload exact models, complete settings, sources and current results; verify Undo/Redo and visible synthetic badges.
- [ ] **Pending — 13. Legacy history (legacy/offline evidence):** Open schema-1 M6 history and preserve/replay v1 smoke/strobe decisions and fixed digests without migration or rewrite.
- [ ] **Pending — 14. Offline history (legacy/offline evidence; synthetic v2):** Export/restore/re-import and replay a v2 M7 decision without installed catalogs from sealed evidence; confirm corruption gives no numeric Pass and the result is labelled sealed-evidence replay.

## 10. Remaining gates

Owner completion of §9 is required before any owner-acceptance claim. Any milestone merge remains a separate owner decision after exact-candidate green Windows verification and manual review. Qualified professional review, office/field acceptance, release, installation, migration, real-equipment enablement and deferred server/API roadmap work remain separate. No passing software test is engineering approval.
