# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [b2fae59](https://github.com/ccss5565/fire-alarm-design-studio/commit/b2fae59760988e0973be2c6c8ee30e93e8fa5c69). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49417610254](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417610254) | 2979194 (Earlier or different build) | 2026-12-14 23:22:17 | PR (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49417594014](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49417594014) | 2979194 (Earlier or different build) | 2026-12-14 23:21:51 | Push (148 Node, 33 Edge, 16 retention) | 197 | 0 | 0 | 0 |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

M3 Task 14 software verification and the later Juniper Office complete verification are recorded separately: Juniper passed all 149 Node tests and 34 Chromium scenarios with zero failures/skips. On December 16, an agent-operated isolated embedded-Chromium recheck on clean remote-matched b2fae57 passed the Juniper initial/reload, 9 Ah saved-edit/reload and fresh-copy isolation sequence; the 9 Ah/8 Ah charger-limit warning remained visible. See evidence/juniper-office-sample.md. This does not close owner interactive, independent software/security/professional, office, per-job field or release gates. No credentials or recovery material were retained.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - The Juniper Office agent-operated embedded-Chromium recheck passed on clean remote-matched `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`: initial/reloaded 7 Ah and 0.532 Ah remaining, saved/reloaded 9 Ah and 2.532 Ah remaining, and a distinct fresh copy restored to 7 Ah / 0.532 Ah. The 9 Ah/8 Ah charger-limit warning remained visible. See `evidence/juniper-office-sample.md`. Application/specification/schema remain 0.4.0/0.1.0/1.

**Next** - Obtain the owner's decision on the completed Juniper browser result and continue the remaining owner synthetic acceptance rows in `evidence/m3-review.md`. Independent software, security, professional and separate office reviews remain pending; real-equipment acceptance is field-only per job. The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; retain `dev/0.4.0-incomplete`. No release or migration is authorized.

**Verification** - Existing complete Juniper verification passed 149 Node tests and 34 Chromium scenarios with zero failures/skips. This recheck freshly built the application and manually exercised the exact initial/edit/reload/fresh-copy sequence in isolated Chromium. Earlier Task 14 fresh clone 2979194 and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations, plus packaged replay and disposable installation. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
