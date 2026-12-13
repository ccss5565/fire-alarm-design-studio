# Development status

Application 0.3.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [a9e746a](https://github.com/ccss5565/fire-alarm-design-studio/commit/a9e746a24b0f94fd1e0a2d06eff90a66912db935). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49130349650](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130349650) | 27b596d (Earlier or different build) | 2026-12-13 15:55:04 | PR (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |
| [Run 49130343951](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49130343951) | 27b596d (Earlier or different build) | 2026-12-13 15:55:37 | Push (33 Node, 14 Edge, 16 retention) | 63 | 0 | 0 | 0 |

M2 local verification passed TypeScript, 44 Node tests, production build and 20 Chromium scenarios with zero failures or skips. Clean npm ci installed 53 packages with zero reported vulnerabilities. Hosted Windows checks and independent review remain pending. Project schema remains 1 with no migration, installation, merge, release or professional engineering approval.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M2 development implemented through a9e746a: import and offline identification, calibrated floor geometry, revised-plan comparison and unverified-draft printing. Full local verification passed TypeScript, 44 Node tests, build and 20 Chromium scenarios with zero failures or skips. FAS-034 through 037 and 114 remain Awaiting verification.

**Next** - Inspect hosted Windows checks and obtain independent review. Record hosted and independent evidence before changing any requirement to Verified.

**Blockers** - Private draft PR 1 stays open and unmerged. Bounded DXF support, evidence-assisted identification and raster differences require explicit review. Keep the separate office test, professional engineering approval and release pending.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
