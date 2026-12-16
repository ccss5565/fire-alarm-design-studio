# Build order and dependencies

**Current** - 0.6.0 catalog-first equipment-review specification reviewed and corrected on distinct `dev/0.6.0-incomplete`, based on remote-matched `4fab9c4339c82d705c88effcf2c431b46a365eb1`. Written specification: `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md`. The §12.2 supply fixture now matches the deterministic engine (264/1,536 mA; deselected 194/1,606 mA; explicit worksheet other = 0). The corrected written specification awaits owner approval. Application/source specification/project schema are 0.6.0/0.1.0/1. PR #7 and `dev/0.5.0-incomplete` remain untouched. No migration or implementation.

**Next** - Obtain explicit owner approval of the corrected written specification. Then prepare and separately approve a test-first implementation plan before any production/test implementation. Preserve synthetic-only evidence, disabled real candidates, atomic Apply, complete provenance, no-write cancellation/failure, and all deferred placement/routing/optimization scope. Existing M3/M4 acceptance and independent review gates remain separate.

**Verification** - Clean pre-edit baseline installed 83 packages with zero vulnerabilities and passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, status check and diff check under Node 24.19.0/PowerShell 7.5.4; log `artifacts/diagnostics/equipment-design-baseline.log`. Final design-checkpoint verification passed the same checks and totals; log `artifacts/diagnostics/equipment-design-checkpoint.log`. Review-session re-verification at remote-matched `bfffd3c` under Node 24.19.0 passed TypeScript, build, 198/200 Node tests and 47/47 Chromium; the 2 failures are the recorded `spawnSync pwsh ENOENT` environmental limitation in `tests/office.test.mjs` (log `artifacts/diagnostics/spec-review-baseline.log`). Existing nonfatal chunk-size, Lucide, placementDecisions-import and color warnings remain. Private remote checkpoint and draft PR are pending. These are inherited-application results, not evidence that Equipment exists or that any requirement is newly Verified.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
