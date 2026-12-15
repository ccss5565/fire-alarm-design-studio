# Build order and dependencies

**Current** - The owner explicitly approved the M4 smoke-detector placement written specification on December 15, 2026. Continue on `dev/0.5.0-incomplete` above remote-matched specification checkpoint `2470191c9242e1a038e4f0101dfe6d45c8f0e4c4`; draft PR #7 remains draft/unmerged. See `docs/superpowers/specs/2026-12-14-m4-smoke-placement-design.md` and `evidence/m4.md`. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. Documentation/version metadata only; no placement implementation or migration.

**Next** - Prepare, self-review, verify, and privately checkpoint `docs/superpowers/plans/2026-12-15-m4-smoke-placement.md`, then obtain explicit implementation-plan approval before implementation. Preserve the bounded first slice and all deferred M4 routing/circuit/optimization scope. Retain the merged M3 history and `dev/0.4.0-incomplete`; do not retarget its PR.

**Verification** - Both clean M4 base `b2fae59` and the design-checkpoint source passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4. The earlier Node 24.21.0 Argon2 and missing-`pwsh` failures were environmental. Hosted M4 verification has not run; hosted M3 evidence and all separate M3 review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
