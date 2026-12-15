# 0.4.1 device-by-device NAC voltage-drop evidence

## Scope and identity

- **Application / specification / project schema:** 0.4.1 / 0.1.0 / 1
- **Worktree:** `artifacts/worktrees/m3-0.4.1`
- **Branch:** `dev/0.4.1-incomplete`
- **Verified base:** `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`
- **Written specification:** `docs/superpowers/specs/2026-12-15-m3-device-voltage-breakdown-design.md`
- **Status:** Owner-approved design/specification/plan; implementation, final local/hosted Windows verification and fresh-clone recovery passed on `acca537baa2c8ba7e4cb20a47b6532baf9549c27`; owner interactive and independent acceptance pending

This is a separate M3 patch before M4 implementation. It covers explicit ordered radial NAC paths, stable device/segment records, minimum-voltage provenance, a separate Decimal operation and an inspectable shared result. It does not establish a code requirement, manufacturer rating, professional conclusion or production readiness.

The M4 specification and `dev/0.5.0-incomplete` remain unchanged at `84a4b26d9a6b77b58cbfd4951da9d90d4ac8982b`; draft PR #7 remains separate. No M4 implementation is authorized or claimed.

## Pre-edit baseline

The baseline used the established local Node 24.19.0 and PowerShell 7.5.4. The environment's default Node 24.21.0 was not used because it lacks the Argon2 support required by the account tests.

| Check | Observed result |
|---|---|
| Clean `npm ci --ignore-scripts` | Added 83 packages; zero reported vulnerabilities |
| TypeScript | Passed |
| Production build | Passed; nonfatal chunk-size and Lucide `use client` warnings remained |
| Node suite | 149/149 passed; zero failures or skips |
| Chromium suite | 34/34 passed; zero failures or skips |
| Complete `npm run verify` | Exit 0 after creating the ignored diagnostics directory and rerunning with logging |

The first combined invocation's tests passed but its `tee` logging command failed because `artifacts/diagnostics` did not exist. That invocation was not treated as the final logged baseline. The rerun exited 0. Retained log: `artifacts/diagnostics/m3-0.4.1-baseline.log`.

These results predate all 0.4.1 edits and do not show that the proposed breakdown exists.

## Design-checkpoint verification

The first post-edit `npm run verify` passed TypeScript and production build, then passed 148 of 149 Node tests. The unchanged `tests/launcher.test.mjs` setup-code case failed at `System.Windows.Forms.Clipboard.GetText()` with `System.Runtime.InteropServices.ExternalException`; the browser stage did not run. The only launcher production diff was the required assembly version `0.4.0.0` → `0.4.1.0`; the clipboard harness and test were unchanged.

The focused `node --test tests/launcher.test.mjs` rerun passed both launcher tests with zero failures/skips. A subsequent complete `npm run verify` passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips. The nonfatal build warnings remained. Logs:

- `artifacts/diagnostics/m3-0.4.1-design.log` — initial post-edit failure;
- `artifacts/diagnostics/m3-0.4.1-launcher-retry.log` — focused 2/2 pass;
- `artifacts/diagnostics/m3-0.4.1-design-rerun.log` — complete pass.

No code fix was made for the external clipboard failure, and no new breakdown behavior was tested. The passing suite contains only the pre-existing 149 Node and 34 Chromium cases.

## Implementation-plan checkpoint verification

The first planning run and its first complete rerun each passed TypeScript and production build, then passed 148 of 149 Node tests before the unchanged `tests/launcher.test.mjs` native clipboard case raised `System.Runtime.InteropServices.ExternalException` at `Clipboard.GetText()`; neither browser stage ran. The first focused launcher retry also failed at that call. Logs: `artifacts/diagnostics/m3-0.4.1-plan.log`, `m3-0.4.1-plan-rerun.log`, and `m3-0.4.1-plan-launcher-retry.log`.

The diff contained no launcher, production or test-code changes. A read-only Windows diagnostic observed `remoting_desktop.exe` as clipboard owner; it did not read clipboard contents or alter the process. A subsequent focused run passed 2/2 (`m3-0.4.1-plan-launcher-after-diagnosis.log`). The complete final run then passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips; `npm run status -- --check` and `git diff --check` also passed. Final log: `artifacts/diagnostics/m3-0.4.1-plan-final.log`. Existing nonfatal chunk-size and Lucide warnings remained. These are planning-documentation results only; no device-breakdown behavior or new test exists yet.

