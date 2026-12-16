# Build order and dependencies

**Current** - The Juniper Office agent-operated embedded-Chromium recheck passed on clean remote-matched `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`: initial/reloaded 7 Ah and 0.532 Ah remaining, saved/reloaded 9 Ah and 2.532 Ah remaining, and a distinct fresh copy restored to 7 Ah / 0.532 Ah. The 9 Ah/8 Ah charger-limit warning remained visible. See `evidence/juniper-office-sample.md`. Application/specification/schema remain 0.4.0/0.1.0/1.

**Next** - Obtain the owner's decision on the completed Juniper browser result and continue the remaining owner synthetic acceptance rows in `evidence/m3-review.md`. Independent software, security, professional and separate office reviews remain pending; real-equipment acceptance is field-only per job. The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; retain `dev/0.4.0-incomplete`. No release or migration is authorized.

**Verification** - Existing complete Juniper verification passed 149 Node tests and 34 Chromium scenarios with zero failures/skips. This recheck freshly built the application and manually exercised the exact initial/edit/reload/fresh-copy sequence in isolated Chromium. Earlier Task 14 fresh clone 2979194 and hosted push 49417594014 / PR 49417610254 passed all 148 Node tests, 33 Chromium scenarios and 16 retention combinations, plus packaged replay and disposable installation. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
