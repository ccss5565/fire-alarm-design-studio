# Build order and dependencies

**Current** - All eight M4 tasks and five Codex corrections are complete. Owner merged PR #7 as `1870df5924da4b3046ff33b6e54e5f1a9791751c`; its tree `12bac70f55c26a214dd86e8f517edc659c7e4e57` exactly matches reviewed head `644f9eae4baf360a40d2b83f5c617e541372a8e0`. Parents are `3270a5ac1eec27bf640c31ea87d9c5e383266068` and `644f9eae4baf360a40d2b83f5c617e541372a8e0`. `dev/0.5.0-incomplete` is retained. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Owner interactive synthetic acceptance using `evidence/m4.md`, then separate independent software and security review. Qualified professional, office, field and release gates remain pending. Preserve deferred routing/circuit/optimization scope. The milestone merge is development history only, not a release or engineering approval.

**Verification** - Codex issue comment `7756908977` found no major issues on `644f9eae4b`, with no new inline findings; no security review was recorded. Hosted push 49700849100/job 153097539947 and PR 49700859831 attempt 2/job 153101964572 each passed TypeScript, production build, 200/200 Node tests, 47/47 Chromium scenarios, all 16 retention combinations, packaged backend/replay and disposable install/upgrade/reinstall/uninstall checks. Exact-head fresh-clone recovery matched GitHub commit/tree and 217 tracked files and passed the same software totals plus status/diff/integrity checks. The first PR attempt's unchanged enrollment fixture failed with `route.fetch` ECONNREFUSED after 46 other browser passes; attempt 2 passed with no code/test changes. Logs are in `artifacts/diagnostics/m4-autosave-hosted-push.log`, `m4-autosave-hosted-pr.log`, `m4-autosave-hosted-pr-rerun.log`, and `m4-autosave-recovery.log`.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
