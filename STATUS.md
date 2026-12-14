# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [0f50a08](https://github.com/ccss5565/fire-alarm-design-studio/commit/0f50a0880c1674910ace42c5a0794aaf444f4de7). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

December 14 M3 Task 12 snapshot-only saved-run recovery is implemented above Task 11 documentation bd48a05. Implementation 0f50a08 was privately pushed and remote-matched. Strict sealed-run replay, pre-save reproduction, encrypted restore without global catalog/original PDFs, historical-copy import with retained aliases, read-only diagnosis/export and standalone/private-HTTPS parity are implemented. Red tests confirmed missing replay, import and UI behavior; one archive fixture was corrected to damage the run snapshot itself. Final complete verification passed TypeScript, all 146 Node tests, production build and all 33 Chromium scenarios with zero failures or skips. Status, repository and diff checks passed. No real-source approval, application version change or project schema migration.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - Task 12 snapshot-only saved-run reproduction, encrypted restore, historical-copy import and standalone/office parity is implemented at 0f50a08, privately pushed and remote-matched. Application 0.4.0, specification 0.1.0 and project schema 1 remain unchanged. Tasks 1–12 have complete local verification.

**Next** - Begin Task 13 real-source validation and end-to-end NAC acceptance in a disposable synthetic profile. Preserve immutable evidence, G3 source comparison and separate G4 review; do not enable any real candidate or pairing without exact authoritative evidence and required independent review.

**Verification** - Red tests confirmed missing replay, import and historical UI behavior; one malformed-archive fixture was corrected to damage the run snapshot itself. Final complete verification passed TypeScript, all 146 Node tests, production build and all 33 Chromium scenarios with zero failures or skips. Status, repository and diff checks passed.

**Review gates** - All five candidates remain disabled and all 25 coverage rows remain visible. The preferred IPA-4000 and HS-24WR pairing needs independent model-specific panel-key and exact appliance-suffix evidence. G3, G4 and independent source review remain open. Preserve project profiles and installations.

**Blockers** - Authoritative currentness/retention/applicability, exact identity links, Indiana adoption and professional mappings remain open. Independent engineering, source, office-workstation, security and release decisions are separate. No project migration, installation, merge or release.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
