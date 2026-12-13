# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [ffef781](https://github.com/ccss5565/fire-alarm-design-studio/commit/ffef781e4ee58eb3cb74bd15fcfcb0f2afc6830b). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49147495324](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147495324) | c8b052e (Earlier or different build) | 2026-12-13 18:36:59 | PR (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |
| [Run 49147490838](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147490838) | c8b052e (Earlier or different build) | 2026-12-13 18:36:38 | Push (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |

M2 local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. Hosted push 49147490838 and PR 49147495324 each passed 44 Node, 20 Edge and 16 retention cases plus packaged and installer verification, with zero failures or skips. Independent and professional engineering review remain pending. Schema remains 1 with no migration, owner-PC installation, merge or release. 0.3.1 NEXT-07 setup-code clipboard issue is logged; no fix or interactive verification is claimed yet.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-07 issue logged on dev/0.3.1-incomplete at parent ffef781. The one-time setup code is not selectable or copyable in the Windows launcher. No fix is claimed by the issue-log checkpoint.

**Next** - Add a selectable read-only code field and Copy setup code action; test button and keyboard copy/paste into fresh setup, incorrect-code rejection and interactive Windows behavior. Use a separate 0.3.1 draft PR.

**Blockers** - No owner-PC installation, merge or release. Preserve draft PRs 1 and 2. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
