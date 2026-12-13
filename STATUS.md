# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [5e2c738](https://github.com/ccss5565/fire-alarm-design-studio/commit/5e2c7388a9d857f3a426ce38b382c43495cc892c). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49147495324](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147495324) | c8b052e (Earlier or different build) | 2026-12-13 18:36:59 | PR (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |
| [Run 49147490838](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49147490838) | c8b052e (Earlier or different build) | 2026-12-13 18:36:38 | Push (44 Node, 20 Edge, 16 retention) | 80 | 0 | 0 | 0 |

0.3.1 NEXT-08/09 clean local verification passed TypeScript, 47 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. npm ci installed 83 packages and reported zero vulnerabilities. The unsigned Windows development bundle passed packaged startup, orderly shutdown and persistence checks; Studio.exe SHA-256 is f0ba3bc3b0957f631856c7ba6a7207a42e818db4e09015993fe93db7fedf5501. Both issues are Implemented; awaiting interactive verification, not Verified. Hosted installer results and disposable-profile Google/Microsoft enrollment, later sign-in, manual fallback, blocked-cookie and recovery-kit acceptance remain pending. NEXT-07 and NEXT-10 remain separate tasks. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability fixes are implemented on dev/0.3.1-incomplete. Clean local verification passed TypeScript, 47 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The Windows development bundle passed packaged startup, orderly shutdown and persistence checks. Both issues are Implemented; awaiting interactive verification, not Verified.

**Next** - Confirm the private checkpoint and hosted Windows installer results, then complete the approved disposable-profile Google Authenticator and Microsoft Authenticator QR enrollment, later sign-in, manual fallback, blocked-cookie and recovery-kit acceptance checks. Separately implement NEXT-07 selectable/copyable setup code and NEXT-10 accurate launcher shutdown state. Use the existing 0.3.1 draft PR 4 and keep each issue's verification distinct.

**Blockers** - No owner-PC installation, merge or release. Preserve the interrupted synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. Real phone scans and hands-on Windows acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
