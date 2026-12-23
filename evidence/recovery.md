# Recovery and verification

## December 23, 2026 · Task 15 Windows package

Base 862e3fd30e050859ced396ccd2422b12fd2b16d5 (tree 30331fdecede37c740539eb8989dc48e786ee143) matched a fresh GitHub clone and all 358 tracked entries. App/spec/schema 0.11.0/0.1.0/1 remain unchanged. No migration. Both local Node runs passed 1,096 checks after the room crop correction.

Earlier Windows run 51348695285 failed in the isolated bundle. Local reproduction found missing @pdf-lib/standard-fonts at service startup and missing pdfjs-dist on first PDF analysis. scripts/package.mjs now bundles the PDF writer and font dependencies, copies the legacy PDF.js reader and worker with the Windows canvas runtime, and updates third-party notices. tests/package.mjs launches a PDF operator check in the isolated bundle outside the repository. Two local package runs passed including startup, PDF worker, storage, calculations and restart. No system installation was performed locally.

**Next is Task 15.** Verify the pushed candidate, including both Windows workflows. The exact owner comparison is blocked at partial PDF clipping, bounded source representation, independent reference index and real equipment evidence. See evidence/plan-automation.md. Five owner steps remain pending. No release or merge.

## December 23, 2026 · Task 15 page boundaries and browser verification

Base 387643fd58855c77000a49df6bc3ab71d6605021 (tree 2bb7017442bdda786aeea8ede2b7d425ad068a7c) matched GitHub, draft PR #15 and all 358 index entries in a clean clone. The independent maintainer verified the clipping fix and identified Task 15 as next. No version change or migration. App/spec/schema remain 0.11.0/0.1.0/1.

That clone passed 1,095 of 1,096 Node checks. The room preview must retain source lines that cross the page. Applying the boundary check to closed faces in shared/roomDetection.ts preserves legitimate crop input and blocks off-page rooms. All 67 focused tests passed. Windows run 51348686453 on dbf6dea also found a catalog-loading race. The equipment browser test now waits for the matching model to be attached. Two targeted repetitions passed. See evidence/plan-automation.md.

**Continue Task 15.** Verify the latest push and aggregate results, then tackle partial clipping and bounded extraction. The independent reference index, verified equipment, dimension annotation handling and five owner acceptance steps remain outstanding. No merge or release.

## December 23, 2026 · Task 15 recovery review

Fresh clone of dbf6dea5638a6f33aafe2e9f9b8fb366e5bb329c (tree 43ee081e6611f0feadd409a6a9766d1ac0f17386) matched independently retrieved GitHub IDs, git ls-remote and all 357 index entries. The working tree was clean including untracked files. scripts/check-recovery.mjs, both status commands, clean installation, TypeScript, build/assets and all 1,095 Node checks passed. The combined verification stopped at 143/144 Chromium. The sign-out fixture reported ECONNRESET. The new fixture waits for the signed-out screen and drains browser proxy handlers before stopping its service. The previous aggregate in the development worktree passed 1,094 Node and 144 Chromium checks before the last clipping correction.

Separate interrupted and disconnected drills passed including a normal push to a disposable reconnected origin. The fresh maintainer identified Task 15 and the clipping regression. Recheck the pushed head against GitHub and repeat the complete baseline on that tree.

## December 23, 2026 · Task 15 drills

On the 9a4daa8 base, the three recovery tests passed. The interruption case rejected both untracked and staged work without discarding it. The disconnected case retained the local commit after a failed fetch, rejected stale IDs, reconnected to a disposable bare origin, checked ancestry and advanced that remote by ordinary push. A new fetch and commit/tree verification succeeded. The previous Windows package probe is in plan-automation.md. A fresh maintainer independently identified Task 15 as next and reproduced a hidden-geometry clipping issue. A focused regression and fail-closed correction followed.

## December 23, 2026 · Task 14 locally verified

The tested source is 2c227fa0ae35a0e0f4dd0c9bfe84a418eae5c25d (tree c6dc87cb388faa9373f6c8b8b96607d94857c682) on dev/0.11.0-incomplete. This follow-up updates records only. Application 0.11.0, source specification 0.1.0 and project schema 1 are unchanged. No migration. The owner confirmed public visibility. Draft PR #15 remains open and unmerged.

Full npm run verify passed TypeScript, production build/assets, 1,090 Node checks and 142 Chromium scenarios with zero failures or skips. Focused recovery, generation and archive suites passed 96 Node and 31 Chromium checks. A clean GitHub clone matched both IDs and all 347 tracked files. See evidence/recovery.md.

