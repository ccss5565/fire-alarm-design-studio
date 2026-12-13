# Build order and dependencies

**Current** - 0.3.1 NEXT-08 cookie interruption and NEXT-09 authenticator interoperability are Verified on dev/0.3.1-incomplete. Local and hosted automated checks passed, and the owner reported Pass for interrupted-workspace resume, Google and Microsoft QR enrollment and later sign-in, manual enrollment, blocked-cookie setup/retry, and recovery-kit delivery on December 13, 2026. No secrets or recovery material were retained in evidence.

**NEXT-07** - Selectable read-only setup-code presentation, accessible Copy setup code, non-secret confirmation and secure clearing are implemented. The native launcher regression, all 48 Node tests and 21 Chromium scenarios passed. NEXT-07 is Implemented; awaiting interactive verification, not Verified.

**Next** - A fresh PR run is required after run 49169652689 passed all 48 Node tests but failed 2 of 21 Edge scenarios; its retention, packaging and installer steps did not run. Push run 49169647006 passed all 85 counted checks and the downloaded installer matches SHA-256 29E3BF72898E8E34B39B83A88753521A19A730AB74DCCF211906884895F2D356. After the fresh hosted runs, obtain NEXT-07 interactive mouse/keyboard copy, browser paste, successful and incorrect setup-code, confirmation and post-enrollment clearing acceptance. Implement NEXT-10 accurate launcher shutdown state separately with focused regression coverage and interactive Windows acceptance. Use the existing 0.3.1 draft PR 4 and keep each issue's verification distinct.

**Blockers** - No merge or release. Preserve the restored synthetic profile and all existing profiles. Preserve draft PRs 1, 2 and 4 unmerged. NEXT-07 hosted/interactive acceptance and NEXT-10 implementation/interactive acceptance remain pending. M2 independent review, professional engineering approval and the separate office test remain open.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
