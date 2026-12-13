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

**Current** - 0.3.1 NEXT-07 through NEXT-10 are logged on dev/0.3.1-incomplete. The owner approved the NEXT-08/09 design and reviewed written spec. The implementation plan is docs/superpowers/plans/2026-12-13-first-run-cookies-authenticator.md. No behavior fix is claimed by the issue/design/planning checkpoints.

**Next** - Inline Tasks 1–4 are complete: cookie preflight, canonical independent enrollment, resumable UI and local QR enrollment pass 47 Node tests, TypeScript, production build and focused Chromium scenarios. Execute Task 5 full clean verification, Windows bundle, hosted installer and interactive acceptance. Separately implement NEXT-07 selectable/copyable setup code and NEXT-10 accurate launcher shutdown state. Use one 0.3.1 draft PR and keep each issue's verification distinct.

**Blockers** - No owner-PC installation, merge or release. Preserve the interrupted synthetic profile and all existing profiles. Preserve draft PRs 1 and 2. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
