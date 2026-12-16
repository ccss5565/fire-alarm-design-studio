# Build order and dependencies

**Current** - Broader M3 agent-operated synthetic checks passed and are recorded in `evidence/m3-review.md` §6 on documentation base `3867c204df87790f4e7ba40c37d1a16e0d2c6785`: 19 focused browser scenarios, 19 focused Node tests, all 16 retention combinations, and the unchanged packaged restart/replay check. Application/specification/schema remain 0.4.0/0.1.0/1.

**Next** - The owner can review the recorded results and decide each owner synthetic acceptance row. Do not mark those rows or independent software, security, professional and separate office reviews complete from agent-operated checks. Real-equipment acceptance is field-only per job. The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; retain `dev/0.4.0-incomplete`. No release or migration is authorized.

**Verification** - Existing complete Juniper verification passed 149 Node tests and 34 Chromium scenarios with zero failures/skips. The supplemental checks passed 12 catalog/worksheet/upgrade/offline and 7 History/import browser scenarios, 17 archive/project/upgrade API and 2 installer safeguard Node tests, and 16 retention combinations. The unchanged packaged bundle passed after moving only its temporary directory outside the checkout. Earlier Task 14 hosted push 49417594014 / PR 49417610254 passed disposable installation; that workflow was not rerun locally. Installer hashes are recorded in `evidence/m3.md`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
