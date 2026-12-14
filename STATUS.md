# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 149
- In progress — 63
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [574a2e4](https://github.com/ccss5565/fire-alarm-design-studio/commit/574a2e47cdecf353ef19e626c2db8d1e2d824d2e). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49176954948](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49176954948) | 5063b45 (Earlier or different build) | 2026-12-13 23:14:14 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49176949406](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49176949406) | 5063b45 (Earlier or different build) | 2026-12-13 23:13:28 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

Pre-M3 clean baseline on verified main checkpoint 574a2e47cdecf353ef19e626c2db8d1e2d824d2e: npm ci --ignore-scripts installed 83 packages with zero reported vulnerabilities; TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios passed with zero failures or skips. The 0.4.0 design checkpoint adds the source-first M3 specification and aligned version/continuity records only; its verification passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The source-first direction is approved; the written specification and subsequent implementation plan require separate owner approvals. No catalog/rules behavior, project-store migration, engineering approval, owner-PC installation, merge or release is implemented or claimed. Earlier PRs 4 and 5 are merged into main; independent review and aggregate release gates remain open.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.4.0 M3 source-first specification on dev/0.4.0-incomplete, based on verified main checkpoint 574a2e4. The source-first direction is owner approved; the written specification at docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md awaits owner review. Application 0.4.0, specification 0.1.0, project schema 1. Design and metadata only; no M3 implementation or migration.

**Next** - After written-specification approval, create the detailed TDD implementation plan and authoritative-source checklist. Obtain separate plan approval before implementing source/fact contracts, exact compatibility, immutable revisions, project snapshots, bounded electrical rules and offline archive/upgrade behavior.

**Verification** - The pre-branch clean baseline installed 83 packages with zero reported vulnerabilities and passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The design checkpoint also passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. This does not verify unimplemented M3 behavior or provide engineering approval.

**Review gates** - PRs 4 and 5 are merged into main. Their independent reviews and the aggregate M2, security, professional-engineering, separate-office-workstation and release gates remain open. Owner acceptance of earlier fixes does not close those gates.

**Blockers** - Written M3 specification and subsequent implementation plan require separate owner approvals. Exact manufacturer sources, lawful code access and professional mappings remain gated. Preserve every profile and installation. No project-store migration, owner-PC installation, merge or release.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
