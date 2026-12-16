# Build order and dependencies

**Current** - All eight M4 tasks are complete on `dev/0.5.0-incomplete`. Remote-matched `dc6aa138a6fd9abe1ac2eba0f9b854d1bed19a37` addressed the fifth P2 but introduced an ordinary-autosave editing regression. The working tree now separates atomic placement/upgrade transaction blocking from routine autosave serialization: Accept still blocks edit/Undo/Redo, while ordinary saves no longer do. PR #7 remains open/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Regenerate final status, commit/push/fetch/compare the autosave correction, request and inspect another Codex review, then rerun hosted Windows and a new exact-head fresh-clone recovery. Merge PR #7 with a merge commit only after a clear new-head review and green exact-head checks; retain the version branch. Owner synthetic acceptance and independent software/security/professional/office/field/release gates remain separate. Preserve deferred routing/circuit/optimization scope.

**Verification** - Hosted runs 49697651178/49697660349 exposed the ordinary-autosave regression in three existing scenarios. The deterministic ordinary-save RED observed a rejected second floor rename; focused green passed 8/8 new, Accept and previously failed workflows. Logs are `artifacts/diagnostics/m4-autosave-regression-red.log` and `m4-autosave-regression-green.log`. Complete clean verification passed TypeScript, production build, 200/200 Node tests and 47/47 Chromium scenarios with zero failures/skips; output is `artifacts/diagnostics/m4-autosave-regression-clean.log`. Follow-up review, hosted Windows and fresh-clone recovery for the corrected head are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
