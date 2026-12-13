# Development status

Application 0.3.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [c8b052e](https://github.com/ccss5565/fire-alarm-design-studio/commit/c8b052e1660d81217ad76481b81b11af87000508). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49147495324](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147495324) | c8b052e (Recorded checkpoint) | 2026-12-13 18:36:59 | PR (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |
| [Run 49147490838](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147490838) | c8b052e (Recorded checkpoint) | 2026-12-13 18:36:38 | Push (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |

M2 local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. Hosted push 49147490838 and PR 49147495324 each passed 44 Node, 20 Edge and 16 retention cases plus packaged and installer verification, with zero failures or skips. Independent and professional engineering review remain pending. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M2 development implemented and hosted-verified at c8b052e. Local verification passed TypeScript, 44 Node tests, build and 20 Chromium scenarios. Hosted push 49147490838 and PR 49147495324 each passed 44 Node, 20 Edge and 16 retention cases plus packaged/installer checks, with zero failures or skips. FAS-034 through 037 and 114 remain Awaiting verification.

**Next** - Obtain independent review and record its evidence before changing any requirement to Verified or merging draft PR 2.

**Blockers** - Private draft PRs 1 and 2 stay open and unmerged. Bounded DXF support, evidence-assisted identification and raster differences require explicit review. Keep the separate office test, professional engineering approval and release pending.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
