# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [2979194](https://github.com/ccss5565/fire-alarm-design-studio/commit/29791944005f35f1cafda3ae7d67e57bf1e667d0). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Recorded checkpoint) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Recorded checkpoint) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

M3 Task 14 software verification is complete at remote-matched 2979194. Fresh-clone verification and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Edge scenarios and 16 retention combinations with zero failures/skips, plus isolated packaged replay, catalog-independent reinstall replay and disposable installation. Installer hashes are recorded in evidence/m3.md. Owner interactive, independent software/security/professional, office, field and release gates remain separate. Task 13 real-equipment acceptance remains field-only and was not performed.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The owner-requested Juniper Office third sample is implemented at remote-matched `558541c8cbf14c15396f882a06f311c4d1207f93`; complete verification passed 149 Node tests and 34 Chromium scenarios with zero failures/skips. See `evidence/juniper-office-sample.md`. Application/specification/schema remain 0.4.0/0.1.0/1. The prior M3 Task 13 scope decision and Task 14 verification gates remain unchanged.

**Next** - Interactively open Juniper Office, check 6.468 Ah required and 0.532 Ah remaining, change the selected battery, apply and reload, then open a fresh sample copy and confirm 7 Ah remains unchanged. Continue with the separate owner synthetic acceptance and independent software, security, professional and office review in `evidence/m3-review.md`. Real-equipment acceptance remains field-only per job. The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; retain `dev/0.4.0-incomplete`. Codex reported no code-review findings on `ae5713c`, with no security review recorded. The merge is development history only; no release or migration is authorized.

**Verification** - Fresh clone 2979194 and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations with zero failures/skips, plus isolated packaged replay, catalog-independent reinstall replay and disposable installation. Local focused recovery/office suites passed 12 tests. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
