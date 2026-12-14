# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [12346b8](https://github.com/ccss5565/fire-alarm-design-studio/commit/12346b80d5d90f37ea01c89bdd410793fde06206). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

December 14 M3 Task 4 above verified Task 3 checkpoint 12346b8. Immutable drafts/publication/imports, separate G3/G4 history, audit and rollback were implemented test-first. All 17 focused package/storage/recovery tests and TypeScript pass. Full verification is incomplete: 87 of 88 Node tests passed; only the pre-existing native clipboard harness failed three times with ExternalException. A separate non-content clipboard read succeeded. Production build and all 21 Chromium scenarios passed separately. Task 5 has not started. No real source bytes, manufacturer approval, application version change or project schema migration.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - Task 4 immutable drafts, publication, imports, separate G3/G4 history and rollback are implemented above verified Task 3 checkpoint 12346b8. Application 0.4.0, specification 0.1.0 and project schema 1 remain unchanged. Task 4 is not fully verified and Task 5 has not started.

**Next** - Preserve the incomplete private checkpoint, resolve the Windows clipboard failure and rerun complete verification. Only after a green 88-test full run may Task 4 be marked complete and Task 5 authorized catalog APIs begin. Preserve G3 source comparison and separate G4 review; real-source entry and acceptance remain Task 13 work.

**Verification** - All 17 focused package/storage/recovery tests and TypeScript pass. The full Node run passed 87 of 88 tests; the pre-existing native clipboard harness failed three times with `ExternalException`, while a separate non-content clipboard read succeeded and the other launcher test passed. Production build and all 21 Chromium scenarios passed separately. No full-verification pass is claimed. Run `npm run status -- --check && npm run verify && git diff --check` after Windows clipboard access is reliable.

**Review gates** - All five candidates remain disabled and all 25 coverage rows remain visible. The preferred IPA-4000 and HS-24WR pairing needs independent model-specific panel-key and exact appliance-suffix evidence. G3, G4 and independent source review remain open. Preserve project profiles and installations.

**Blockers** - Authoritative currentness/retention/applicability, exact identity links, Indiana adoption and professional mappings remain open. Independent engineering, source, office-workstation, security and release decisions are separate. No project migration, installation, merge or release.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
