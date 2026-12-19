# Development status

Application 0.9.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 141
- In progress — 71
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [ab77788](https://github.com/ccss5565/fire-alarm-design-studio/commit/ab77788). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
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

0.9.0 M6 spatial device placement implementation complete on dev/0.9.0-incomplete above remote-matched implementation head ab77788f41ac3bbb59cce2b90636e7edd6e9867d. All seven tasks of the owner-approved plan docs/superpowers/plans/2026-12-17-m6-spatial-device-placement.md (including spec Amendment 1: ceiling-mount strobes, low-frequency sleeping-area rule) executed inline, test-first, without subagents: per-operation placement definitions (five operations); family strategies (heat grid, wall/ceiling strobe coverage from catalog-documented coverage.visibleAreaSqFt facts, pull-station Door-adjacency) with generalized proposal/decision schemas and the generatePlacement dispatcher; per-family acceptance and server validation with catalog-pin digest verification; the family-aware placement UI (family chooser, mounting-labeled model picker, Sleeping area attestation); toggleable per-family coverage overlays with gaps, legend and print inclusion; and six edge/failure browser scenarios that exposed and fixed three production defects (missing sleeping-area finding, read-only toolbar gate, float-coordinate modified-accept rejection in server validation). Local verification under Node 24.19.0 passed TypeScript, production build, 244/247 Node tests (all 3 failures are the recorded environmental cases: 2x spawnSync pwsh ENOENT in tests/office.test.mjs, 1x System.Windows.Forms.Clipboard.GetText in tests/launcher.test.mjs), 78/78 Chromium scenarios with zero skips, status regeneration/check and git diff --check; logs artifacts/diagnostics/spatial-local.log and spatial-e2e.log. See evidence/spatial.md for the red/green record, deviations and the completed owner synthetic acceptance checklist (7/7 accepted). Hosted Windows verification and fresh-clone recovery passed at the implementation handoff head; hosted Windows verification on the final acceptance-documentation head remains pending. Earlier verified state: 0.7.0 M5 existing-system survey implementation complete on dev/0.7.0-incomplete (229/231 Node, 68/68 Chromium; artifacts/diagnostics/survey-marking-gate.log; evidence/survey.md), owner synthetic acceptance 7/7 accepted. Owner synthetic acceptance is complete (evidence/spatial.md, 7/7); the owner approved the milestone merge and exact-merged-candidate hosted verification remains pending per ADR 006; the independent software/security review happens once on the release candidate. No merge, release, migration, installation, real-equipment enablement, or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.9.0 M6 spatial device placement implementation and owner synthetic acceptance are complete (7/7) on `dev/0.9.0-incomplete` in isolated worktree `artifacts/worktrees/spatial-0.9.0`. All seven plan tasks executed inline, test-first, without subagents; the revised seven-item owner checklist is accepted in `evidence/spatial.md`. Application/source specification/project schema are 0.9.0/0.1.0/1; no migration. Draft PR #13 is open. The 0.7.0 milestone is merged into main; all prior version branches retained, and 0.8.0 stays reserved by the shelved pathway-reuse branch.

**Next** - The owner approved merging draft PR #13 on December 18, 2026. `origin/main` at `bcfbde7` is merged into the candidate with documentation conflicts resolved; local verification passed TypeScript, production build, Node 246/248 (2 recorded environmental cases) and Chromium 79/79. Confirm hosted Windows verification on the exact merged candidate, then merge with a merge commit and retain the branch. M7 manufacturer-data work follows the milestone merge. The independent software/security review happens once on the release candidate. No release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - Latest 0.9.0 documentation-checkpoint verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 246/248 Node tests (only the 2 recorded `spawnSync pwsh ENOENT` environmental cases), 79/79 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; log `artifacts/diagnostics/roadmap-docs-verify.log`. Implementation verification and fresh-clone recovery are recorded in `evidence/spatial.md` and `evidence/recovery.md`; hosted Windows passed at the implementation handoff head and remains to be confirmed at the final acceptance-documentation head. Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