**Next work is Task 15** in docs/superpowers/plans/2026-12-20-one-floor-plan-automation.md. Check generalization, performance, previous-version behavior, owner-authorized E104/FA-5 comparison, exact-candidate hosted and recovery evidence and owner acceptance. Confirm the current remote first. Synthetic evidence does not enable real equipment. No release, installation, milestone completion or engineering approval.

- Verified the source via GitHub's commit API, git fetch and git ls-remote. A fresh single-branch clone had no tracked or untracked changes. node scripts/check-recovery.mjs with the independently obtained commit and tree IDs checked the version, branch, tracking ref, index and Git objects. A clean npm ci --ignore-scripts installed 88 packages with zero reported vulnerabilities. TypeScript and the four recovery, repository, generation recovery and generation archive suites passed 16/16 in the clone. It remained clean.
- The full run used Node 24.19.0 with STUDIO_BROWSER=chromium. Existing bundle-size, dynamic-import, PDF.js font and terminal-color warnings remain. The synthetic recovery cases stage the exact retained request in IndexedDB and use a disposable service for commit and readback. The comparison writer variation is simulated. The clean clone and disposable drills apply to development, with release review and separate office acceptance still pending.
- Hosted jobs 51333204532 and 51333217733 were in progress at the last check. Recheck on the eventual Task 15 candidate. The documentation checkpoint changes CHANGELOG.md, HANDOFF.md, PROGRESS.md, TASKS.md, evidence/recovery.md, evidence/current.json and the generated STATUS.md only.


## December 23, 2026 · Task 14 review corrections

Base 6cd04e2e46f65d3ecce6594183c1c54f68fd2027 (tree 38ea2df206d080b36bbe6a067a1d2321e20169ef), verified on dev/0.11.0-incomplete and draft PR #15. Same application/spec/schema 0.11.0/0.1.0/1, no migration. The initial aggregate passed 1,087 Node and 140 Chromium checks. Fresh review found four issues. A failed committed readback now stays locked, an interrupted draft can be exported and discarded, inactive discarded requests no longer keep the project dirty, and an autosaved worksheet change hides stale output while allowing Undo. Damaged results on unchanged inputs still block editing.

Expanded checks passed 96/96 focused Node and 31/31 focused Chromium, including a nonempty comparison through both archive paths. The expanded aggregate passed 1,090 Node checks. Browser verification is in progress. Next, record the expanded aggregate and remote recovery evidence. See evidence/recovery.md.

- Reproduced the post-PUT 404 and discarded-request dirty state in tests/generation-recovery.test.mjs. Fixed both in src/acceptanceRecovery.ts. Synthetic original manuals in tests/fixtures/plan-generation.mjs cover fresh matching equipment, missing evidence and substituted bytes.
- Reproduced blocked edit discard and disabled Undo in tests/plan-generation-recovery.spec.ts and tests/plan-generation-offline.spec.ts. Corrected src/useProject.ts, src/Editor.tsx and src/CommittedGeneration.tsx. Stale inputs never present a current sheet. A resealed result mismatch on unchanged inputs is an integrity error.
- Added an independent synthetic target to tests/generation-archives.test.mjs through tests/fixtures/generation-server.mjs and its declarations. Fixed rejected fixed-width decimal landmarks at the comparison boundary in shared/generation.ts. Confirmed a non-null comparison and logo through historical import and encrypted restore. shared/vectorPdf.ts checks the installed package against the pinned writer version.
- Separate disposable repository interrupted and disconnected checks passed one each. An additional disconnected rehearsal committed locally, failed fetch as intended, advanced the simulated remote independently, checked ancestry both ways, merged the divergent commits and pushed normally to the disposable local bare repository. Both edits survived. A fresh agent identified the Task 14 corrections before Task 15 generalization and acceptance. This is development review only.


## December 23, 2026 · Task 14 recovery and reopen checkpoint

On dev/0.11.0-incomplete from verified c8bb08fd2a970c0fd381a7ab5fc9b4add84d5a1b (tree bd0b9ce0cbee4b533fcfcbfc86fc09a8cdf7e755). App 0.11.0, spec 0.1.0, schema 1, no migration. The owner confirmed public GitHub visibility for this work. Keep draft PR #15 open and unmerged.

Generation recovery now checks the exact committed revision before adoption. The editor provides explicit reconciliation, retry and discard, saved sheet inspection, sealed replay and diagnosis. Server history comparison accepts fractional values without relaxing exact restoration. Archive production code is unchanged. See evidence/recovery.md for files, failures and checks.

