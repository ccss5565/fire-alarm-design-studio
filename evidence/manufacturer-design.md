# M7 manufacturer-catalog design evidence

December 18, 2026 · application `0.10.0` · source specification `0.1.0` · project schema `1`

## Scope and approval state

Specification: `docs/superpowers/specs/2026-12-18-m7-manufacturer-catalog-design.md`.

The owner explicitly approved the written specification and separate test-first implementation plan on December 18, 2026 with "approved swarm it" and authorized parallel implementation. At the original design-review checkpoint no production or test implementation had occurred; the implementation statements below are historical, not the current state.

Branch `dev/0.10.0-incomplete`; draft PR #14; original design documentation base `763b7dd45f383ecdbd2815352d2ea424a8ab275f`.

## Current implementation and Task 13 state — December 20, 2026

Tasks 1–12 and their independent per-task specification/quality reviews are complete. Independent Task 12 follow-up review approved correction head `17b6fc7d78078a24af7debc84337f447dce19679`, tree `71fd29786faa56b5844b01b1dd5b4661a05bec80`, and authorized Task 13.

Task 13 began at local/fetched-remote commit `64132c673c2985ff7f7654e6ecd70a76774676ad`, tree `aa0b8f658db05ddac5b22686e4cf1fc09d830352`; GitHub directly reported draft PR #14 open and unmerged. The exact local candidate passed TypeScript, production build, asset generation, status generation/check and diff validation. Chromium passed **110/110 with zero skips**. Full Node was **663 total / 660 pass / 3 fail / 0 skip**: the unchanged Windows launcher clipboard case and two `spawnSync pwsh ENOENT` office certificate cases. The required startup `npm run verify` stalled during Node and was stopped; it is incomplete, not green.

The verified pushed candidate is `e521ca2b27b7280ec5e60a42cd4def554f6a928d`, tree `e818c54e3cb15814c919898f66c104ae99ddaccc`. Hosted push run `50594537804` passed all 663 Node and 110 Chromium tests, packaged service/storage checks and all 16 retention combinations, but failed overall because the exact internal baseline artifact was unavailable; installer checks were skipped. PR run `50594540678` passed all 663 Node tests but failed 11 of 110 Chromium scenarios, with packaging/retention/installer checks not run. Fresh-clone identity/recovery, separate interrupted/disconnected synthetic tests and manual reconnection/merge/dry-run reconciliation passed; the fresh clone repeated 110/110 Chromium and 660/663 Node. **Task 13 remains incomplete because neither hosted workflow is green.** Fresh-maintainer next-task identification and owner acceptance remain pending.

The complete red/green record, review corrections, deviations, arithmetic, real-source blocks, recovery behavior and pending 14-item owner checklist are in `evidence/manufacturer.md`. Above base `835369198235f81e4a1c13b50c90d04f3770c892`, the four hosted-only test/CI corrections are locally verified without product changes: repository 6/6, focused Chromium 6/6, full wizard 19/19, full Chromium 110/110 and Node 661/664 with the three known local environment failures. Corrected candidate `fd27405168461f31627aefaf868a24b0fad3baba` passed hosted push run `50601410000` / job `156136972822` and PR run `50601413853` / job `156136984367`, each with 664/664 Node, 110/110 Chromium, zero skips, all packaging/retention/baseline/installer checks. Documentation head `820e65ac63ed0ebc1ed08ca3c0a4b97451a9f581` passed PR run `50603221088` / job `156142654575`, but push run `50603216880` / job `156142640281` failed one import `Saved` wait and skipped downstream steps. Fresh-maintainer agent-28 independently confirmed Task 13 incomplete and identified an unchanged rerun plus outcome recording/review as next. §8.5 preserves this mixed state; the next documentation-only handoff head requires its own exact-head results. No migration, merge, release, installation, real-equipment enablement or engineering approval is claimed.

### Whole-branch review and final-handoff state

Exact diagnostic head `8041ca5887178720a4a5e51837b38372e4656b72` passed hosted push run `50654190293` / job `156302257132` and PR run `50654195917` / job `156302273867`, each with **664/664 Node, 110/110 Chromium**, zero skips, all 16 retention combinations, package/storage, baseline/hash and installer lifecycle. The previous `Saved` intermittency did not recur, remains without an established root cause or fix, and retains failure-only diagnostics. The separate door-distance repetition remains undiagnosed.

