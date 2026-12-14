# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [45ac5b8](https://github.com/ccss5565/fire-alarm-design-studio/commit/45ac5b807cee6f9726d5059067765c8a45d9372d). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

M3 Task 14 documentation is durable at remote-matched 45ac5b8. The pre-edit baseline passed all 148 Node tests and 33 Chromium scenarios. Local isolated packaged publication/calculation/restart replay, upgrade/reinstall without the catalog, all 16 extended retention combinations and 12 focused recovery/office tests pass. Fresh-checkout totals, actual disposable installer and hosted push/PR evidence remain pending. Task 13 real-equipment acceptance remains field-only and was not performed.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed.

**Next** - Commit the Task 14 packaged/retention implementation, then run fresh-checkout verification and obtain hosted push/PR Windows and disposable-installer evidence in docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md. Keep draft PR #6 unmerged. Independent review and release gates remain pending.

**Verification** - The pre-edit baseline at eabef4b passed all 148 Node tests and 33 Chromium scenarios. Task 14 local isolated packaged/restart replay, upgrade/reinstall without the catalog, all 16 extended retention combinations and 12 focused recovery/office tests pass. Fresh-checkout totals and actual hosted installer evidence remain pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
