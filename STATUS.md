# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [12f36ca](https://github.com/ccss5565/fire-alarm-design-studio/commit/12f36ca07b7e8aefc87c7643cf932cff2336e1f). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 152954901266](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954901266) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:37 | PR (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 152954864905](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954864905) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:24 | Push (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

All eight M4 tasks are complete. Exact implementation candidate 8607a0a10132482e67834bb4eb6ac07766a68b7e passed local clean, fresh-clone, hosted push 49659766625 and hosted PR 49659776937 verification: TypeScript, production build, 198/198 Node tests and 44/44 Chromium scenarios with zero failures/skips. Hosted runs also passed all 16 retention combinations and disposable packaged install/upgrade/reinstall/uninstall. Final evidence checkpoint, owner synthetic acceptance and independent review gates remain separate. See evidence/m4.md and evidence/recovery.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - All eight M4 tasks are complete on `dev/0.5.0-incomplete`. Exact implementation candidate `8607a0a10132482e67834bb4eb6ac07766a68b7e` passed local, hosted Windows and fresh-clone recovery verification. Final evidence checkpoint is pending. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Commit final evidence as `docs: record M4 placement verification`, push/fetch/compare exact SHAs, then request owner interactive synthetic acceptance using `evidence/m4.md` and separate independent software/security review. Qualified professional, office, field and release acceptance remain separate. Do not merge or release. Preserve deferred routing/circuit/optimization scope.

**Verification** - Local clean and fresh-clone runs each passed TypeScript, production build, 198/198 Node tests and 44/44 Chromium scenarios with zero failures/skips. Hosted push 49659766625 and PR 49659776937 passed the same totals, all 16 retention combinations, packaged replay and disposable install/upgrade/reinstall/uninstall on exact candidate `8607a0a10132482e67834bb4eb6ac07766a68b7e`. Evidence and warnings are in `evidence/m4.md` and `evidence/recovery.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
