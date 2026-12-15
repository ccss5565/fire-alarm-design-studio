# Build order and dependencies

**Current** - The owner approved the M4 implementation plan. Tasks 1–2 are implemented on `dev/0.5.0-incomplete`: confirmed rectangular Room inputs, additive placement rule packages, exact source/profile/G3/G4 validation, complete catalog lifecycle preservation, authenticated evidence reads, and deterministic same-origin loading. Task 1 is remote-matched at `1bba01d1f45d314981e56e70dd8bd2e1917fffe4`; Task 2 is at its private checkpoint boundary. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Privately checkpoint Task 2, then execute Task 3 deterministic Decimal grid generation and conservative Modify checks test-first. Continue all eight tasks inline without subagents. Preserve deferred M4 routing/circuit/optimization scope and the merged M3 history; do not retarget its PR.

**Verification** - Task 2 red failures were observed for absent schemas/exports, rejected placement draft content, and the missing evidence endpoint; focused green verification passed 35/35 placement/catalog/API tests and TypeScript. Complete verification passed TypeScript, production build, 169/169 Node tests and 34/34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. Hosted M4 checks and separate M3 review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