Independent reviewers agent-30 and agent-31 inspected the complete M6 base `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0` through that head. Neither found Critical or Important production issues. Quality approved; specification requested two Minor test corrections and record closeout. The test-only corrections now prove one-sided resealed source/locator/verification drift and independent per-NAC/shared-supply Unavailable/Fail boundaries. Focused suites passed **23/23** and **28/28**, TypeScript/build/assets and complete Chromium **110/110, zero skips** passed, and full direct Node was **673 total / 670 pass / 3 known environment failures / 0 skips**. Both independent follow-up reviews approved specification and quality with no remaining findings. The new final head's exact hosted results remain separate in `.superpowers/sdd/task-13-report.md`. All 14 owner demonstrations remain Pending; no migration, merge, release, installation, real-equipment enablement or engineering approval is claimed.

## Official-source observations

M7 read-only source research used official retrieved bytes under ignored `artifacts/source-research/m7/`; manufacturer originals are not committed.

| Evidence | Observation |
|---|---|
| Potter HS-24WR datasheet `8830054 Rev D`, `5/24`, pp. 2–3 | 15/30 cd UL-maximum strobes 42/58 mA; high 2400 Hz Temporal 3 horn 28 mA; page 2 selector evidence retained. Derived comparisons 70/86 mA, not published combined ratings. |
| System Sensor `I56-0022-000`, `8/25/2023`, pp. 1, 4, 6 | Exact P2RLED identity plus position-1 Temporal 3 High combined maxima 35/38 mA RMS over 16–33 V DC. |
| Potter IPA-4000 datasheet `8830102-K`, `08/26`, p. 1 | Six NACs at 3 A each, separate 10 A supply shared by NACs/I/O/P-Link, System Sensor strobe synchronization only. No exact pairing proof. |
| Potter compatibility `5403592 Rev Q`, `4/26`, pp. 3, 5, 8 | IPA column D; rows identify HS-24W and P2RL/P2WL, not exact HS-24WR/P2RLED. Both requested pairings remain Unknown; counts 27/68 are not transferred. |
| Potter installation manual `550-0593`, issue `02/01/13`, p. 1 | HS one-light square-room maxima 20 × 20 ft at 15 cd and 28 × 28 ft at 30 cd; wall lens 80–96 in. Non-square, four-light NA and sleeping-area restrictions are explicit blocks. |
| P2RLED placement evidence | Model-specific 15/30 cd room-size coverage remains unresolved; generated placement blocks even if electrical facts resolve. |

Original-byte SHA-256 values and locators are recorded in specification §4.1. Public `5403641_ipa-4000.pdf` returned HTTP 401 during M7. Owner-supplied Rev T metadata in the M3 register was not represented as a fresh M7 inspection.

The 70 mA Studio allowance remains limited to regulated 24 VDC, high-volume Temporal 3, 15 cd, for the documented mechanical or 2400 Hz HS-24WR cases. It remains separate from manufacturer facts, derived comparisons, compatibility and `run.sourceFacts`; no 30 cd allowance is inferred.

## Independent arithmetic review

The four-appliance, 100 ft two-wire radial fixture uses 8 Ω/1000 ft, 24 V supply and 16 V minimum. The loop resistance is independently `2 × 100 × 8 / 1000 = 1.6 Ω`.

| Configuration | Current | Drop | End voltage | Margin |
|---|---:|---:|---:|---:|
| HS 15 cd derived | 280 mA | 0.448 V | 23.552 V | 7.552 V |
| HS 30 cd derived | 344 mA | 0.5504 V | 23.4496 V | 7.4496 V |
| P2RLED 15 cd published basis | 140 mA | 0.224 V | 23.776 V | 7.776 V |
| P2RLED 30 cd published basis | 152 mA | 0.2432 V | 23.7568 V | 7.7568 V |

The evidence reviewer independently confirmed every formula and literal result. These are arithmetic checks only, not compatibility, design adequacy or professional approval.

## Parallel written-specification reviews

The owner explicitly authorized parallel agents. The same three read-only explorers that studied architecture, UX and official evidence reviewed the written specification; no agent edited files or ran application tests.

### Architecture/server review

Initial findings: six-key settings alone omitted volume/selector conditions; generated devices lacked route assignment; selected-only load could omit unselected route members; placement-linked configuration changes could leave stale decisions; wizard run creation lacked a complete contract; random IDs/timestamps and binary-fraction coordinates needed a valid structural-validation boundary; derived/allowance values lacked applied-fact provenance; lost responses could not guarantee no write; setting groups lacked package identity; and optional-fact acceptance needed clarification.

Corrections: versioned catalog configuration records with six settings plus strict supplemental conditions; explicit existing NAC route and sealed membership; separate selected subtotal versus full-route load; placement-linked reconfiguration blocks and cross-workflow staleness; no wizard-created run (save/reopen recalculates from persisted inputs); caller-proposed UUID/timestamp validation plus full structural project equality; derived/allowance display-only provenance; acceptance ledger/reconciliation; package/configuration-bound setting groups; and absent-optional versus malformed-fact behavior.

