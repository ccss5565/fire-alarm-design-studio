# Build order and dependencies

**Current** - 0.7.0 M5 existing-system survey implementation complete on `dev/0.7.0-incomplete` at remote-matched head `ba899238688ee9652a27a3acad0b8f730934021a` in isolated worktree `artifacts/worktrees/survey-0.7.0`. All seven plan tasks executed inline, test-first, without subagents. Application/source specification/project schema are 0.7.0/0.1.0/1; no migration. The 0.6.0 milestone is merged into main (PR #9, merge `aff59abe`); all prior version branches retained.

**Next** - Hosted Windows checks, fresh-clone recovery plus interrupted/disconnected rehearsals, then the final handoff record. Owner synthetic acceptance (`evidence/survey.md` checklist, all Pending), independent software/security review and a separate 0.7.0 draft PR remain pending gates. Existing M3/M4 acceptance and independent review gates remain separate. No merge, release, migration, real-equipment enablement, or professional approval.

**Verification** - 0.7.0 implementation verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 229/231 Node tests (both failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs`), 66/66 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; logs `artifacts/diagnostics/survey-local.log` and `survey-e2e.log`. `npm ci --ignore-scripts` ran in the fresh worktree with zero vulnerabilities; all verification used the recorded runtime directly. Earlier verified state: 0.6.0 at 213/215 Node, 57/57 Chromium (`artifacts/diagnostics/equipment-implementation-local.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Hosted Windows runs and the 0.7.0 draft PR are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
