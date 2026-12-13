# Development status

Application 0.2.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 166
- In progress — 51
- Awaiting verification — 1
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [1e41fd2](https://github.com/ccss5565/fire-alarm-design-studio/commit/1e41fd21e3d3c823bf731928302263f5ecf50acb). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49130349650](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130349650) | 27b596d (Earlier or different build) | 2026-12-13 15:55:04 | PR (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |
| [Run 49130343951](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130343951) | 27b596d (Earlier or different build) | 2026-12-13 15:55:37 | Push (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |

Milestone promotion on 1e41fd21e3d3c823bf731928302263f5ecf50acb, December 13, 2026. FAS-098, 311 and 325. Merge each completed milestone into main and retain all previous version branches. M1 candidate is PR 3. M2 remains separate on dev/0.3.0-incomplete. Local 0.2.0 checks passed 34 Node and 14 Chromium tests. See [version history](evidence/version-branches.md).

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M1 development complete on dev/0.2.0-incomplete. Create a separate branch for every new application version. GitHub Free with manual review is the owner-approved workflow (ADR 005). Keep the repository private.

**Next** - Confirm the M1 merge via PR 3. Continue M2 on its own 0.3.0 branch. Reconcile with main before its review. Keep the separate office workstation test pending for release.

**Blockers** — No M2 dependency on a paid plan. The second workstation remains pending for release. See [recovery evidence](evidence/recovery.md). Separate qualified engineering, licensing, security and owner reviews remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
