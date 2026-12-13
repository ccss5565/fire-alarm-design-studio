# Build order and dependencies

**Current** - M2 development implemented through a9e746a: import and offline identification, calibrated floor geometry, revised-plan comparison and unverified-draft printing. Full local verification passed TypeScript, 44 Node tests, build and 20 Chromium scenarios with zero failures or skips. FAS-034 through 037 and 114 remain Awaiting verification.

**Next** - Inspect hosted Windows checks and obtain independent review. Record hosted and independent evidence before changing any requirement to Verified.

**Blockers** - Private draft PR 1 stays open and unmerged. Bounded DXF support, evidence-assisted identification and raster differences require explicit review. Keep the separate office test, professional engineering approval and release pending.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
