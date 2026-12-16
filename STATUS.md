# Development status

Application 0.5.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 146
- In progress — 66
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [e21a368](https://github.com/ccss5565/fire-alarm-design-studio/commit/e21a36848dcb19bdf14ba6752bb70109e56196be). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 153064611428](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064611428) | da15e0b (Earlier or different build) | 2026-12-16 01:20:10 | PR (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 153064576936](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/153064576936) | da15e0b (Earlier or different build) | 2026-12-16 01:21:24 | Push (199 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 259 | 0 | 0 | 0 |
| [Run 152954901266](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954901266) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:37 | PR (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 152954864905](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/152954864905) | 8607a0a (Earlier or different build) | 2026-12-15 22:14:24 | Push (198 Node, 44 Chromium, 16 retention; packaged install/upgrade/reinstall/uninstall) | 258 | 0 | 0 | 0 |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

All eight M4 tasks are complete. Four Codex P2 findings are addressed: shared Decimal ghost conversion, exact historical Room-confirmation restore attribution, bounded pairwise persistence with every pair still evaluated, and a rationale guard for missing generated/accepted proposal-point links. The rationale RED/green and focused 2/2 evidence is retained; complete clean verification passed TypeScript, production build, 200/200 Node tests and 45/45 Chromium scenarios with zero failures/skips. Follow-up review, hosted Windows and fresh-clone recovery for the rationale head remain pending before merge. Owner synthetic acceptance and independent review gates remain separate. See evidence/m4.md and evidence/recovery.md.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - All eight M4 tasks are complete on `dev/0.5.0-incomplete`. The pairwise-size P2 is remote-matched at `e21a36848dcb19bdf14ba6752bb70109e56196be`; the fourth P2 rationale-link guard is fixed in the working tree. Damaged generated/accepted point links now show an integrity diagnostic without crashing the editor, while valid rationale remains unchanged. PR #7 remains open/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Regenerate final status, commit/push/fetch/compare the rationale fix, request and inspect another Codex review, then rerun hosted Windows and exact-head fresh-clone recovery. Merge PR #7 with a merge commit only after no unresolved findings and green exact-head checks; retain the version branch. Owner synthetic acceptance and independent software/security/professional/office/field/release gates remain separate. Preserve deferred routing/circuit/optimization scope.

**Verification** - The rationale RED scenario could not open the rationale; focused green passed 2/2 damaged/valid scenarios. Logs are `artifacts/diagnostics/m4-review-rationale-red.log` and `m4-review-rationale-green.log`. Complete clean verification passed TypeScript, production build, 200/200 Node tests and 45/45 Chromium scenarios with zero failures/skips; output is `artifacts/diagnostics/m4-review-rationale-clean.log`. The pairwise Accept regression remains 26,026,474 bytes RED and 682,278 bytes green with all 121,771 pairs evaluated. Follow-up review, hosted Windows and fresh-clone recovery for the rationale head are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
