# Development status

Application 0.2.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 166
- In progress — 51
- Awaiting verification — 1
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [8b0116f](https://github.com/ccss5565/fire-alarm-design-studio/commit/8b0116f74693ea261996bd5427f3c344da5a62b8). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49130349650](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130349650) | 27b596d (Earlier or different build) | 2026-12-13 15:55:04 | PR (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |
| [Run 49130343951](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130343951) | 27b596d (Earlier or different build) | 2026-12-13 15:55:37 | Push (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |

Version branches on 8b0116f74693ea261996bd5427f3c344da5a62b8, December 13, 2026. FAS-097, 098, 311, 328 and 337. Milestone 1 now has dev/0.2.0-incomplete. Use a separate branch for every version, including patches. The hosted clone follows the push ref and verifies the application version. The matching fixture and patch mismatch test passed locally. See [version evidence](evidence/version-branches.md). The older Windows counts below describe the prior M1 build only.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M1 development complete on dev/0.2.0-incomplete. Create a separate branch for every new application version. GitHub Free with manual review is the owner-approved workflow (ADR 005). Keep the repository private.

**Next** - Continue Milestone 2 only on dev/0.3.0-incomplete. Preserve this 0.2.0 branch and draft PR 1. Check the latest matching remote tip before resuming. Keep the separate workstation test pending for release.

**Blockers** — No M2 dependency on a paid plan. The second workstation remains pending for release. See [recovery evidence](evidence/recovery.md). Separate qualified engineering, licensing, security and owner reviews remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
