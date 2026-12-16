# Build order and dependencies

**Current** - All eight M4 tasks are complete on `dev/0.5.0-incomplete`; two Codex P2 review findings are fixed above remote-matched `ea5bfd5c9356dce7489c129abc9423aa3c736fcc`. Ghost conversion now shares 40-digit engine precision, and exact historical restores retain original Room-confirmation attribution without weakening polygon/Room validation. PR #7 remains open/unmerged. Application metadata is 0.5.0; specification/schema remain 0.1.0/1. No migration.

**Next** - Complete clean verification and final evidence, commit/push/fetch/compare the review fixes, request and inspect another Codex review, then rerun hosted Windows and fresh-clone recovery. Merge PR #7 with a merge commit only after no unresolved findings and green checks; retain the version branch. Owner synthetic acceptance and independent software/security/professional/office/field/release gates remain separate. Preserve deferred routing/circuit/optimization scope.

**Verification** - Review RED/green logs are `artifacts/diagnostics/m4-review-precision-red.log`, `m4-review-restore-red.log`, `m4-review-placement-green.log`, and `m4-review-restore-green.log`. Focused 29/29 placement tests, the second-editor restore scenario, and TypeScript pass. Complete clean verification passed TypeScript, production build, 199/199 Node tests and 44/44 Chromium scenarios with zero failures/skips; output is `artifacts/diagnostics/m4-review-clean-verify.log`. Follow-up hosted/recovery results are pending. Earlier candidate `8607a0a10132482e67834bb4eb6ac07766a68b7e` passed 198/198 Node, 44/44 Chromium, all 16 retention combinations and packaged checks, but does not include these review fixes.

**Review gates** - See evidence/m3-source-validation.md §21. No signed package-level G3 or professional G4 attestation was created. All five real candidates remain disabled. Preserve original source limitations, firmware applicability and the battery discrepancy. No production release or migration.

1. M1 foundation verified on Node 24 and hosted Windows. Keep running CI on PRs and verifying recovery before migrations.
2. M2 needs M1. Preserve originals, import and calibrate images, PDFs and DXFs, trace geometry on multiple floors (FAS-034–037, 114).
3. M3 needs M2 and authoritative inputs. Catalog provenance, rule states, independent electrical reference values and policy margins (FAS-040–051, 115, 135–157, 263–266, 276–279).
4. M4 needs M3. Offline generation, manual editing, locked routes, optimization, explainability, proposals and simulation (FAS-054–060, 116, 125–133, 159–174, 286–287).
5. M5 needs M2–4. Survey, specifications, revisions, correction and record workflow (FAS-063–065, 117, 182–184, 269–273).
6. M6 needs M3–5. Vector sheets, reports, schedules, submittals and templates (FAS-068–079, 118, 177–178).
7. M7 needs versioned APIs. Server authorization, resources, provider permissions, MCP, updates and recovery (FAS-082–093, 119, 233–260, 282–283, 290–294).
8. M8 needs all prior gates. Independent review, actual upgrades, offline validation and release audit (FAS-106–110, 120, 186–187, 201–217, 297, 301–314).
