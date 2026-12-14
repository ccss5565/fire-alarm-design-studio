# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [eabef4b](https://github.com/ccss5565/fire-alarm-design-studio/commit/eabef4bf538d419f0b54679cac63944973643bcc). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

M3 Task 14 is in progress from remote-matched eabef4b. The clean pre-edit baseline with Node 24.19.0 and PowerShell 7.5.4 passed TypeScript, production build, all 148 Node tests and all 33 Chromium scenarios with zero failures or skips; npm ci reported zero vulnerabilities. Task 13 is closed under Josh’s owner decision, with real-equipment acceptance field-only and not performed. Final candidate, packaged-backend, catalog-retention, Windows installer and hosted evidence remain pending.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed.

**Next** - M3 Task 14 Step 1 is complete. Extend packaged replay and independent catalog retention, then run fresh-checkout verification, Windows packaging and disposable installer checks in docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md. Keep draft PR #6 unmerged. Preserve synthetic calculation, compatibility, export, restore and offline replay tests.

**Verification** - The pre-edit baseline at eabef4b passed TypeScript, production build, all 148 Node tests and all 33 Chromium scenarios with zero failures or skips. Final candidate and Windows evidence remain pending in Task 14.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
