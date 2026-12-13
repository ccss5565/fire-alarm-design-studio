# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [698250a](https://github.com/ccss5565/fire-alarm-design-studio/commit/698250ab118e8e7614156ca8cc186851f70f5bba). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49171012804](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49171012804) | 13b63dd (Earlier or different build) | 2026-12-13 22:17:47 | PR (48 Node, 21 Edge, 16 retention) | 85 | 0 | 0 | 0 |
| [Run 49171008207](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49171008207) | 13b63dd (Earlier or different build) | 2026-12-13 22:17:33 | Push (48 Node, 21 Edge, 16 retention) | 85 | 0 | 0 | 0 |

0.3.1 NEXT-10 clean local verification passed TypeScript, all 50 Node tests including the synthetic native launcher shutdown harness, production build and all 21 Chromium scenarios with zero failures or skips. Clean npm ci installed 83 packages with zero reported vulnerabilities. The Windows development bundle artifacts/Studio-xSCHdk passed packaged startup, static assets, orderly shutdown and persisted-project checks; Studio.exe SHA-256 is 9de59a7f62d3e0cca507461a54d17d4f9d58afcfb9043049a7dbf1288241b047. The original delayed-event and missing-Run-section regressions failed before their respective implementations. The installer now supplies one default-on interactive finish-page launch option and suppresses automatic launch during silent setup. NEXT-10 is Implemented; awaiting interactive verification, not Verified. Hosted Windows checks, hash-verified installer delivery and hands-on acceptance remain pending. NEXT-07, NEXT-08 and NEXT-09 remain Verified through prior owner acceptance. No secrets, codes, screenshots, clipboard captures, recovery material or account databases were retained. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability are Verified on dev/0.3.1-incomplete. Local and hosted automated checks passed, and the owner reported Pass for interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery on December 13, 2026. No secrets or recovery material were retained in evidence.

**NEXT-07** - Verified on December 13, 2026. The owner confirmed the Windows clipboard checklist after native, local and hosted automated checks passed. No codes, clipboard captures, credentials, screenshots or account databases were retained.

**NEXT-10** - Implemented; awaiting interactive verification. The synthetic original-event reproduction failed for the stale waiting message before the launcher correction. Both launcher tests, both installer tests and TypeScript now pass. The installer offers a default-on finish-page launch checkbox and suppresses launch during silent setup.

**Next** - Push the verified NEXT-10 checkpoint, inspect hosted push/PR logs and deliver the hash-verified unsigned installer. Clean local verification passed TypeScript, 50 Node tests, production build and 21 Chromium scenarios; the development bundle passed startup, orderly shutdown and persistence. Then obtain owner Pass/Fail results for the installer checkbox default, selected launch, cleared opt-out, delayed close, canceled close and normal restart with project persistence. Use existing draft PR 4 and keep it unmerged.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. NEXT-10 hosted verification and interactive acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
