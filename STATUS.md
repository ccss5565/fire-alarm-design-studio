# Development status

Application 0.4.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 147
- In progress — 65
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [170f845](https://github.com/ccss5565/fire-alarm-design-studio/commit/170f845d6f4f19155b88c83945ff9cea0d0bbbc1). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

0.4.1 Tasks 1–3 are implemented and locally verified. Task 3 red passed 19/22 with three expected absent-result failures while digest and sealed replay checks passed. Its first green run passed 37/38; one planned doubled-resistance expectation was corrected to independently derived 22.8/22.3/21.1 V without changing production arithmetic. Focused green passed 38/38 plus TypeScript, and full verification passed TypeScript, production build, 162/162 Node tests and 34/34 Chromium scenarios with zero failures/skips. Shared NAC results preserve legacy totals/issues, older-project compatibility and sealed scalar replay; no derived rows persist. Task 3 private checkpoint and Task 4 UI are next. Hosted/fresh-clone verification and owner/independent acceptance remain pending. M4 is preserved. See evidence/m3-device-voltage-breakdown.md and artifacts/diagnostics/.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The 0.4.1 M3 addendum is executing its owner-approved plan in `artifacts/worktrees/m3-0.4.1` on `dev/0.4.1-incomplete`; application/specification/schema are 0.4.1/0.1.0/1 and separate draft PR #8 remains open/unmerged against `main`. Task 1 additive inputs/persistence, Task 2's pure Decimal operation and Task 3's shared `DeviceVoltageResult` are implemented. Every NAC now exposes an explicit result, older unconfigured NACs expose zero rows, SLCs expose null, and derived rows are not persisted. The UI remains pending.

**Next** - Privately checkpoint Task 3, then execute Task 4's selector, path editor and inspection table red-first. Fully verify and review the patch before any M4 implementation. Preserve M4 branch `dev/0.5.0-incomplete` at `84a4b26d9a6b77b58cbfd4951da9d90d4ac8982b`, its existing specification and draft PR #7 unchanged.

**Verification** - Task 3 red passed 19/22 with three expected absent-result failures. The first green passed 37/38 and exposed an arithmetically inconsistent planned conductor-resistance expectation; the test now uses independently derived 22.8/22.3/21.1 V and production arithmetic is unchanged. Final focused verification passed 38/38 plus TypeScript. Complete verification passed TypeScript, production build, 162/162 Node tests and 34/34 Chromium scenarios with zero failures/skips. See `evidence/m3-device-voltage-breakdown.md` and `artifacts/diagnostics/`; hosted, fresh-clone, owner and independent acceptance remain separate.

**Review gates** - Written-specification and implementation-plan reviews are approved. Task-level red/green evidence, complete local/hosted Windows verification, owner interactive acceptance, independent software/security/professional review, office/field acceptance and release remain separate. M4 supplies ordered segment IDs/lengths and shared-segment cable occupancy later; M5 tracks affected devices/segments/circuits and old/new assignments; M6 consumes the shared records for reports, wire-pull sheets and affected-sheet reissue lists. None of those later behaviors is implemented here. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