Focused Chromium passed 29/29. The aggregate run passed 1,087 Node checks and is still running browser verification. Next, check aggregate results and final recovery regressions, then record the final branch and tree comparison. Task 15 remains pending. No release, owner acceptance, professional approval or real equipment enablement.

### Tests and changes

- Baseline npm ci --ignore-scripts installed 88 packages with no reported vulnerabilities. Baseline npm run verify passed TypeScript/build, then failed 3 of 1,074 Node checks. Two suites hit engineeringSchema initialization and surveyKinds omitted M. Deferred the schema lookup in shared/design.ts and mirrored the existing module symbol in shared/survey.ts. All three affected suites passed on retry.
- New tests initially failed on missing inspection, integer-only canonicalization on restart, and HTTP 500 during Undo. Fixed exact history comparison in server/api.ts. Added sealed inspection, current electrical evaluation and explicit PDF comparison in shared/generation.ts. Updated src/acceptanceRecovery.ts, src/wizardRecoveryStore.ts, src/useProject.ts and src/Editor.tsx and added src/CommittedGeneration.tsx. IndexedDB recovery stays bounded at 64 MiB independently of the API limit.
- Shared the test service setup from tests/generation-server.test.mjs through tests/fixtures/generation-server.mjs and its declarations. Added tests/generation-{recovery,archives}.test.mjs, tests/generationBrowser.ts and tests/plan-generation-{offline,recovery}.spec.ts. Initial six-suite run passed 93/93. A subsequent added same-ID/new-ID and successful response test passed in a 3/3 generation recovery rerun.
- Chromium initially exposed an IndexedDB abort after the first query. Reconciliation now waits for transaction completion. The synthetic plan has a skipped room, so direct download remains blocked there. Verified the embedded original via .fads export and byte comparison, plus the existing eligible sheet download scenario. The offline test cuts catalog access only. Changed library output is simulated. Tests use disposable synthetic data. Production still requires exact equipment evidence.


## 0.10.0 M7 Task 13 fresh-maintainer identification · December 20, 2026

- Fresh-maintainer agent-28 independently inspected `dev/0.10.0-incomplete` at clean local/remote commit `820e65ac63ed0ebc1ed08ca3c0a4b97451a9f581`, tree `3bcdcaeec782415ba18833da906c7044c71254f5`, parent `fd27405168461f31627aefaf868a24b0fad3baba`. It confirmed Task 13 incomplete and identified an unchanged rerun of failed push run `50603216880`, followed by recording the outcome and fresh-maintainer review, as the next action.
- The exact-head PR run `50603221088` / job `156142654575` is green with 664/664 Node, 110/110 Chromium, all 16 retention combinations and complete baseline/installer lifecycle. The push run remains RED at 109/110 Chromium because `tests/import.spec.ts:3:1` waited for exact `Saved`; its skipped downstream steps are not claimed. The fresh-maintainer review does not relabel that failure or replace software verification.
- Repository privacy was re-confirmed private before the documentation-only handoff continuation; the agent did not change visibility. The next normal non-force checkpoint supplies a fresh exact-head run. Separate-office testing, owner acceptance, merge/release and professional approval remain pending.

## 0.10.0 M7 Task 13 hosted-correction checkpoint · December 20, 2026

- Correction base: local/remote-matched `835369198235f81e4a1c13b50c90d04f3770c892`, tree `53012ce953c78f96834548987691482f7bfe15bc`. Application/specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration.
- Only the four traced hosted test/CI causes changed: CI stages the tracked immutable 0.1.0 installer fixture while preserving its hash assertion; wizard storage is per-worker; the fixed Accept delay/transient-alert assertion is removed without weakening response/persistence/replay coverage; the battery input waits to be enabled. No product source changed.
- Local repository RED/GREEN: 5/6 then 6/6. Focused Chromium 6/6 over three repetitions, full wizard 19/19 and full Chromium 110/110 passed with zero skips. TypeScript/build/assets/status/diff passed. Direct Node was 664 total / 661 pass / 3 fail / 0 skip, only the known launcher clipboard and two office `spawnSync pwsh ENOENT` cases. See `evidence/manufacturer.md` §8.3 and `artifacts/diagnostics/m7-task13-*`.
- The earlier fresh-clone and separate synthetic interrupted/disconnected recovery results below remain valid for their recorded candidate; they are not relabelled as fresh-clone proof for this new head. The corrected candidate `fd27405168461f31627aefaf868a24b0fad3baba` nevertheless passed its own hosted push recovery clone against independent commit/tree IDs with **282 tracked files**. Hosted push run `50601410000` / job `156136972822` and PR run `50601413853` / job `156136984367` are both green with 664/664 Node, 110/110 Chromium, zero skips, package/storage, all 16 retention combinations, baseline hash and full installer lifecycle. The final documentation-only head's own results are recorded after observation in `.superpowers/sdd/task-13-report.md`. Fresh-maintainer identification and separate-office testing remain pending. No destructive reset, merge, release, local installation, real-equipment enablement or owner/engineering approval is claimed.

