# Build order and dependencies

**Current** - M1 remains open for GitHub enforcement on private main and confirmation of the review rule. Do not change plan, visibility or ownership without explicit owner authorization.

**Next** - Check the fresh push and PR jobs for this documentation checkpoint. Recheck GitHub enforcement of independent review and the Windows verification check on private main when available. Keep the second-workstation office test pending at the owner's request. Preserve draft PR 1 and installed c6c2944. M2 still depends on M1.

**Blockers** — The current private GitHub plan does not enforce main protection. See [recovery evidence](evidence/recovery.md). Separate qualified engineering, licensing, security and owner reviews remain open.

1. M1 needs Node 24, a Windows CI runner and checks on each PR. Verify recovery before any migration.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
