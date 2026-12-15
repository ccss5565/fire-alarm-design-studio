# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [1bba01d](https://github.com/ccss5565/fire-alarm-design-studio/commit/1bba01d1f45d314981e56e70dd8bd2e1917fffe4). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

The owner approved the M4 implementation plan on December 15, 2026. Task 1 complete verification passed 158/158 Node tests and 34/34 Chromium scenarios. Task 2 red failures were observed; focused green verification passed 35/35 placement/catalog/API tests and TypeScript. Complete Task 2 verification passed TypeScript, production build, 169/169 Node tests and 34/34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. Task 2 private checkpoint, hosted M4 verification and all review gates remain separate. See evidence/m4.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner approved the M4 implementation plan. Tasks 1–2 are implemented on `dev/0.5.0-incomplete`: confirmed rectangular Room inputs, additive placement rule packages, exact source/profile/G3/G4 validation, complete catalog lifecycle preservation, authenticated evidence reads, and deterministic same-origin loading. Task 1 is remote-matched at `1bba01d1f45d314981e56e70dd8bd2e1917fffe4`; Task 2 is at its private checkpoint boundary. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Privately checkpoint Task 2, then execute Task 3 deterministic Decimal grid generation and conservative Modify checks test-first. Continue all eight tasks inline without subagents. Preserve deferred M4 routing/circuit/optimization scope and the merged M3 history; do not retarget its PR.

**Verification** - Task 2 red failures were observed for absent schemas/exports, rejected placement draft content, and the missing evidence endpoint; focused green verification passed 35/35 placement/catalog/API tests and TypeScript. Complete verification passed TypeScript, production build, 169/169 Node tests and 34/34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. Hosted M4 checks and separate M3 review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