## 0.10.0 M7 Task 13 hosted blocker and synthetic recovery · December 20, 2026

- Candidate: `dev/0.10.0-incomplete` at `e521ca2b27b7280ec5e60a42cd4def554f6a928d`, tree `e818c54e3cb15814c919898f66c104ae99ddaccc`, parent `64132c673c2985ff7f7654e6ecd70a76774676ad`. Application/specification/project schema remain `0.10.0` / `0.1.0` / `1`; no migration. This documentation candidate preserves starting implementation tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`.
- Hosted push run `50594537804`, job `156115522391`, completed/failed at `2026-12-20T07:12:49Z`. Its `npm run verify` step passed all **663 Node** and **110 Chromium** tests with zero failures/skips (Chromium 4.8 minutes); packaged service/storage checks and all **16 retention combinations** passed. The overall job then failed retrieving baseline artifact `unsigned-internal-windows-x64` from run `49031028276` (`no valid artifacts found to download`), so install/reopen/reinstall/uninstall was skipped. Log: `artifacts/diagnostics/manufacturer-hosted-push-job.log`.
- Hosted PR #14 run `50594540678`, job `156115530147`, completed/failed at `2026-12-20T07:16:33Z`. Node passed **663/663**, zero skips; Chromium was **99 passed / 11 failed / 0 skipped** (7.5 minutes). One same-model Accept observed a stale-revision alert, nine later wizard cases reported missing fixture scratch files, and one workspace case timed out on a disabled battery input. Packaging, retention, baseline retrieval and installer checks did not run. Log: `artifacts/diagnostics/manufacturer-hosted-pr-job.log`. Neither workflow is green; the exact-candidate hosted gate and Task 13 remain incomplete.
- Fresh single-branch clone: `artifacts/recovery/manufacturer-e521ca2`. Independently obtained GitHub REST IDs exactly matched commit `e521ca2b27b7280ec5e60a42cd4def554f6a928d` and tree `e818c54e3cb15814c919898f66c104ae99ddaccc` (`artifacts/diagnostics/manufacturer-github-commit.json`). `scripts/check-recovery.mjs` passed with **281 tracked files**. Initial/final status including all untracked files was clean; initial/final `git fsck --full` passed. Clean `npm ci --ignore-scripts` installed 83 packages and reported zero vulnerabilities.
- Recovery verification under Node `24.19.0`: TypeScript, production build, icons/OCR/cache assets, status generation/check and `git diff --check` passed. Chromium passed **110/110**, zero skips, in 4.0 minutes. Direct Node was **663 total / 660 pass / 3 fail / 0 skipped**, repeating only the unchanged launcher clipboard case at `tests/launcher.test.mjs:8` and two `spawnSync pwsh ENOENT` cases at `tests/office.test.mjs:100` and `:158`. Logs: `artifacts/diagnostics/manufacturer-recovery.log` and `manufacturer-recovery-e2e.log`.
- Separate named synthetic tests passed **1/1 each**, zero failures/skips and distinct temporary directories: `recovery rejects an interrupted checkpoint, preserving untracked and staged work`; `disconnected fetch retains the local commit and rejects stale remote evidence`.
- A separate manual **synthetic** disconnected/reconnected exercise additionally proved failed fetch, retained local commit, stale tracking evidence, reconnection, divergent ancestry, merge reconciliation preserving both sides and successful normal non-force `push --dry-run` without changing the synthetic remote. Base `eab90b5f3cfdd0754cd19f1ec048562a145b8db4`; retained local `b6da37c90add9c867a5918f3990f892776fd5c21`; divergent remote `6689ab97bb2f8cafb3f970269f05b906cc08b48c`; merged `0b95c4b8a38e38fb51633d38a1069fda24b609e3`; merged tree `b4e859ab3ac15b8cc102c0733d8edef3bb1fbec4`; remote after dry-run remained `6689ab97bb2f8cafb3f970269f05b906cc08b48c`. Log: `artifacts/diagnostics/manufacturer-disconnected-manual-attempt2.log`; disposable repositories: `artifacts/recovery/manual-e521ca2-r2`.
- All interrupted/disconnected exercises are synthetic, not a fresh human maintainer, separate-office review or engineering approval. Fresh-maintainer next-task identification is separately pending with the main agent. No destructive reset, real development remote mutation from the disposable exercise, merge, release, installation, real-equipment enablement or owner acceptance is claimed.

## 0.9.0 spatial device placement head recovery · December 18, 2026

- Candidate: `dev/0.9.0-incomplete` at `24c9324f046e19cbfe06455ecf396811cdfd59a6`, tree `46264a90856b60335b1e1548571705e95da28163` (verification-docs commit above implementation head `ab77788f41ac3bbb59cce2b90636e7edd6e9867d`). Application/specification/project schema remain `0.9.0` / `0.1.0` / `1`; no migration.
- Fresh single-branch clone `artifacts/worktrees/recovery-0.9.0`. Independently obtained GitHub commit/tree IDs exactly matched `node scripts/check-recovery.mjs 24c9324f046e19cbfe06455ecf396811cdfd59a6 46264a90856b60335b1e1548571705e95da28163`: branch, HEAD, remote tracking tip and tree matched, with 243 tracked files, clean `git status --short --untracked-files=all` after verification, and clean `git fsck --full`. No recovery files were committed.
- Clean `npm ci --ignore-scripts` reported zero vulnerabilities. Under the recorded Node 24.19.0 binary: TypeScript passed, production build passed, 244/247 Node tests passed (all 3 failures are the recorded environmental cases — 2× `spawnSync pwsh ENOENT` in `tests/office.test.mjs`, 1× `System.Windows.Forms.Clipboard.GetText` in `tests/launcher.test.mjs`), 78/78 Chromium scenarios passed with zero skips, status regeneration/check and `git diff --check` passed. Log: `artifacts/diagnostics/spatial-recovery.log`.
- The same complete run included the disposable-repository exercises `recovery rejects an interrupted checkpoint, preserving untracked and staged work`, `disconnected fetch retains the local commit and rejects stale remote evidence` and `a patch requires its own matching branch even for the same tree` (tests/recovery.test.mjs, 3/3). These are automated synthetic recovery exercises, not a fresh human maintainer or separate-office review.
- Hosted Windows checks: push run 50328660539/job 155250197785 succeeded at this head (2026-12-18). Draft PR #13 (0.9.0) opened against `main` at this head; the PR required-check behavior at the handoff head is recorded in HANDOFF.md and the changelog.
- No destructive reset, branch deletion, production profile change, release, or engineering approval.

## 0.7.0 existing-system survey head recovery · December 17, 2026

- Candidate: `dev/0.7.0-incomplete` at `eca92f79f3ff6b17cfa0dbdda28e8f7bb456ebf8`, tree `793a0119178c47b9a22a86a456e5c058374c4ac9`. Application/specification/project schema remain `0.7.0` / `0.1.0` / `1`; no migration.
- Fresh clone `artifacts/recovery/eca92f79f3ff6b17cfa0dbdda28e8f7bb456ebf8` inside the survey worktree. Independently obtained GitHub commit/tree IDs exactly matched `node scripts/check-recovery.mjs eca92f79f3ff6b17cfa0dbdda28e8f7bb456ebf8 793a0119178c47b9a22a86a456e5c058374c4ac9`: branch, HEAD, remote tracking tip and tree matched, with 238 tracked files, clean `git status --short --untracked-files=all` after verification, and clean `git fsck --full`. No recovery files were committed.
- Clean `npm ci --ignore-scripts` reported zero vulnerabilities. Under the recorded Node 24.19.0 binary: TypeScript passed, production build passed, 229/231 Node tests passed (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 66/66 Chromium scenarios passed with zero skips, status regeneration/check and `git diff --check` passed. Log: `artifacts/diagnostics/survey-recovery.log`.
- The same complete run included the disposable-repository exercises `recovery rejects an interrupted checkpoint, preserving untracked and staged work`, `disconnected fetch retains the local commit and rejects stale remote evidence` and `a patch requires its own matching branch even for the same tree` (tests/recovery.test.mjs, 3/3). These are automated synthetic recovery exercises, not a fresh human maintainer or separate-office review.
- Hosted Windows checks: push run 50181580274/job 154755576004 succeeded at this head (2026-12-17T23:17Z). At handoff head `aedf101788352b86a867827e8c1253f8fc5641bc`, push run 50183687679/job 154762886503 succeeded and draft PR #11's required "Windows verification" check passed via that same run; GitHub created no separate pull_request-event run for PR #11 (at PR-open the head was already verified, and on synchronize the check attached to the push run).
- No destructive reset, branch deletion, production profile change, release, or engineering approval.


## 0.6.0 equipment-review head recovery · December 16, 2026

- Candidate: `dev/0.6.0-incomplete` at `29a6687801ca0e85cadda7e46456eefdf174c29e`, tree `81573e2b562beb59cb87fed7c4c7d1c9e3051f15` (verification-docs commit above implementation head `787f401cfa53d0fbefccccf126bd6b2e7438ef4b`). Application/specification/project schema remain `0.6.0` / `0.1.0` / `1`; no migration.
- Fresh clone `artifacts/recovery/29a6687801ca0e85cadda7e46456eefdf174c29e` inside the equipment worktree. Independently obtained GitHub commit/tree IDs exactly matched `node scripts/check-recovery.mjs 29a6687801ca0e85cadda7e46456eefdf174c29e 81573e2b562beb59cb87fed7c4c7d1c9e3051f15`: branch, HEAD, remote tracking tip and tree matched, with 228 tracked files, clean `git status --short --untracked-files=all` after verification, and clean `git fsck --full`. No recovery files were committed.
- Clean `npm ci --ignore-scripts` reported zero vulnerabilities. Under the recorded Node 24.19.0 binary: TypeScript passed, production build passed, 213/215 Node tests passed (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 57/57 Chromium scenarios passed with zero skips, status regeneration/check and `git diff --check` passed. Log: `artifacts/diagnostics/equipment-recovery.log`.
- The same complete run included the existing disposable-repository exercises `recovery rejects an interrupted checkpoint, preserving untracked and staged work` and `disconnected fetch retains the local commit and rejects stale remote evidence` (tests/recovery.test.mjs). These are automated synthetic recovery exercises, not a fresh human maintainer or separate-office review.
- Hosted Windows checks at this head: push run 49944878711/job 153941980726 and PR #9 run 49944884634/job 153942000517 both succeeded (2026-12-17T00:54-00:55Z). One earlier PR run 49929933321 at Task 5 head `cc7fddb` failed its `Run npm run verify` step; the job log requires admin rights and was inaccessible this session. The identical step passed on the `cc7fddb` push run and on every later head (`b8c51f6`, `787f401`, `29a6687`, push and PR), so the failure does not reproduce at the verified head; if the owner retrieves that log and it shows a real defect, treat this head as suspect until explained.
- No destructive reset, branch deletion, production profile change, release, or engineering approval.

## M4 final-head recovery and retained branch · December 15, 2026

- Candidate: `dev/0.5.0-incomplete` at `644f9eae4baf360a40d2b83f5c617e541372a8e0`, tree `12bac70f55c26a214dd86e8f517edc659c7e4e57`. Fresh clone `artifacts/recovery/644f9eae4baf360a40d2b83f5c617e541372a8e0` matched independent GitHub IDs and 217 tracked files. Clean installation added 83 packages with zero reported vulnerabilities; TypeScript, production build, 200/200 Node tests and 47/47 Chromium scenarios passed with zero failures/skips, followed by status/diff/clean-tree checks and `git fsck --full`. Log: `artifacts/diagnostics/m4-autosave-recovery.log`.
- Owner merged PR #7 as `1870df5924da4b3046ff33b6e54e5f1a9791751c`; parents are `3270a5ac1eec27bf640c31ea87d9c5e383266068` and `644f9eae4baf360a40d2b83f5c617e541372a8e0`, and merge tree `12bac70f55c26a214dd86e8f517edc659c7e4e57` exactly matches the recovered tree. Fetch confirmed `origin/main` at the merge and `origin/dev/0.5.0-incomplete` still at the reviewed head. The branch and worktree are retained; no destructive reset, branch deletion, production profile change, release, or engineering approval.

## M4 acceptance-concurrency head recovery · December 15, 2026

- Candidate: `dev/0.5.0-incomplete` at `dc6aa138a6fd9abe1ac2eba0f9b854d1bed19a37`, tree `d6b6619c8aed0c7f49b3f18259af0be1f8e22137`. Fresh clone `artifacts/recovery/dc6aa138a6fd9abe1ac2eba0f9b854d1bed19a37` matched independent GitHub IDs and 217 tracked files. Clean installation added 83 packages with zero reported vulnerabilities; TypeScript, production build, 200/200 Node tests and 46/46 Chromium scenarios passed, followed by clean status/diff checks and `git fsck --full`. Log: `artifacts/diagnostics/m4-concurrency-recovery.log`.
- This green recovery did not cover the subsequent ordinary-autosave correction. Hosted runs of this same head exposed that timing-dependent regression; the new head requires its own fresh-clone verification. No destructive reset, production profile change, release, or engineering approval.

## M4 exact-candidate recovery · December 15, 2026

- Candidate: `dev/0.5.0-incomplete` at `8607a0a10132482e67834bb4eb6ac07766a68b7e`, tree `6ae281697e28bd3f173550bdffcd04887ff64f9c`. Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`; no migration.
- Fresh clone: `artifacts/recovery/8607a0a10132482e67834bb4eb6ac07766a68b7e` inside the M4 worktree. Independently obtained GitHub commit/tree IDs exactly matched `node scripts/check-recovery.mjs`; the recovered branch, HEAD, tree and remote tracking tip matched, with 217 tracked files and clean `git status --short` after verification. No recovery files were committed.
- Clean installation added 83 packages and reported zero vulnerabilities. Under Node 24.19.0 and PowerShell 7.5.4, TypeScript, production build, 198/198 Node tests and 44/44 Chromium scenarios passed with zero failures/skips. Log: `artifacts/diagnostics/m4-placement-recovery.log`. Existing nonfatal chunk-size, Lucide, placementDecisions import and Chromium color warnings remain.
- The same complete run separately passed the existing disposable-repository tests `recovery rejects an interrupted checkpoint, preserving untracked and staged work` and `disconnected fetch retains the local commit and rejects stale remote evidence`. These are automated synthetic recovery exercises, not a fresh human maintainer or separate-office review. No destructive reset, production profile change, real customer data, release, or engineering approval.

