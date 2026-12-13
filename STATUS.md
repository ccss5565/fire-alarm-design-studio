# Development status

Application 0.3.1 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 165
- In progress — 47
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [5063b45](https://github.com/ccss5565/fire-alarm-design-studio/commit/5063b45966b369ffa4cec9de0eb0fa7335d33755). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49176954948](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49176954948) | 5063b45 (Recorded checkpoint) | 2026-12-13 23:14:14 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49176949406](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49176949406) | 5063b45 (Recorded checkpoint) | 2026-12-13 23:13:28 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

0.3.1 NEXT-10 clean local verification passed TypeScript, all 50 Node tests including the synthetic native launcher shutdown harness, production build and all 21 Chromium scenarios with zero failures or skips. Hosted push run 49176949406 and PR run 49176954948 each passed all 50 Node tests, 21 Edge scenarios and 16 retention combinations with zero failures or skips, plus packaged startup/persistence and disposable installer verification covering both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall. The selected unsigned installer artifacts/0.3.1-5063b45/Studio-0.3.1-unsigned-dev-x64.exe matches the job log, its sidecar and two independent local SHA-256 calculations: F19202148C6E59263E993E06E414288B421A9A31325CABE6861E64EBA32B6453. The installer supplies a default-on interactive finish-page launch option and suppresses automatic launch during silent setup. On December 13, 2026 the owner reported that all interactive NEXT-10 checks passed: installer checkbox default, selected launch, cleared opt-out, delayed close with stopped status and disabled Open workspace, canceled close, and normal restart with project persistence. NEXT-10 is now Verified; NEXT-07, NEXT-08 and NEXT-09 remain Verified. The independent-review checklist is prepared at evidence/0.3.1-review.md; reviewer findings and decision remain Pending, with aggregate-PR, M2, security, engineering, office-workstation and release gates separate. No secrets, codes, screenshots, clipboard captures, recovery material or account databases were retained. Schema remains 1 with no migration, owner-PC installation, merge or release.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - 0.3.1 NEXT-07 through NEXT-10 are Verified on dev/0.3.1-incomplete. On December 13, 2026 the owner reported that all NEXT-10 interactive checks passed: installer default, selected launch, cleared opt-out, delayed close, canceled close, and normal restart with project persistence. No secrets, screenshots, credentials, recovery material or account databases were retained in evidence.

**NEXT-07** - Verified on December 13, 2026. The owner confirmed the Windows clipboard checklist after native, local and hosted automated checks passed. No codes, clipboard captures, credentials, screenshots or account databases were retained.

**NEXT-10** - Verified on December 13, 2026. The owner reported that the installer checkbox default, selected launch, cleared opt-out, delayed close, canceled close, and normal restart with project persistence all passed. Local and hosted automated checks also passed.

**Next** - Independent reviewer to complete evidence/0.3.1-review.md against the recorded 0.3.1 scope, source, tests and artifact hashes. Reviewer findings and decision remain Pending. Preserve draft PR 4 unmerged; owner acceptance or completion of the checklist alone is not merge or release approval.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. M2 independent review, professional engineering approval and the separate office test remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
