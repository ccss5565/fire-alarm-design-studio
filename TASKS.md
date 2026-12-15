# Build order and dependencies

**Current** - Tasks 1–6 are privately checkpointed on `dev/0.5.0-incomplete`; Task 6 is remote-matched at `12f36ca07b7e8aefc87c7643cf932cff2336e1f`. Task 7 specification-contract closure, exact rationale evidence, Accept-guard correction and complete clean local verification are implemented; private checkpoint is pending. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Commit Task 7 as `test: verify M4 smoke placement workflows`, push/fetch/compare exact SHAs, then execute Task 8 hosted Windows, fresh-clone and interrupted/disconnected recovery, and final handoff. Continue inline without subagents. Owner synthetic acceptance is prepared but pending. Preserve deferred routing/circuit/optimization scope and draft PR #7.

**Verification** - Task 7 focused verification passed 62/62 placement/decision/project/archive Node tests and 10/10 placement Chromium scenarios with zero failures/skips; diff checks passed. RED/focused logs and the Accept informational-finding defect are recorded in `evidence/m4.md`. The impossible at/above-minimum removal wording is explicitly closed without claiming that scenario. Complete clean verification passed TypeScript, production build, 198/198 Node tests and 44/44 Chromium scenarios with zero failures/skips under Node 24.19.0 and PowerShell 7.5.4; output is `artifacts/diagnostics/m4-placement-local.log`. Hosted M4 checks remain separate.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
