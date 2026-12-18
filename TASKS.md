# Build order and dependencies

**Current** - 0.9.0 M6 spatial device placement implementation complete on `dev/0.9.0-incomplete` at remote-matched implementation head `ab77788f41ac3bbb59cce2b90636e7edd6e9867d` in isolated worktree `artifacts/worktrees/spatial-0.9.0`. All seven plan tasks executed inline, test-first, without subagents. Application/source specification/project schema are 0.9.0/0.1.0/1; no migration. The 0.7.0 milestone is merged into main; all prior version branches retained, and 0.8.0 stays reserved by the shelved pathway-reuse branch.

**Next** - Hosted Windows checks, the separate 0.9.0 draft PR, fresh-clone recovery plus interrupted/disconnected rehearsals, then the final handoff record. Owner synthetic acceptance (`evidence/spatial.md` checklist, all Pending) and the milestone merge remain pending gates per ADR 006; the independent software/security review happens once on the release candidate. No merge, release, migration, installation, real-equipment enablement, or professional approval.

**Verification** - 0.9.0 implementation verification under the recorded Node 24.19.0 binary passed TypeScript, production build, 244/247 Node tests (all 3 failures are the recorded environmental cases — 2× `spawnSync pwsh ENOENT` in `tests/office.test.mjs`, 1× `System.Windows.Forms.Clipboard.GetText` in `tests/launcher.test.mjs`), 78/78 Chromium scenarios with zero skips, status regeneration/check and `git diff --check`; logs `artifacts/diagnostics/spatial-local.log` and `spatial-e2e.log`. Earlier verified state: 0.7.0 at 229/231 Node, 68/68 Chromium (`artifacts/diagnostics/survey-marking-gate.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Hosted Windows runs and the 0.9.0 draft PR are pending.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294). (Per the owner's merged roadmap on main, PR #12: the M7 manufacturer-data test now precedes this server work.)
   - Room auto-detection from imported architect plans (PDF/DXF) is a separate future milestone by owner directive December 18, 2026 ("I want this! And Swarm it!"): parallel-agent execution is explicitly authorized for it. It follows the M7 manufacturer-data test unless the owner reorders; it builds on M2 import/identify and requires its own specification, plan and acceptance cycle before any implementation.
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
