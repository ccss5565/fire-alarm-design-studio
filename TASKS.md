# Build order and dependencies

**Current** - The 0.4.1 M3 addendum has an owner-approved design and self-reviewed written specification at `docs/superpowers/specs/2026-12-15-m3-device-voltage-breakdown-design.md`. It defines explicit ordered NAC path inputs, minimum-voltage provenance, a separate point-to-point Decimal operation, an inspectable shared device result, independent references and compatibility coverage. Specification commit `ae181a09877661b312be2a7aed1d616bdc5a5517` is privately pushed and remote-matched on `dev/0.4.1-incomplete`; separate draft PR #8 is open/unmerged with base `main`. Application/specification/schema are 0.4.1/0.1.0/1. No implementation has started.

**Next** - Obtain owner review of the written 0.4.1 specification, then prepare and separately approve its test-first implementation plan. Implement, fully verify and review the patch before any M4 implementation. Preserve M4 branch `dev/0.5.0-incomplete` at `84a4b26d9a6b77b58cbfd4951da9d90d4ac8982b`, its existing specification and draft PR #7 unchanged.

**Verification** - The 0.4.1 pre-edit baseline at `b2fae59760988e0973be2c6c8ee30e93e8fa5c69` and the complete design-checkpoint rerun each passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures/skips. Clean installation added 83 packages with zero reported vulnerabilities. The first design run had one unchanged clipboard-harness failure; its focused 2/2 retry and the complete rerun passed. See `evidence/m3-device-voltage-breakdown.md` and `artifacts/diagnostics/`. No new breakdown behavior has been implemented or verified.

**Review gates** - Written-specification review, implementation-plan approval, red/green implementation evidence, complete local/hosted Windows verification, owner interactive acceptance, independent software/security/professional review, office/field acceptance and release remain separate. M4 supplies ordered segment IDs/lengths and shared-segment cable occupancy later; M5 tracks affected devices/segments/circuits and old/new assignments; M6 consumes the shared records for reports, wire-pull sheets and affected-sheet reissue lists. None of those later behaviors is implemented here. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
