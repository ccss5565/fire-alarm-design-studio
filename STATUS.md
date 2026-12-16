# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [644f9ea](https://github.com/ccss5565/fire-alarm-design-studio/commit/644f9eae4baf360a40d2b83f5c617e541372a8e0). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 153101964572](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153101964572) | 644f9ea (Recorded checkpoint) | 2026-12-16 02:36:26 | PR attempt 2 (200 Node, 47 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 263 | 0 | 0 | 0 |
| [Run 153097539947](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153097539947) | 644f9ea (Recorded checkpoint) | 2026-12-16 02:27:07 | Push (200 Node, 47 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 263 | 0 | 0 | 0 |
| [Run 153064611428](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064611428) | da15e0b (Earlier or different build) | 2026-12-16 01:20:10 | PR (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 153064576936](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064576936) | da15e0b (Earlier or different build) | 2026-12-16 01:21:24 | Push (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 152954901266](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954901266) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:37 | PR (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 152954864905](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954864905) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:24 | Push (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

All eight M4 tasks and five Codex P2 corrections are complete. Codex issue comment 7756908977 found no major issues on 644f9eae4b, with no new inline findings; no security review was recorded. Hosted push 49700849100 and PR 49700859831 attempt 2 each passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, all 16 retention combinations, packaged backend/replay and disposable install/upgrade/reinstall/uninstall checks. Exact-head fresh-clone recovery matched GitHub commit/tree and 217 tracked files and passed the same software totals plus status/diff/integrity checks. Owner merged PR 7 as 1870df5924da4b3046ff33b6e54e5f1a9791751c with the exact reviewed tree and both expected parents; dev/0.5.0-incomplete is retained. Owner synthetic acceptance and independent software/security/professional/office/field/release gates remain separate. This is development history only, not a release or engineering approval. See evidence/m4.md and evidence/recovery.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - All eight M4 tasks and five Codex corrections are complete. Owner merged PR #7 as `1870df5924da4b3046ff33b6e54e5f1a9791751c`; its tree `12bac70f55c26a214dd86e8f517edc659c7e4e57` exactly matches reviewed head `644f9eae4baf360a40d2b83f5c617e541372a8e0`. Parents are `3270a5ac1eec27bf640c31ea87d9c5e383266068` and `644f9eae4baf360a40d2b83f5c617e541372a8e0`. `dev/0.5.0-incomplete` is retained. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Owner interactive synthetic acceptance using `evidence/m4.md`, then separate independent software and security review. Qualified professional, office, field and release gates remain pending. Preserve deferred routing/circuit/optimization scope. The milestone merge is development history only, not a release or engineering approval.

**Verification** - Codex issue comment `7756908977` found no major issues on `644f9eae4b`, with no new inline findings; no security review was recorded. Hosted push 49700849100/job 153097539947 and PR 49700859831 attempt 2/job 153101964572 each passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, all 16 retention combinations, packaged backend/replay and disposable install/upgrade/reinstall/uninstall checks. Exact-head fresh-clone recovery matched GitHub commit/tree and 217 tracked files and passed the same software totals plus status/diff/integrity checks. The first PR attempt's unchanged enrollment fixture failed with `route.fetch` ECONNREFUSED after 46 other browser passes; attempt 2 passed with no code/test changes. Logs are in `artifacts/diagnostics/m4-autosave-hosted-push.log`, `m4-autosave-hosted-pr.log`, `m4-autosave-hosted-pr-rerun.log`, and `m4-autosave-recovery.log`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
