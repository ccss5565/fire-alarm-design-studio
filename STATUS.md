# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [64cb1c5](https://github.com/ccss5565/fire-alarm-design-studio/commit/64cb1c5076c61a09aa4b540c03cb1e072543b475). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

December 14 M3 Task 3 above verified Task 2 checkpoint 64cb1c5. Separate version-1 catalog SQLite storage, recoverable PDF attachment staging and verified non-overwriting backup/restore were implemented test-first. Red checks confirmed both modules were absent. All 19 focused tests and TypeScript pass. Existing project bytes/schema remain unchanged; exact attachment bytes, metadata-only recovery and digest tamper rejection are covered. Full verification passed TypeScript, all 79 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. No real source bytes, manufacturer approval, application version change or project schema migration.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - Task 3 separate catalog storage, attachment recovery and verified backup/restore are implemented above verified Task 2 checkpoint 64cb1c5. Application 0.4.0, specification 0.1.0 and project schema 1 remain unchanged.

**Next** - Commit and privately push fully verified Task 3, then begin Task 4 immutable drafts, publication, corrections, exact review attestations and rollback. Preserve G3 source comparison and separate G4 review; real-source entry and acceptance remain Task 13 work.

**Verification** - Task 3 focused verification passed all 19 catalog/store/recovery tests and TypeScript. Full verification passed TypeScript, all 79 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. The first implementation run exposed missing source-directory initialization and PDF-validation wording; both were corrected. One initial restore error did not recur in ten isolated repetitions or subsequent focused/full runs. Run status/diff checks and confirm the private remote SHA at the checkpoint.

**Review gates** - All five candidates remain disabled and all 25 coverage rows remain visible. The preferred IPA-4000 and HS-24WR pairing needs independent model-specific panel-key and exact appliance-suffix evidence. G3, G4 and independent source review remain open. Preserve project profiles and installations.

**Blockers** - Authoritative currentness/retention/applicability, exact identity links, Indiana adoption and professional mappings remain open. Independent engineering, source, office-workstation, security and release decisions are separate. No project migration, installation, merge or release.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
