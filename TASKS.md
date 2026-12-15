# Build order and dependencies

**Current** - The owner-requested Juniper Office third sample is implemented at remote-matched `558541c8cbf14c15396f882a06f311c4d1207f93`; complete verification passed 149 Node tests and 34 Chromium scenarios with zero failures/skips. See `evidence/juniper-office-sample.md`. Application/specification/schema remain 0.4.0/0.1.0/1. The prior M3 Task 13 scope decision and Task 14 verification gates remain unchanged.

**Next** - Interactively open Juniper Office, check 6.468 Ah required and 0.532 Ah remaining, change the selected battery, apply and reload, then open a fresh sample copy and confirm 7 Ah remains unchanged. Continue with the separate owner synthetic acceptance and independent software, security, professional and office review in `evidence/m3-review.md`. Real-equipment acceptance remains field-only per job. The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; retain `dev/0.4.0-incomplete`. Codex reported no code-review findings on `ae5713c`, with no security review recorded. The merge is development history only; no release or migration is authorized.

**Verification** - Fresh clone 2979194 and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations with zero failures/skips, plus isolated packaged replay, catalog-independent reinstall replay and disposable installation. Local focused recovery/office suites passed 12 tests. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
