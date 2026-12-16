# Milestone 3 independent review and acceptance checklist

**Candidate:** Task 14 implementation `29791944005f35f1cafda3ae7d67e57bf1e667d0`; reviewers must also record the exact documentation-closeout commit supplied for review
**Branch / PR:** `dev/0.4.0-incomplete` retained / PR #6 merged by owner as `3270a5ac1eec27bf640c31ea87d9c5e383266068`; merge tree matches `ae5713cccecbff79818d738522e739951b6d6a0b`

**Automated code review:** Codex completed `ae5713c` with no findings/unresolved findings; no security review was recorded
**Application / specification / project schema:** 0.4.0 / 0.1.0 / 1

Use only synthetic projects, accounts, documents, and products. Record the exact reviewed commit and artifact hashes. Do not retain credentials, recovery material, customer data, licensed standards, or manufacturer source PDFs in this file or Git. A software test or owner checklist decision is not independent professional, security, AHJ, or release approval.

## 1. Independent software review — Pending

**Reviewer / identity:** Pending  
**Reviewed commit:** Pending  
**Decision / findings:** Pending

- [ ] Inspect canonical JSON/SHA-256 boundaries, strict source/fact/package contracts, exact compatibility matching, and verification precedence.
- [ ] Inspect separate catalog SQLite initialization, attachment staging/recovery, immutable publication, optimistic drafts, G3/G4 separation, rollback, and non-overwriting backup/restore.
- [ ] Inspect API authentication, Admin-only mutations/downloads, exact Origin/JSON checks, request limits, per-account rate limits, sanitized errors, and independent catalog lifecycle.
- [ ] Inspect schema-1 project pins, authority/lease/revision checks, strict sealed selections/runs, server recomputation, historical-run immutability, corrupted-evidence read-only behavior, and historical import.
- [ ] Recalculate independent electrical fixtures and inspect exact Decimal boundaries, five outcomes, raw-limit/Studio-policy separation, and unresolved code-profile findings.
- [ ] Exercise explicit catalog application, mixed provenance, staleness, read-only comparison, staged/canceled upgrades, global rollback isolation, encrypted restore, and offline replay.
- [ ] Inspect packaged startup/restart, coverage loading, synthetic publication/calculation/replay, catalog retention choices, and disposable installer evidence.
- [ ] Record findings and a separate decision. Do not infer approval from a green CI job.

## 2. Independent security review — Pending

**Reviewer / identity:** Pending  
**Reviewed commit / scope:** Pending  
**Decision / findings:** Pending

- [ ] Review authentication/authorization and project isolation on catalog, comparison, import, export, attachment, and project-engineering routes.
- [ ] Review malicious/malformed JSON and PDF handling, request/resource bounds, rate limiting, Origin/host checks, error/audit sanitization, and untrusted URL behavior.
- [ ] Review catalog corruption isolation, attachment path/name handling, symlink/reparse-point retention guards, and non-overwriting recovery.
- [ ] Review evidence integrity, replay mismatch behavior, privilege/lease checks, approval separation, and offline behavior.
- [ ] Review hosted scan scope/freshness and any critical/high findings independently; current counts and completed assessment are unknown.

## 3. Separate office workstation review — Pending

**Reviewer / workstation:** Pending owner-provided environment  
**Reviewed commit:** Pending  
**Decision / findings:** Pending

- [ ] Use the exact candidate on a separate authorized Windows workstation with synthetic data.
- [ ] Verify private HTTPS sign-in, role/read-only enforcement, catalog APIs/rate limits, project visibility, leases, staged upgrades, and audit behavior.
- [ ] Verify standalone/office result parity, disconnected handling, catalog-unavailable behavior, and saved-run replay without external requests.
- [ ] Record certificate, browser, deployment, and recovery observations without retaining secrets.

## 4. Qualified fire-alarm professional source/rule review — Pending

**Reviewer / qualifications/reference:** Pending  
**Reviewed evidence/package digests:** Pending  
**Decision / findings:** Pending