## Task 1: additive path inputs and persistence

- **Red:** `node --test tests/projects.test.mjs tests/archives.test.mjs` passed 15 of 17 tests and failed the two new configured-project cases because the unchanged strict schema rejected the additive inputs. Log: `artifacts/diagnostics/m3-0.4.1-task1-red.log`.
- **Green:** after adding only optional `devicePath`/`minimumSource` schema fields, the same focused suites passed 17/17 with zero failures/skips and `npm run check` passed. Log: `artifacts/diagnostics/m3-0.4.1-task1-green.log`.
- **Changed implementation/tests:** `shared/design.ts`, `tests/fixtures/device-voltage.mjs`, `tests/projects.test.mjs`, and `tests/archives.test.mjs`.
- **Observed contract:** schema remains 1; older projects still parse; entry order, device/segment UUIDs, lengths and minimum provenance survive save/reload and encrypted archive/restore; zero segment length is rejected; no derived `deviceVoltage` field is persisted.
- **Full checkpoint:** `npm run verify` passed TypeScript, production build, 150/150 Node tests and 34/34 Chromium scenarios with zero failures/skips; generated-status and diff checks passed. Log: `artifacts/diagnostics/m3-0.4.1-task1-full.log`.
- **Commit / remote:** `330b7fcdacd1c891f121f7f330508c3342da1ecf`, privately pushed and matched to `origin/dev/0.4.1-incomplete` before Task 2 started.
- **Next:** start Task 2 with the independent operation fixture and failing tests.

## Task 2: independent Decimal point-to-point operation

- **Red:** `node --test tests/electrical-typed.test.mjs` failed during import because `radialNacDeviceDrop` was not exported. Log: `artifacts/diagnostics/m3-0.4.1-task2-red.log`.
- **Green:** `node --test tests/electrical-typed.test.mjs tests/electrical.test.mjs` passed 22/22 with zero failures/skips, followed by a passing TypeScript check. Log: `artifacts/diagnostics/m3-0.4.1-task2-green.log`.
- **Changed implementation/tests:** `shared/electricalOperations.ts`, `tests/fixtures/electrical.json`, and `tests/electrical-typed.test.mjs`. No existing operation or fixture expectation changed.
- **Independent reference:** exact D1 `23.4 V / 3.4 V`, D2 `23.15 V / 3.15 V`, and final D3 `22.55 V / 2.55 V`; D3 is the sole lowest-margin device. At 23 V, D3 is `-0.45 V` and failing. Exact 22.55 V is zero/not failing; 22.5500000000000001 V produces `-0.0000000000000001 V` and fails.
- **Boundaries:** explicit zero loads, multiple failures, lowest-margin ties, independent segment-load/drop dependencies, cumulative-voltage suppression, missing minimum/provenance, non-permutations, invalid UUIDs, unsupported topology and invalid decimals remain visible without NaN/Infinity or implicit zero.
- **Full checkpoint:** `npm run verify` passed TypeScript, production build, 157/157 Node tests and 34/34 Chromium scenarios with zero failures/skips; generated-status and diff checks passed. Log: `artifacts/diagnostics/m3-0.4.1-task2-full.log`.
- **Commit / remote:** `170f845d6f4f19155b88c83945ff9cea0d0bbbc1`, privately pushed and matched before Task 3 started.
- **Next:** expose the shared project result in Task 3.

## Task 3: shared project result and compatibility