December 13, 2026. Branch dev/0.1.0-incomplete, base e8e2a7aa82e54a3bd04d262f05eae65202a49ecc. Application 0.2.0, specification 0.1.0, project schema 1. No migration. See [prior review](m1-review.md) for the last installer checks. This exercise used synthetic data only.

## Startup and recovery

- The shared checkout at 26923ac has read-only Git metadata. Fetch could not write FETCH_HEAD and the shell could not resolve github.com for a new clone. GitHub reported the private development branch 15 commits ahead, with 71 changed paths. PR 1 was open in draft.
- Compared all 43 modified, 28 untracked and 46 unchanged paths to the GitHub tree, normalizing line endings and preserving the executable hook. A separate shallow reconstruction matched the exact remote commit and tree 312d22c0ea695fb812caf3c0439dc4749bcd5b21. Git fsck passed. This proves source parity only. A fresh maintainer independently identified main enforcement, a network clone and a separate office workstation as outstanding.
- GitHub returned protected=false on main despite listing Windows verification for non-admins. The rulesets API returned 403 requiring a different entitlement for private repositories. The protection endpoint denied the integration and the settings page was unavailable for confirming the review count. Keep the repo private. No plan, ownership, account or rule changes.

## Local baseline

The default offline cache lacked zod. Using the populated npm cache, npm ci --ignore-scripts installed 53 packages. The first build lacked a Git HEAD. With the verified source SHA, npm run verify passed type checking, 30 Node tests and build. All 14 Edge attempts failed before the scenarios ran. A direct Edge launch probe timed out. Chromium 149 on another loopback port passed 13 and failed the OCR check. Both runners stalled during teardown and were stopped after the last case.