- [ ] Review exact source identities/revisions, original-byte hashes, pinpoints, units, conditions, exceptions, currentness, applicability, and lawful-use limits.
- [ ] Review the owner Task 13 closeout without treating it as signed package-level G3 or professional G4 evidence.
- [ ] Resolve or retain the IPA battery manual/calculator discrepancy and workbook rounding limitation.
- [ ] Review exact board/firmware/settings and conditional compatibility evidence; all five real candidates remain disabled in this checkpoint.
- [ ] Review independent electrical derivations, five-outcome mappings, Studio reserve separation, and unresolved Indiana/NFPA findings.
- [ ] Record any professional attestation separately against the exact immutable package digest and scope.

## 5. Real-equipment field acceptance — Per job, not performed

Task 13 assigns real-equipment end-to-end acceptance to field testing on every job. It is not a software completion check and was not performed for M3.

- [ ] Record job, exact panel/appliance revisions, board/firmware, circuits, settings, and approved test plan.
- [ ] Record test results, discrepancies, corrective work, and retest evidence.
- [ ] Record responsible tester, date, and applicable acceptance signatures.

## 6. Owner interactive synthetic acceptance — Pending

**Reviewer / date:** Pending  
**Reviewed candidate / installer SHA-256:** Pending  
**Decision / findings:** Pending

December 16 supplemental check: an agent-operated isolated Chromium session completed the Juniper Office initial-value, saved-edit/reload and fresh-copy sequence on `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`; see `evidence/juniper-office-sample.md`. The 9 Ah/8 Ah charger-limit warning remained visible. This does not mark this owner section complete and does not exercise the other acceptance rows below.

December 16 broader agent-operated checks used reviewed checkout `3867c204df87790f4e7ba40c37d1a16e0d2c6785`, synthetic fixtures, and disposable profiles without opening an owner profile or changing tracked source:

- `npx --no-install playwright test tests/catalog.spec.ts tests/catalog-worksheet.spec.ts tests/catalog-upgrades.spec.ts tests/catalog-offline.spec.ts --workers=1` passed all 12 scenarios covering source/PDF evidence, conflicts and recovery, compatibility/read-only denial, worksheet outcomes and staleness, staged upgrades/History, and offline/historical-copy behavior.
- `node --test tests/archives.test.mjs tests/projects.test.mjs tests/catalog-upgrade-api.test.mjs` passed all 17 tests covering encrypted restore, missing originals, corrupted-evidence read-only diagnosis, historical import, and independent rollback.
- `npx --no-install playwright test tests/history.spec.ts tests/import.spec.ts --workers=1` passed all 7 scenarios covering archive/export, interrupted-edit recovery, and document/project import behavior.
- `npm run package:windows` built the unsigned disposable bundle `artifacts/Studio-z6Fixg`. Its first packaged-test attempt rejected the agent-selected temporary directory for being inside the checkout. With only the temporary directory moved to an isolated workspace location, `node tests/package.mjs artifacts/Studio-z6Fixg` passed isolated dependencies, static assets, synthetic publication/calculation, restart persistence, validated historical import, and orderly shutdown. No implementation change was made.
- `node --test tests/setup.test.mjs` passed both installer safeguard tests. `pwsh -NoProfile -File windows/test-profile.ps1` passed all 16 retention combinations for current/legacy catalogs, managed sources, unrelated/external files, and linked paths. The full disposable installer workflow was not rerun locally; its two earlier successful GitHub-hosted runs are recorded in `evidence/m3.md` under “Task 14 hosted Windows and disposable-installer evidence.”

These results are agent-observed software evidence only. They do not check off the owner rows below, supply owner acceptance, or complete any independent software, security, professional, office, field, or release decision.

- [ ] Source reference/PDF import, fact comparison, conflicting/incomplete evidence, and interrupted publication recovery.
- [ ] Exact compatibility and read-only denial.
- [ ] Manual worksheet preservation, explicit catalog application, missing facts, explicit zero, mixed provenance, and staleness.
- [ ] Project impact preview/cancel/acceptance, missing originals, global rollback isolation, and History restoration.
- [ ] Export, encrypted restore, historical `.fads` import, offline recalculation/replay, and corrupted-evidence read-only diagnosis.
- [ ] Packaged restart and disposable installation/retention choices without opening an owner profile.

## 7. Release decision — Pending and blocked

**Owner / approver:** Pending  
**Exact candidate and evidence:** Pending  
**Decision:** Pending

No production release, update offer, installation over an existing owner profile, project migration, or PR merge is authorized by this checklist. All mandatory scope, upgrade, security, professional, office, and owner acceptance gates remain separately applicable.
