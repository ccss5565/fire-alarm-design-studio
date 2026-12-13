# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [b4aa303](https://github.com/ccss5565/fire-alarm-design-studio/commit/b4aa303217227fc6b3221e840c13a0af7bd6a9cc). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49163583587](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49163583587) | b4aa303 (Recorded checkpoint) | 2026-12-13 21:08:30 | PR (47 Node, 21 Edge, 16 retention) | 84 | 0 | 0 | 0 |
| [Run 49163578019](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49163578019) | b4aa303 (Recorded checkpoint) | 2026-12-13 21:08:20 | Push (47 Node, 21 Edge, 16 retention) | 84 | 0 | 0 | 0 |

0.3.1 NEXT-08/09 clean local verification passed TypeScript, 47 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. Hosted push 49163578019 and PR 49163583587 each passed 47 Node tests, 21 Edge scenarios and all 16 retention combinations with zero failures or skips, plus packaged and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The downloaded unsigned installer matches the job and sidecar SHA-256 281A87FA7CD45A39B1D4AAAA54C10344A7199DD9FC797CE93D7B9F3708452AB3. Both issues are Implemented; awaiting interactive verification, not Verified. Disposable-profile Google/Microsoft enrollment, later sign-in, manual fallback, blocked-cookie and recovery-kit acceptance remain pending. NEXT-07 and NEXT-10 remain separate tasks. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability fixes are implemented on dev/0.3.1-incomplete. Local verification and hosted push run 49163578019 and PR run 49163583587 passed 47 Node tests and 21 browser scenarios with zero failures or skips; hosted runs also passed all 16 retention combinations and disposable installer verification. The unsigned installer hash matches its sidecar. Both issues are Implemented; awaiting interactive verification, not Verified.

**Next** - Complete the approved disposable-profile Google Authenticator and Microsoft Authenticator QR enrollment, later sign-in, manual fallback, blocked-cookie and recovery-kit acceptance checks. Resume the interrupted synthetic workspace through normal sign-in without erasing it. Separately implement NEXT-07 selectable/copyable setup code and NEXT-10 accurate launcher shutdown state. Use the existing 0.3.1 draft PR 4 and keep each issue's verification distinct.

**Blockers** - No owner-PC installation, merge or release. Preserve the interrupted synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. Real phone scans and hands-on Windows acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
