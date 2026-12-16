# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [ea5bfd5](https://github.com/ccss5565/fire-alarm-design-studio/commit/ea5bfd5c9356dce7489c129abc9423aa3c736fcc). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 152954901266](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954901266) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:37 | PR (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 152954864905](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954864905) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:24 | Push (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

All eight M4 tasks are complete. Two Codex P2 findings above remote-matched ea5bfd5c9356dce7489c129abc9423aa3c736fcc are fixed: ghost conversion shares 40-digit engine precision and exact historical restores retain original Room-confirmation attribution while preserving polygon/Room checks. Complete clean local verification passed TypeScript, production build, 199/199 Node tests and 44/44 Chromium scenarios with zero failures/skips. Follow-up Codex review, hosted Windows and fresh-clone recovery remain pending before merge. Owner synthetic acceptance and independent review gates remain separate. See evidence/m4.md and evidence/recovery.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - All eight M4 tasks are complete on `dev/0.5.0-incomplete`; two Codex P2 review findings are fixed above remote-matched `ea5bfd5c9356dce7489c129abc9423aa3c736fcc`. Ghost conversion now shares 40-digit engine precision, and exact historical restores retain original Room-confirmation attribution without weakening polygon/Room validation. PR #7 remains open/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Complete clean verification and final evidence, commit/push/fetch/compare the review fixes, request and inspect another Codex review, then rerun hosted Windows and fresh-clone recovery. Merge PR #7 with a merge commit only after no unresolved findings and green checks; retain the version branch. Owner synthetic acceptance and independent software/security/professional/office/field/release gates remain separate. Preserve deferred routing/circuit/optimization scope.

**Verification** - Review RED/green logs are `artifacts/diagnostics/m4-review-precision-red.log`, `m4-review-restore-red.log`, `m4-review-placement-green.log`, and `m4-review-restore-green.log`. Focused 29/29 placement tests, the second-editor restore scenario, and TypeScript pass. Complete clean verification passed TypeScript, production build, 199/199 Node tests and 44/44 Chromium scenarios with zero failures/skips; output is `artifacts/diagnostics/m4-review-clean-verify.log`. Follow-up hosted/recovery results are pending. Earlier candidate `8607a0a10132482e67834bb4eb6ac07766a68b7e` passed 198/198 Node, 44/44 Chromium, all 16 retention combinations and packaged checks, but does not include these review fixes.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
