# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [13b63dd](https://github.com/ccss5565/fire-alarm-design-studio/commit/13b63ddb52bc0fc83c8fbe891ed72804de05139b). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49171012804](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49171012804) | 13b63dd (Recorded checkpoint) | 2026-12-13 22:17:47 | PR (48 Node, 21 Edge, 16 retention) | 85 | 0 | 0 | 0 |
| [Run 49171008207](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49171008207) | 13b63dd (Recorded checkpoint) | 2026-12-13 22:17:33 | Push (48 Node, 21 Edge, 16 retention) | 85 | 0 | 0 | 0 |

0.3.1 NEXT-07 clean local verification passed TypeScript, 48 Node tests including the synthetic STA launcher clipboard harness, production build and all 21 Chromium scenarios with zero failures or skips. Fresh hosted push run 49171008207 and PR run 49171012804 each passed all 48 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged startup/persistence and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The enrollment and history scenarios that failed in the preceding PR run both passed. The downloaded unsigned owner-test installer artifacts/0.3.1-501496f/Studio-0.3.1-unsigned-dev-x64.exe matches its sidecar and hosted SHA-256 29E3BF72898E8E34B39B83A88753521A19A730AB74DCCF211906884895F2D356; the 13b63dd evidence checkpoint changed documentation only. Owner acceptance on December 13, 2026 confirmed the Windows clipboard checklist was good, so NEXT-07 is now Verified. Only the overall result was recorded; no codes, clipboard captures, credentials, screenshots or account databases were retained. NEXT-08 and NEXT-09 are also Verified through owner acceptance. No secrets or recovery material were retained in evidence. NEXT-10 remains a separate task. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability are Verified on dev/0.3.1-incomplete. Local and hosted automated checks passed, and the owner reported Pass for interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery on December 13, 2026. No secrets or recovery material were retained in evidence.

**NEXT-07** - Verified on December 13, 2026. The owner confirmed the Windows clipboard checklist after native, local and hosted automated checks passed. No codes, clipboard captures, credentials, screenshots or account databases were retained.

**Next** - NEXT-10 design and the owner-requested default-on installer launch checkbox are approved at docs/superpowers/specs/2026-12-13-launcher-shutdown-installer-launch-design.md. Review the written specification, then create and execute a test-first implementation plan for delayed exit, canceled close, normal restart and installer launch behavior, followed by full verification and interactive Windows acceptance. Use the existing 0.3.1 draft PR 4 and keep this issue's verification distinct.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. NEXT-10 implementation/interactive acceptance remains pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
