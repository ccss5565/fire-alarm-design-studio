# Build order and dependencies

**Current** - 0.7.0 M5 survey slice started on `dev/0.7.0-incomplete` at verified, remote-matched parent `e64d582` in isolated worktree `artifacts/worktrees/survey-0.7.0`. Written specification `docs/superpowers/specs/2026-12-17-m5-existing-system-survey-design.md` prepared from the owner-approved design direction and awaiting explicit owner written-spec approval. Application/source specification/project schema are 0.7.0/0.1.0/1; no migration. The 0.6.0 milestone is merged into main (PR #9, merge `aff59abe`); all prior version branches retained.

**Next** - Obtain explicit owner approval of the written survey specification. Only then prepare and privately checkpoint a separate test-first implementation plan (`docs/superpowers/plans/2026-12-17-m5-existing-system-survey.md`) and obtain its approval before any production or test implementation. Existing M3/M4 acceptance and independent review gates remain separate.

**Verification** - Implementation verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 213/215 Node tests (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 57/57 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; log `artifacts/diagnostics/equipment-implementation-local.log`. `npm ci` was not rerun (shimmed npm bound to a managed Argon2-less Node); dependency tree unchanged. Earlier baselines: clean pre-edit baseline 200/200 Node, 47/47 Chromium (`artifacts/diagnostics/equipment-design-baseline.log`); design-checkpoint verification same totals (`equipment-design-checkpoint.log`); review-session re-verification 198/200 Node, 47/47 Chromium (`spec-review-baseline.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Hosted Windows runs and the 0.6.0 draft PR are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