Follow-up findings led to the same acceptance ID for both wizard paths and a project-scoped ledger with pending/committed/rejected/retryable/absent semantics, conflicting-payload rejection and identical same-ID-only retry. Final architecture review reported **clear for written-spec owner approval**.

### Wizard/persistence/replay review

Initial findings additionally required authoritative target-family validation, algorithm-version dispatch for legacy M6 versus new decisions, sealed resolved-configuration replay evidence, Simple-mode access to citations/arithmetic/synthetic labels, and fuller browser coverage.

Corrections include server-side kind/route checks; version-1 legacy replay versus version-2 configuration-bound decisions; embedded sealed resolved-configuration snapshots; explicit Simple evidence visibility; and browser cases for full routes, route errors, property preservation, pending mutual exclusion, lost responses, legacy replay, overlay settings and synthetic persistence.

The final workflow follow-up required interrupted recovery for durable pending entries. The specification now requires startup reconciliation before new wizard writes: matching commit → committed; no live executor and no commit after restart → retryable with same-ID deduplicated retry; ambiguous state → blocked. Final review reported **clear for owner written-spec approval**.

### Official-evidence/arithmetic review

Initial findings required HS non-square/four-light/sleeping restrictions; IPA shared-supply and strobe-only sync limits; HS/P2RLED unit/range/model/selector conditions; and separation of transcribed values from checked facts. The disclaimer now denies voltage suitability for any appliance/circuit rather than using ambiguous universal wording.

A follow-up separated checked-fact gates (independent source comparison/publication) from enabled-real-selection gates (additional G3/G4), removing circular gate wording. All source identities, ratings, compatibility states, allowance scope and arithmetic were otherwise confirmed. Final evidence review reported **clear for owner written-spec approval**.

## Parallel implementation-planning reviews

Following explicit written-specification approval, the same three owner-authorized read-only tracks prepared implementation-planning briefs. No planning agent edited files or ran application tests.

- **Resolver/server:** configuration and fixture contracts, exact group resolution, selection/run currentness, full-route adapter, deterministic existing/combined builders, durable ledger, API transaction and client recovery.
- **Wizard/persistence/replay:** shared wizard steps, deterministic ID staging order, v1/v2 replay modes, Simple/Advanced evidence, selected-versus-route arithmetic and the 14 Chromium demonstrations.
- **Official evidence/arithmetic:** exact source identities and limitations, inspection-only real packages, synthetic fixtures, independent arithmetic literals, placement restrictions and owner acceptance evidence.

Main-agent integration produced `docs/superpowers/plans/2026-12-18-m7-manufacturer-catalog.md` with 13 red-first tasks. Review corrected three planning inconsistencies against the approved specification: interrupted pending entries use committed/retryable/integrity-blocked recovery rather than blanket terminal rejection; v2 types omit the v1 algorithm literal before adding version 2; known rejected attempts permit explicit identical same-ID retry or a changed new-ID draft. `ResolvedPanelEvidence` was added to type the separate per-NAC/shared-supply evaluation. The false planning-track report that startup recovery was absent was checked against approved §§8.2–8.3 and not propagated.

The plan's self-review maps every specification section and acceptance criterion, confirms existing test paths, and records interface/type consistency. At that historical planning checkpoint, implementation remained gated on separate explicit owner plan approval; that approval was subsequently given as recorded above.

## Verification boundary

The inherited M7 clean baseline remains: 83 packages, zero vulnerabilities; TypeScript/build/assets passed; Node 246/248 with only the two known local `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs`; Chromium 79/79 with zero skips. See `artifacts/diagnostics/m7-baseline.log`, `m7-baseline-e2e.log` and `m7-version-checkpoint.log`.

The design checkpoint ran documentation/status/diff verification only. `npm run status`, `npm run status -- --check` and `git diff --check` passed; the command record is `artifacts/diagnostics/m7-spec-status.log`. The plan checkpoint repeated status generation/check and diff validation and passed repository tests 5/5; its command record is `artifacts/diagnostics/m7-plan-status.log`. These do not claim implementation behavior, owner acceptance, real-equipment enablement, engineering approval, merge, release or installation.

Historical next action at the design checkpoint: obtain explicit owner approval of the written test-first implementation plan for subagent-driven execution. That approval and Tasks 1–12 are now complete; the current next actions are hosted/recovery verification and the pending owner acceptance in `evidence/manufacturer.md`.
