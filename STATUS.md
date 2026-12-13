# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [501496f](https://github.com/ccss5565/fire-alarm-design-studio/commit/501496f16a801cbdfc3e6a74f2707d974fa3c7ed). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49169652689](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49169652689) | 501496f (Recorded checkpoint) | 2026-12-13 22:04:39 | PR (48 Node, 21 Edge, 16 retention) | 67 | 2 | 0 | 16 |
| [Run 49169647006](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49169647006) | 501496f (Recorded checkpoint) | 2026-12-13 22:04:40 | Push (48 Node, 21 Edge, 16 retention) | 85 | 0 | 0 | 0 |

0.3.1 NEXT-07 clean local verification passed TypeScript, 48 Node tests including the synthetic STA launcher clipboard harness, production build and all 21 Chromium scenarios with zero failures or skips. The unsigned development bundle passed packaged startup, orderly shutdown and persistence checks; Studio.exe SHA-256 is 3899760a505b0050cb4a09cd69e06ea85bba8282c5b4cf9258c126fb70b48a60. Hosted push 49169647006 passed all 48 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification. The downloaded unsigned installer artifacts/0.3.1-501496f/Studio-0.3.1-unsigned-dev-x64.exe matches its sidecar and hosted SHA-256 29E3BF72898E8E34B39B83A88753521A19A730AB74DCCF211906884895F2D356. PR run 49169652689 passed all 48 Node tests and 19 of 21 Edge scenarios; enrollment failed with route.fetch ECONNREFUSED and history timed out after 25 seconds waiting for a draft response. Its retention, packaging and installer steps did not run. Both scenarios passed locally and in the push job, but no definitive root cause has been established. A fresh PR run and hands-on Windows clipboard acceptance remain required. NEXT-07 is Implemented; awaiting interactive verification, not Verified. 0.3.1 NEXT-08/09 owner acceptance passed interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery. NEXT-08 and NEXT-09 are Verified. No secrets or recovery material were retained in evidence. NEXT-10 remains a separate task. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability are Verified on dev/0.3.1-incomplete. Local and hosted automated checks passed, and the owner reported Pass for interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery on December 13, 2026. No secrets or recovery material were retained in evidence.

**NEXT-07** - Selectable read-only setup-code presentation, accessible Copy setup code, non-secret confirmation and secure clearing are implemented. The native launcher regression, all 48 Node tests and 21 Chromium scenarios passed. NEXT-07 is Implemented; awaiting interactive verification, not Verified.

**Next** - A fresh PR run is required after run 49169652689 passed all 48 Node tests but failed 2 of 21 Edge scenarios; its retention, packaging and installer steps did not run. Push run 49169647006 passed all 85 counted checks and the downloaded installer matches SHA-256 29E3BF72898E8E34B39B83A88753521A19A730AB74DCCF211906884895F2D356. After the fresh hosted runs, obtain NEXT-07 interactive mouse/keyboard copy, browser paste, successful and incorrect setup-code, confirmation and post-enrollment clearing acceptance. Implement NEXT-10 accurate launcher shutdown state separately with focused regression coverage and interactive Windows acceptance. Use the existing 0.3.1 draft PR 4 and keep each issue's verification distinct.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. NEXT-07 hosted/interactive acceptance and NEXT-10 implementation/interactive acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
