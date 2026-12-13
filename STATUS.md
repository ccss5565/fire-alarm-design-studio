# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [f48d2e8](https://github.com/ccss5565/fire-alarm-design-studio/commit/f48d2e871fd1d08b36b5651f050b5e7c1343b41e). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49163583587](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49163583587) | b4aa303 (Earlier or different build) | 2026-12-13 21:08:30 | PR (47 Node, 21 Edge, 16 retention) | 84 | 0 | 0 | 0 |
| [Run 49163578019](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49163578019) | b4aa303 (Earlier or different build) | 2026-12-13 21:08:20 | Push (47 Node, 21 Edge, 16 retention) | 84 | 0 | 0 | 0 |

0.3.1 NEXT-07 clean local verification passed TypeScript, 48 Node tests including the synthetic STA launcher clipboard harness, production build and all 21 Chromium scenarios with zero failures or skips. The unsigned development bundle passed packaged startup, orderly shutdown and persistence checks; Studio.exe SHA-256 is 3899760a505b0050cb4a09cd69e06ea85bba8282c5b4cf9258c126fb70b48a60. NEXT-07 is Implemented; awaiting interactive verification, not Verified. Hosted and hands-on Windows clipboard acceptance remain pending. 0.3.1 NEXT-08/09 clean local verification passed TypeScript, 47 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. Hosted push 49163578019 and PR 49163583587 each passed 47 Node tests, 21 Edge scenarios and all 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The downloaded unsigned installer matches the job and sidecar SHA-256 281A87FA7CD45A39B1D4AAAA54C10344A7199DD9FC797CE93D7B9F3708452AB3. Owner interactive acceptance on December 13, 2026 passed interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery. NEXT-08 and NEXT-09 are Verified. No secrets or recovery material were retained in evidence. NEXT-07 and NEXT-10 remain separate tasks. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability are Verified on dev/0.3.1-incomplete. Local and hosted automated checks passed, and the owner reported Pass for interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery on December 13, 2026. No secrets or recovery material were retained in evidence.

**NEXT-07** - Selectable read-only setup-code presentation, accessible Copy setup code, non-secret confirmation and secure clearing are implemented. The native launcher regression, all 48 Node tests and 21 Chromium scenarios passed. NEXT-07 is Implemented; awaiting interactive verification, not Verified.

**Next** - Confirm the private checkpoint and hosted Windows installer, then obtain NEXT-07 interactive mouse/keyboard copy, browser paste, successful and incorrect setup-code, confirmation and post-enrollment clearing acceptance. Implement NEXT-10 accurate launcher shutdown state separately with focused regression coverage and interactive Windows acceptance. Use the existing 0.3.1 draft PR 4 and keep each issue's verification distinct.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. NEXT-07 hosted/interactive acceptance and NEXT-10 implementation/interactive acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