## Changes

FAS-328 and 337. Check a fresh branch against independently obtained commit and tree IDs, the tracking tip, staged tree, Git object integrity and clean status including untracked files. Disposable repositories separately exercise interruption and a failed fetch with a retained local commit. The latter checks ancestry against the last known remote tip. It does not simulate a successful network push. The actual private push is checked separately.

The test server now starts on an OS-assigned loopback port and closes in Playwright teardown. The OCR assertion compares the actual origin. Local Chromium 149.0.7827.55 passed all 14 browser tests including the scan, and both disposable Git tests passed. Pending combined hosted verification. No separate office workstation, independent security review, operational approval or release.

At 15:37:22 UTC npm run verify passed type checking, 32 Node tests, production bundle generation and 14 Chromium scenarios with 0 failures, 0 skipped and 0 not run in those suites. The Edge and installer jobs require separate hosted evidence.

## a951032 on hosted Windows

The a951032 private push cloned 121 files and matched tree edce9544d0e40e87d3066a28fd272523b8b9b3e8. Both Windows runs passed npm ci, verification, packaging and installer checks. The PR tested its merge checkout. Test counts exclude build and installation steps. No separate workstation or field approval.

- [PR (32 Node, 14 Edge, 16 retention)](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49128893670), 2026-12-13T15:41:56Z. 62 passed, zero failures, skips or cases not run.
- [Push (32 Node, 14 Edge, 16 retention)](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49128885600), 2026-12-13T15:42:24Z. 62 passed, zero failures, skips or cases not run.

