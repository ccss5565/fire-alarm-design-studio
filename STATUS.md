# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [f977743](https://github.com/ccss5565/fire-alarm-design-studio/commit/f977743ade60840ced95e04e8de85cc2c720e19d). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

The M4 specification-approval baseline passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. The owner approved the written specification on December 15, 2026 and the separate implementation plan passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips. Implementation-plan approval, hosted M4 verification, implementation and all review gates remain separate. See evidence/m4.md and the retained M3 evidence.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The M4 written specification is owner-approved and its separate test-first implementation plan is complete at `docs/superpowers/plans/2026-12-15-m4-smoke-placement.md`. Continue on `dev/0.5.0-incomplete` above remote-matched approval checkpoint `f977743ade60840ced95e04e8de85cc2c720e19d`; draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. Documentation/version metadata only; no placement implementation or migration.

**Next** - Obtain explicit owner approval of the implementation plan, then execute its eight tasks inline and test-first beginning with independent fixtures and explicit Room confirmation. Preserve all deferred M4 routing/circuit/optimization scope. Retain the merged M3 history and `dev/0.4.0-incomplete`; do not retarget its PR.

**Verification** - Both clean M4 base `b2fae59` and the design-checkpoint source passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. The earlier Node 24.21.0 Argon2 and missing-`pwsh` failures were environmental. Hosted M4 verification has not run; hosted M3 evidence and all separate M3 review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