- **Red:** `node --test tests/electrical.test.mjs tests/engineering-actions.test.mjs tests/saved-calculations.test.mjs` passed 19/22 and failed the three new shared-result tests because `circuit.deviceVoltage` was undefined. Existing route/device digest and sealed scalar replay tests passed. Log: `artifacts/diagnostics/m3-0.4.1-task3-red.log`.
- **First green diagnosis:** the combined focused run passed 37/38. The failed assertion was the plan's 10 Ω/1000 ft expectation, not production arithmetic: independent drops are 1.2 V, 0.5 V and 1.2 V, yielding 22.8 V, 22.3 V and 21.1 V. Only the test expectation was corrected. Log: `artifacts/diagnostics/m3-0.4.1-task3-first-green.log`.
- **Green:** `node --test tests/electrical.test.mjs tests/electrical-typed.test.mjs tests/engineering-actions.test.mjs tests/saved-calculations.test.mjs && npm run check` passed 38/38 with zero failures/skips plus TypeScript. Log: `artifacts/diagnostics/m3-0.4.1-task3-green.log`.
- **Changed implementation/tests:** created `shared/deviceVoltage.ts`; modified `shared/electrical.ts`, `tests/electrical.test.mjs`, `tests/engineering-actions.test.mjs`, and `tests/saved-calculations.test.mjs`.
- **Observed contract:** the configured NAC retains aggregate `2.1 V` drop, `21.9 V` end and `1.9 V` margin while exposing exact D1/D2/D3 rows and D3 as sole lowest-margin at `22.55 V / 2.55 V`. Results are deterministic and contain stable device/floor/segment identities. Older aggregate-only NACs return `not-configured` with no rows/findings and unchanged totals/issues; SLCs return null. Load, assignment, order, length, conductor, source and minimum edits recalculate shared rows; unresolved and unsupported states retain explicit identities without computed values.
- **Sealed-run boundary:** route/device digests cover path length/order and load edits and produce stale status. `operationVersions` remains `['continuous-capacity@1']`; the new formula is absent, replay is unchanged and no structured rows enter scalar outputs. Derived `deviceVoltage` is not persisted.
- **Full checkpoint:** `npm run verify` passed TypeScript, production build, 162/162 Node tests and 34/34 Chromium scenarios with zero failures/skips. Existing nonfatal chunk-size/Lucide warnings remained. Log: `artifacts/diagnostics/m3-0.4.1-task3-full.log`.
- **Commit / remote:** `517bf5a59c669a30731911ceb6495b93bf185f36`, privately pushed, fetched and matched before Task 4 started.
- **Next:** Task 4 browser workflows and UI implementation below.

## Task 4: path editor, inspection table and browser workflows

- **Red:** `npm run build && npx playwright test tests/device-voltage.spec.ts` failed both new scenarios because the selector, editor controls and device rows were absent. Log: `artifacts/diagnostics/m3-0.4.1-task4-red.log`.
- **Focused green:** TypeScript, production build and both new scenarios plus both legacy worksheet scenarios passed 4/4 with zero failures/skips. Log: `artifacts/diagnostics/m3-0.4.1-task4-green.log`. Earlier test-only typing, timeout and reopening-flow failures were corrected; their diagnostics remain retained.
- **Changed implementation/tests:** created `src/DeviceVoltage.tsx`, `tests/device-voltage.spec.ts`, and `tests/fixtures/device-voltage.d.mts`; modified `src/Calculations.tsx` and `src/calculations.css`.
- **Observed editor contract:** the selector works in read-only mode; editing stays under existing read-only/dirty/Apply controls. Users explicitly create a radial or branched/other path, add assigned devices, enter preceding one-way lengths and minimum provenance, remove entries and reorder without changing segment UUIDs. New segment IDs come from `uid()`. The component contains no electrical formulas or direct storage calls, and only inputs are persisted.
- **Observed inspection contract:** exact D1/D2/D3 rows show 100/50/200 ft, 600/500/300 mA segment loads, 0.6/0.25/0.6 V segment drops, 23.4/23.15/22.55 V device voltages and 3.4/3.15/2.55 V margins. D3 is sole lowest at 22.55 V / 2.55 V. Apply/reload preserves rows and identity; a read-only account can select and inspect them while editing/Apply remain disabled. The 390 px dialog does not overflow and the table remains visible with bounded horizontal scrolling.
- **Boundaries:** a documented 23 V minimum gives D3 `-0.45 V` and failing status; exact 22.55 V gives `0 V` and no failure; 22.550000000000004 V displays `-4.00e-15 V` and fails. Blank minimum provenance retains device voltage but removes margin/classification and exposes a finding. Branched/other and device reassignment retain explicit rows/identities with unresolved values/findings. Aggregate-only projects retain old totals/issues and zero inferred rows; the far-end result remains unchanged where its own inputs remain resolved.
- **Full checkpoint:** `npm run verify` passed TypeScript, production build, 162/162 Node tests and 36/36 Chromium scenarios with zero failures/skips. Existing nonfatal chunk-size/Lucide warnings remained. Log: `artifacts/diagnostics/m3-0.4.1-task4-full.log`.
- **Commit / remote:** `9f37bcc3b51501ec797f3b4bf4bca61662de0de2`, privately pushed, fetched and matched to `origin/dev/0.4.1-incomplete`; the worktree was clean.
- **Next:** perform Task 5 final candidate verification, hosted Windows checks, fresh-clone recovery and separate acceptance handoff.

