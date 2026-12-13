# Development status

Application 0.2.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 166
- In progress — 51
- Awaiting verification — 1
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [27b596d](https://github.com/ccss5565/fire-alarm-design-studio/commit/27b596d9361092f61c82e98b4ef5c6b8e34fedf7). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49130349650](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130349650) | 27b596d (Recorded checkpoint) | 2026-12-13 15:55:04 | PR (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |
| [Run 49130343951](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130343951) | 27b596d (Recorded checkpoint) | 2026-12-13 15:55:37 | Push (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |

Windows verified the private 122-file recovery clone and the draft PR on 27b596d. Both jobs passed the installation checks in addition to the counted tests. The earlier interrupted installer run is documented separately. Local Chromium passed. Local Edge startup and direct shell cloning remain unavailable.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M1 development complete. GitHub Free with manual review is the owner-approved workflow (ADR 005). Keep the repository private.

**Next** - M2 is unblocked. Start with manual room and wall tracing on calibrated plans, per-floor editing and save/reopen tests (FAS-034 through 036 and 114). Keep the separate workstation test pending for release acceptance under FAS-225 and 230. Preserve draft PR 1 and the installed 0.1.1 repair.

**Blockers** — No M2 dependency on a paid plan. The second workstation remains pending for release. See [recovery evidence](evidence/recovery.md). Separate qualified engineering, licensing, security and owner reviews remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
