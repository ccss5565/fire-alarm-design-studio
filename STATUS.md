# Development status

Application 0.6.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [4fab9c4](https://github.com/ccss5565/fire-alarm-design-studio/commit/4fab9c4339c82d705c88effcf2c431b46a365eb1). Newer work needs separate verification.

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

0.6.0 catalog-first equipment-review specification reviewed and corrected on dev/0.6.0-incomplete above remote-matched M4 base 4fab9c4339c82d705c88effcf2c431b46a365eb1. Independent review verified all code references, the currentRunBasis latest-selection gap, the flat RunContext.settings limitation, the acceptPlacement/acceptUpgrade transaction contrast, and all battery fixture arithmetic; the §12.2 supply fixture was corrected to the deterministic engine composition (264/1,536 mA; deselected 194/1,606 mA; explicit worksheet other = 0 mA). The corrected written specification awaits owner approval; implementation planning/implementation remain separately gated. Review-session re-verification at remote-matched bfffd3c under Node 24.19.0 passed TypeScript, production build, 198/200 Node tests and 47/47 Chromium scenarios; both Node failures are the recorded spawnSync pwsh ENOENT environmental limitation in tests/office.test.mjs; log artifacts/diagnostics/spec-review-baseline.log. No proposed Equipment behavior, requirement, real candidate, or acceptance gate is newly Verified. See docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md and evidence/equipment-design.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.6.0 catalog-first equipment-review specification reviewed and corrected on distinct `dev/0.6.0-incomplete`, based on remote-matched `4fab9c4339c82d705c88effcf2c431b46a365eb1`. Written specification: `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md`. The §12.2 supply fixture now matches the deterministic engine (264/1,536 mA; deselected 194/1,606 mA; explicit worksheet other = 0). The corrected written specification awaits owner approval. Application/source specification/project schema are 0.6.0/0.1.0/1. PR #7 and `dev/0.5.0-incomplete` remain untouched. No migration or implementation.

**Next** - Obtain explicit owner approval of the corrected written specification. Then prepare and separately approve a test-first implementation plan before any production/test implementation. Preserve synthetic-only evidence, disabled real candidates, atomic Apply, complete provenance, no-write cancellation/failure, and all deferred placement/routing/optimization scope. Existing M3/M4 acceptance and independent review gates remain separate.

**Verification** - Clean pre-edit baseline installed 83 packages with zero vulnerabilities and passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, status check and diff check under Node 24.19.0/PowerShell 7.5.4; log `artifacts/diagnostics/equipment-design-baseline.log`. Final design-checkpoint verification passed the same checks and totals; log `artifacts/diagnostics/equipment-design-checkpoint.log`. Review-session re-verification at remote-matched `bfffd3c` under Node 24.19.0 passed TypeScript, build, 198/200 Node tests and 47/47 Chromium; the 2 failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs` (log `artifacts/diagnostics/spec-review-baseline.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Private remote checkpoint and draft PR are pending. These are inherited-application results, not evidence that Equipment exists or that any requirement is newly Verified.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