## Task 5: final local candidate verification

- `npm run status` regenerated the requirement/status records from the reconciled evidence.
- The complete logged `npm run verify` passed TypeScript, production build, 162/162 Node tests and 36/36 Chromium scenarios with zero failures/skips. Existing nonfatal chunk-size and Lucide `use client` warnings remained. Log: `artifacts/diagnostics/m3-0.4.1-implementation.log`.
- `npm run status -- --check` and `git diff --check` passed after the run.
- This verifies implementation `9f37bcc3b51501ec797f3b4bf4bca61662de0de2` together with the final documentation edits. The documentation commit is pushed next and becomes the exact SHA for hosted and fresh-clone verification; no hosted, recovery or acceptance result is claimed yet.

### Exact candidate and fresh-clone recovery

- The `docs: verify 0.4.1 device voltage breakdown` commit is `acca537baa2c8ba7e4cb20a47b6532baf9549c27`, tree `74f06837f11bd68f09af650bb8d9786ef34bc75b`. Normal push/fetch matched `origin/dev/0.4.1-incomplete`; draft PR #8 independently reports this head with base `main`, open/draft/unmerged.
- A new single-branch clone at ignored `artifacts/recovery-0.4.1` matched that exact SHA/tree before installation. `npm ci --ignore-scripts` added 83 packages and reported zero vulnerabilities. Log: `artifacts/diagnostics/m3-0.4.1-recovery-install.log`.
- Fresh-clone `npm run verify` passed TypeScript, production build, 162/162 Node tests and 36/36 Chromium scenarios with zero failures/skips; existing nonfatal build warnings remained. Log: `artifacts/diagnostics/m3-0.4.1-recovery.log`.
- The recovered checkout was clean after verification. `node scripts/check-recovery.mjs HEAD HEAD^{tree}` passed with branch `dev/0.4.1-incomplete`, the exact candidate SHA/tree and 211 files. Independent GitHub commit/API reads returned the same commit `acca537baa2c8ba7e4cb20a47b6532baf9549c27` and tree `74f06837f11bd68f09af650bb8d9786ef34bc75b`.
### Hosted Windows verification

- Push run `49598344156`, job `152734405976`, completed successfully at `2026-12-15T17:13:04Z` on `acca537baa2c8ba7e4cb20a47b6532baf9549c27`.
- Pull-request run `49598364142`, job `152734480695`, completed successfully at `2026-12-15T17:13:00Z` on the same head SHA.
- Each run explicitly enumerated 162/162 Node tests, 36/36 Chromium scenarios and all 16/16 retention combinations with zero failures/skips. The push run also verified its clean private development-branch recovery against the GitHub commit/tree.
- Each run verified packaged service startup, isolated dependencies, static assets, orderly shutdown, project persistence, synthetic publication, Decimal calculation and restart replay.
- Each disposable installation verified both install scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. No owner installation or profile was used.
- Retained archives/extracted logs: `artifacts/diagnostics/m3-0.4.1-hosted-49598344156.zip`, `m3-0.4.1-hosted-49598344156/`, `m3-0.4.1-hosted-49598364142.zip`, and `m3-0.4.1-hosted-49598364142/`.
- Draft PR #8 was updated with the implementation scope and these observed results. It remains open, draft and unmerged. Owner interactive and independent acceptance remain pending.

## Implementation trace

The following was inspected before design approval:

- `radial-nac-drop@1` is the existing far-end DC-pair lump-sum operation. Its independent expected result remains 220 ft one-way, 7.92 Ω loop, 3.96 V drop, 20.04 V end and 0.04 V margin for the documented synthetic inputs.
- `calculate(project)` returns live numeric circuit totals and assigned members, but no electrical device order or segment rows.
- Project routes contain aggregate circuit inputs and assignments, not ordered segment IDs/lengths or separate minimum-voltage provenance.
- Calculations recomputes while editing and saves through Apply changes. It has no device-breakdown selector/table.
- Sealed engineering runs have scalar rule outputs, canonical replay and immutable history. They are not a persisted structured device-row result.
- Full route/device context digests already cover additive input fields for existing staleness checks.

