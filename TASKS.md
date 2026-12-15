# Build order and dependencies

**Current** - The owner approved the M4 implementation plan. Tasks 1–5 are privately checkpointed on `dev/0.5.0-incomplete`; Task 5 is remote-matched at `87d886f6bd60510a736141510fe9bc9b1158d6b4`. Task 6 Simple/Advanced proposals, separate Room confirmation, non-persisted ghost editing, conservative Accept, failed/stale retention, offline replay and per-device rationale are implemented and completely verified above it, with private checkpoint pending. Draft PR #7 remains draft/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Privately checkpoint Task 6, then execute Task 7 specification-contract closure and clean full verification. Close the at/above-minimum removal wording explicitly: ordinary removal from the deterministic minimum necessarily lowers count, while low-count removal and at-minimum uncovered cells after moves are separately tested. Continue inline without subagents. Preserve deferred M4 routing/circuit/optimization scope and the merged M3 history; do not retarget its PR.

**Verification** - Task 6 RED observed the missing placement command/UI. Focused verification passed 17/17 browser scenarios, TypeScript, production build and diff checks. After test-only service/session isolation and selector corrections, final complete verification passed TypeScript, production build, 198/198 Node tests and 43/43 Chromium scenarios with zero failures/skips using Node 24.19.0 and PowerShell 7.5.4; output is `artifacts/diagnostics/m4-task6-local.log`. Initial clipboard and shared-account catalog-limit failures are recorded in `evidence/m4.md`; no production limit or launcher behavior changed. Hosted M4 checks and separate review/acceptance gates remain unchanged.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
