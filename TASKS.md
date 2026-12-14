# Build order and dependencies

**Current** - 0.4.0 M3 implementation-plan review on dev/0.4.0-incomplete, based on verified main checkpoint 574a2e4. The owner approved the written specification at docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. The completed and self-reviewed implementation plan is docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md, with the authoritative-source workbook at docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md. Application 0.4.0, specification 0.1.0, project schema 1. Planning and continuity documentation only; no M3 implementation or migration.

**Next** - Restore normal Windows clipboard access and rerun the complete checkpoint verification. After a clean run, obtain separate owner approval of the implementation plan. Only then execute inline from Task 1, preserving the planned red/green checkpoints for source/fact contracts, exact compatibility, immutable revisions, project snapshots, bounded electrical rules and offline archive/upgrade behavior.

**Verification** - The pre-branch clean baseline installed 83 packages with zero reported vulnerabilities and passed TypeScript, all 50 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The preceding design checkpoint 636e4ec91f77268f8028a34299168853b2f822a6 also passed all 50 Node tests and 21 Chromium scenarios. Current planning verification is incomplete: TypeScript, 49 of 50 Node tests, production build and all 21 Chromium scenarios passed, while the existing native clipboard harness failed twice with Windows ExternalException 'Requested Clipboard operation did not succeed'. Standalone PowerShell clipboard reads also failed repeatedly; no harness/application code changed. No full-verification pass, unimplemented M3 behavior, real manufacturer evidence or engineering approval is claimed.

**Review gates** - PRs 4 and 5 are merged into main. Their independent reviews and the aggregate M2, security, professional-engineering, separate-office-workstation and release gates remain open. Owner acceptance of earlier fixes does not close those gates.

**Blockers** - Current full verification is blocked by the existing Windows clipboard harness failing outside Studio as well as inside it; plan approval waits for a clean rerun. The completed M3 implementation plan then awaits owner approval; implementation remains unauthorized. Exact manufacturer sources, lawful code access and professional mappings remain gated. Preserve every profile and installation. No project-store migration, owner-PC installation, merge or release.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