The approved decision is to preserve the old operation and sealed-run schemas, add explicit optional path inputs and a separate `radial-nac-device-drop@1` worksheet operation, and expose the structured result through `calculate(project)`. No aggregate total may be allocated across devices and no order may be inferred from drawing geometry.

## Independent reference to be implemented

The specification hand-derives a three-device radial reference using 24 V source, 20 V documented minimum and 5 Ω/1000 ft:

| Device | Preceding segment | Device load | Segment load | Segment drop | Device voltage | Margin |
|---|---:|---:|---:|---:|---:|---:|
| D1 | 100 ft | 100 mA | 600 mA | 0.6 V | 23.4 V | 3.4 V |
| D2 | 50 ft | 200 mA | 500 mA | 0.25 V | 23.15 V | 3.15 V |
| D3 | 200 ft | 300 mA | 300 mA | 0.6 V | 22.55 V | 2.55 V |

D3 is the final and sole lowest-margin device. At a 23 V documented minimum, the respective margins are 0.4 V, 0.15 V and −0.45 V. These values were independently hand-derived before implementation, then retained as literal fixtures and asserted by the operation, shared-result and real-browser tests; they were not captured from production output.

## Review and verification register

| Gate | Status | Evidence / next action |
|---|---|---|
| Existing implementation trace | Complete | Modules, fixtures, saved-run boundaries and UI listed above |
| Owner approach/design approval | Approved December 15, 2026 | Separate operation, explicit path inputs and shared live result |
| Specification self-review | Complete | Required fields, formulas, precision, final device, compatibility and M4/M5/M6 dependencies checked; minimum provenance made an explicit operation input |
| Owner written-specification review | Approved December 15, 2026 | Owner explicitly approved the exact written specification |
| Implementation plan | Approved December 15, 2026 | `docs/superpowers/plans/2026-12-15-m3-device-voltage-breakdown.md`; five test-first tasks executing inline without subagents |
| Red-first independent fixture/unit tests | Complete through Task 4 | Task 1–4 red/green evidence and logs are recorded above; full Task 4 result is 162/162 Node and 36/36 Chromium |
| Browser/UI tests | Complete locally in Task 4 | Two scenarios cover selection, explicit ordering, every result column, stable identity, save/reload, read-only, narrow layout, unresolved/unsupported states and reassignment; zero failures/skips |
| Complete local verification after edits | Complete through Task 4 | Task 4 passed TypeScript/build, 162/162 Node and 36/36 Chromium scenarios with zero failures/skips; earlier clipboard history is retained above |
| Private remote checkpoint / draft PR | Candidate remote-matched; evidence checkpoint next | Candidate `acca537baa2c8ba7e4cb20a47b6532baf9549c27` matched local/remote and PR #8. The PR body now records implementation and actual evidence. Base remains `main`; the PR remains draft and unmerged |
| Hosted Windows / fresh-clone verification | Complete for `acca537baa2c8ba7e4cb20a47b6532baf9549c27` | Push `49598344156` and PR `49598364142`: each 162/162 Node, 36/36 Chromium, 16/16 retention, packaged replay and disposable installation; fresh clone matched independent commit/tree and passed the same totals |
| Owner interactive acceptance | Pending | Use synthetic projects only |
| Independent software review | Pending | Record exact reviewed commit and findings separately |
| Security review | Pending | No assessment or issue-count inference is made |
| Qualified fire-alarm professional review | Pending | Software arithmetic is not engineering approval |
| Office / field acceptance | Pending / not performed | Separate environments and per-job field acceptance |
| Merge / release | Not authorized | Keep the draft PR unmerged |

## Later-milestone dependencies

- **M4:** supplies ordered segment IDs/lengths and cable occupancy for shared segments through later reviewed routing work.
- **M5:** tracks affected devices/segments/circuits and old/new circuit assignments.
- **M6:** consumes the shared records for printable device voltage-drop reports, segment-by-segment wire-pull sheets and affected-sheet reissue lists.

None of those later-milestone behaviors is implemented in this patch.

## Next action

Record and privately push the final hosted/recovery evidence checkpoint, then obtain separate owner synthetic interactive acceptance using the six-item plan checklist and independent software/security/professional review. Continue inline without subagents; do not begin M4 implementation before 0.4.1 is complete and reviewed.
