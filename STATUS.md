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

**Current** - M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed.

**Next** - Obtain owner interactive synthetic acceptance and separate independent software, security, professional and office review in `evidence/m3-review.md`. Real-equipment acceptance remains field-only per job. Keep draft PR #6 draft/unmerged; no release or migration is authorized.

**Verification** - Fresh clone 2979194 and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations with zero failures/skips, plus isolated packaged replay, catalog-independent reinstall replay and disposable installation. Local focused recovery/office suites passed 12 tests. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