FAS-334. The dashboard now validates positive inventory totals, individual counts, run IDs, complete source IDs and UTC finish times. It distinguishes missing evidence and other builds. npm run verify passed locally with 33 Node tests and 14 Chromium scenarios. No engineering or release decision.

## Disconnected recovery and open gates

A second synthetic exercise used two disposable repositories. The local shell rejected the bare-repository transport with an MSYS permission error. Git bundles allowed a separate failed fetch, followed by a successful fetch after the missing bundle became available. Both branches had advanced by one commit from 7942370. Merging 3317a56 with the retained local 5d243f9 preserved both changes. Both were ancestors of 82e22e5b5efe40893df8baf8954597e1fdb12f84. The other repository fast-forwarded to that exact result and reopened both files. These IDs belong only to the disposable exercise. Real development checkpoints used ordinary non-force updates against the previous remote SHA.

At 15:44 UTC GitHub still reported protected=false on main. The later response showed enforcement off and an empty required check list. The earlier Windows check entry was not proof of enforcement. The integration cannot confirm an independent review rule. No repository administration changes were made. The owner asked to leave the separate office test pending. The direct workstation clone remains blocked by local DNS. The hosted clone succeeded. Neither the installed owner build nor project data changed.

## 464656c on hosted Windows

The PR retry verified source 464656c. Its original runner shut down during installation. Push 49129446914 verified the private clone, tests and retention but reported a cancelled installer step. GitHub still listed the job as running and declined a retry. The table covers only the completed PR retry. A new checkpoint will verify the same application code.

