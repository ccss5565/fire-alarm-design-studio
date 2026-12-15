# Build order and dependencies

**Current** - The owner approved the M4 implementation plan. Tasks 1–3 are privately checkpointed on `dev/0.5.0-incomplete`; Task 3 is remote-matched at `25bf3ad6f3b2f895969dec0d0aa9cf8a79dff4c4`. Task 4 sealed additive decisions, integrity, snapshot-only replay, history and archive compatibility are implemented and completely verified above it, with private checkpoint pending. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Privately checkpoint Task 4, then execute Task 5 atomic authenticated server-side Accept and failed-Accept proposal retention test-first. Continue all eight tasks inline without subagents. Preserve deferred M4 routing/circuit/optimization scope and the merged M3 history; do not retarget its PR.

**Verification** - Task 4 red failures were observed for the absent decision module and missing replay-integrity protection. Focused verification passed 26/26 decision/project/archive tests and TypeScript. Complete verification passed TypeScript, production build, 190/190 Node tests and 34/34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4; output is `artifacts/diagnostics/m4-task4-local.log`. Hosted M4 checks and separate review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
