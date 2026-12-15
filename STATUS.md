# Development status

Application 0.4.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 147
- In progress — 65
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [9f37bcc](https://github.com/ccss5565/fire-alarm-design-studio/commit/9f37bcc3b51501ec797f3b4bf4bca61662de0de2). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

0.4.1 Tasks 1–4 are implemented and locally verified. Task 4 red failed both new browser workflows for absent controls/rows; focused green passed TypeScript, production build and 4/4 new-plus-legacy worksheet scenarios. Full verification passed TypeScript, production build, 162/162 Node tests and 36/36 Chromium scenarios with zero failures/skips. The selector, explicit ordered path editor and shared-result table preserve stable segment identity, Apply/reload persistence, read-only inspection, exact comparisons, older projects, aggregate totals/issues and sealed scalar replay; no derived rows persist. Task 4 is privately checkpointed at remote-matched 9f37bcc3b51501ec797f3b4bf4bca61662de0de2. Final local verification again passed TypeScript, production build, 162/162 Node and 36/36 Chromium scenarios with zero failures/skips; status/diff checks passed. Exact-SHA hosted/fresh-clone verification is next, and owner and independent acceptance remain pending. M4 is preserved. See evidence/m3-device-voltage-breakdown.md and artifacts/diagnostics/.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The 0.4.1 M3 addendum is executing its owner-approved plan in `artifacts/worktrees/m3-0.4.1` on `dev/0.4.1-incomplete`; application/specification/schema are 0.4.1/0.1.0/1 and separate draft PR #8 remains open/unmerged against `main`. Tasks 1–4 are implemented and locally verified. The NAC selector, explicit ordered path editor and shared-result inspection table now expose exact device/segment rows and findings while preserving older projects, aggregate results and sealed scalar replay. Derived rows are not persisted.

**Next** - Task 4 is privately checkpointed at remote-matched `9f37bcc3b51501ec797f3b4bf4bca61662de0de2`; final local verification passed 162/162 Node and 36/36 Chromium scenarios. Commit/push the documentation candidate, then execute exact-SHA hosted Windows checks, fresh-clone recovery and separate owner synthetic interactive acceptance. Fully verify and review the patch before any M4 implementation. Preserve M4 branch `dev/0.5.0-incomplete` at `84a4b26d9a6b77b58cbfd4951da9d90d4ac8982b`, its existing specification and draft PR #7 unchanged.

**Verification** - Task 4 red failed both new browser workflows for absent controls/rows. Final focused verification passed TypeScript, production build and 4/4 new-plus-legacy worksheet scenarios. Complete verification passed TypeScript, production build, 162/162 Node tests and 36/36 Chromium scenarios with zero failures/skips. Browser coverage includes path creation, reorder identity, Apply/reload persistence, read-only and 390 px layouts, exact-zero/tiny-negative margins, missing provenance, unsupported topology and reassignment. See `evidence/m3-device-voltage-breakdown.md` and `artifacts/diagnostics/`; hosted, fresh-clone, owner and independent acceptance remain separate.

**Review gates** - Written-specification and implementation-plan reviews are approved. Task-level red/green evidence, complete local/hosted Windows verification, owner interactive acceptance, independent software/security/professional review, office/field acceptance and release remain separate. M4 supplies ordered segment IDs/lengths and shared-segment cable occupancy later; M5 tracks affected devices/segments/circuits and old/new assignments; M6 consumes the shared records for reports, wire-pull sheets and affected-sheet reissue lists. None of those later behaviors is implemented here. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