- [PR (33 Node, 14 Edge, 16 retention)](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49129451169), 2026-12-13T15:50:28Z. 63 passed, zero failures, skips or cases not run.

[Interrupted push](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49129446914). The hosted push matched GitHub tree 860d22dd36b31d6bf068101459f5ab80dcb9fcf4. Separately verified 122 source blobs. Local npm run verify passed with Chromium. Previous dashboard checkpoint ID e8e2a7a was stale. The ID now matches the tested 464656c source.

## 27b596d on hosted Windows

Windows verified the private 122-file recovery clone and the draft PR on 27b596d. Both jobs passed the installation checks in addition to the counted tests. The earlier interrupted installer run is documented separately. Local Chromium passed. Local Edge startup and direct shell cloning remain unavailable.

- [PR (33 Node, 14 Edge, 16 retention)](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130349650), 2026-12-13T15:55:04Z. 63 passed, zero failures, skips or cases not run.
- [Push (33 Node, 14 Edge, 16 retention)](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130343951), 2026-12-13T15:55:37Z. 63 passed, zero failures, skips or cases not run.

## M1 development closeout

December 13, 2026. After the Windows verification at 27b596d, the owner declined a paid plan and removed the dependency on server-enforced protection. The private main branch already reported enforcement off with no required checks. No GitHub settings, visibility, billing, application binaries or schema changed. ADR 005 documents manual checks and review. The second-workstation test remains pending for release. M2 can proceed. The closeout changes documentation and generated evidence only. The Windows counts above apply to 27b596d.

## 9114d76 review-preparation recovery

December 17, 2026. Fresh single-branch clone of `dev/0.6.0-incomplete` into `artifacts/worktrees/recovery-review` at `9114d7619c8223d9288747edc955e584338ddf6b`. `scripts/check-recovery.mjs` matched the independent GitHub commit and tree `f22382a822bf87ec55827659aabf38d225ee097b` (228 tracked files). `npm ci --ignore-scripts` completed with zero vulnerabilities. Verification in the clone with the recorded Node 24.19.0 runtime: TypeScript clean, production build clean, Node 217 pass / 2 fail (both the recorded `spawnSync pwsh ENOENT` environmental cases in `tests/office.test.mjs`), Chromium 59/59 zero skips, status regeneration and `--check` passed, `git diff --check` passed, `git fsck --full` and final `git status` clean. Review summary: `evidence/review-0.6.0.md`. Hosted Windows checks at this head are tracked through PR #9; no merge, release, migration, real-equipment enablement or professional approval.
