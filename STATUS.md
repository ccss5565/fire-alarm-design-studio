# Development status

Application 0.6.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [29a6687](https://github.com/ccss5565/fire-alarm-design-studio/commit/29a6687801ca0e85cadda7e46456eefdf174c29e). Newer work needs separate verification.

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

0.6.0 catalog-first equipment-review implementation complete on dev/0.6.0-incomplete above remote-matched implementation head 787f401cfa53d0fbefccccf126bd6b2e7438ef4b. All eight tasks of the owner-approved plan executed inline, test-first, without subagents: contracts/fixtures, shortlist/settings/fact resolution, deterministic candidate application against the owner-approved §12.2 arithmetic (154/394 mA, 5.13876 Ah required; deselected 144/324 mA, 4.77576 Ah; supply 264/1,536 mA and deselected 194/1,606 mA), additive multi-group settingGroups run context with group-aware staleness and unchanged legacy-run behavior, the server equipment intent with installed-evidence validation, the success-only acceptEquipment transaction, the tabbed Review > Equipment UI, and nine edge/failure browser scenarios. Local verification under Node 24.19.0 passed TypeScript, production build, 213/215 Node tests (both failures are the recorded spawnSync pwsh ENOENT environmental limitation in tests/office.test.mjs), 57/57 Chromium scenarios with zero skips, status regeneration/check and diff check; log artifacts/diagnostics/equipment-implementation-local.log. npm ci was not rerun (shimmed npm bound to a managed Argon2-less Node); the dependency tree is unchanged. See evidence/equipment.md for the red/green record, deviations and the owner synthetic acceptance checklist (all Pending). Hosted Windows push run 49944878711 and PR #9 run 49944884634 succeeded at 29a6687801ca0e85cadda7e46456eefdf174c29e; fresh-clone recovery matched independent GitHub commit/tree IDs (228 tracked files) with the same totals (artifacts/diagnostics/equipment-recovery.log, evidence/recovery.md). Owner synthetic acceptance (evidence/equipment.md checklist, all Pending), independent software/security review and PR #9 merge remain pending gates. No merge, release, migration, real-equipment enablement, or professional approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.6.0 catalog-first equipment-review implementation complete on `dev/0.6.0-incomplete` at remote-matched head `787f401cfa53d0fbefccccf126bd6b2e7438ef4b`. All eight tasks of the owner-approved plan `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` executed inline, red-first, no subagents. Application/source specification/project schema are 0.6.0/0.1.0/1. PR #7 and `dev/0.5.0-incomplete` remain untouched. No migration.

**Next** - Check hosted Windows runs for the pushed head, perform fresh-clone recovery and interrupted/disconnected rehearsals, then record the final handoff. Owner synthetic acceptance (checklist in `evidence/equipment.md`), independent software/security review and a separate 0.6.0 draft PR remain pending gates. Existing M3/M4 acceptance and independent review gates remain separate.

**Verification** - Implementation verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 213/215 Node tests (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 57/57 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; log `artifacts/diagnostics/equipment-implementation-local.log`. `npm ci` was not rerun (shimmed npm bound to a managed Argon2-less Node); dependency tree unchanged. Earlier baselines: clean pre-edit baseline 200/200 Node, 47/47 Chromium (`artifacts/diagnostics/equipment-design-baseline.log`); design-checkpoint verification same totals (`equipment-design-checkpoint.log`); review-session re-verification 198/200 Node, 47/47 Chromium (`spec-review-baseline.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Hosted Windows runs and the 0.6.0 draft PR are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
