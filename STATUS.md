# Development status

Application 0.4.0 · specification 0.1.0 · **Pre-production, release blocked**

5 of 223 source requirements verified (2.2%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 148
- In progress — 64
- Awaiting verification — 6
- Verified — 5
- Blocked — 0

## Last recorded evidence

Last confirmed remote checkpoint [cc67a7b](https://github.com/ccss5565/fire-alarm-design-studio/commit/cc67a7b78bec6d2699aacd0b8adfe0055a15f831). Newer work needs separate verification.

| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [Run 49200953233](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200953233) | 8c810ba (Earlier or different build) | 2026-12-14 02:53:04 | PR (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |
| [Run 49200948583](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49200948583) | 8c810ba (Earlier or different build) | 2026-12-14 02:52:43 | Push (50 Node, 21 Edge, 16 retention) | 87 | 0 | 0 | 0 |

December 14 M3 Task 2 above verified Task 1 checkpoint cc67a7b. Exact model/compatibility and durable coverage contracts were implemented test-first. Red checks confirmed missing exports/module and caught an exact-prohibition fall-through, now corrected. All 21 focused catalog/compatibility/coverage tests and TypeScript pass. public/coverage.json retains 14 panel/system and 11 device/accessory rows, five disabled G0 candidates and the preferred pairing with no compatibility claim. Full task-boundary verification passed TypeScript, all 71 Node tests, production build and all 21 Chromium scenarios with zero failures or skips. No real manufacturer fact, application version change or database migration.

High and critical issue counts unknown. Scan date unavailable. No completed security assessment recorded.

## Work queue

**Current** - Task 2 exact compatibility and the complete durable coverage registry are implemented above verified Task 1 checkpoint cc67a7b. Application 0.4.0, specification 0.1.0 and project schema 1 remain unchanged.

**Next** - Commit and privately push fully verified Task 2, then begin Task 3 separate catalog storage and recovery tests. Preserve G3 source comparison and separate G4 review; real-source entry and acceptance remain Task 13 work.

**Verification** - The recovered baseline at remote 0162abe passed TypeScript, all 50 Node tests, production build and 21 Chromium scenarios with zero failures or skips after the workspace-local PowerShell runtime was supplied. The initial run had one `spawnSync pwsh ENOENT` environmental failure and otherwise passed 49 Node tests, TypeScript, build and all browser scenarios. Clean installation added 83 packages with zero reported vulnerabilities. Rerun verification after tracked edits and confirm newer hosted runs against the actual branch SHA.

**Review gates** - All five candidates remain disabled and all 25 coverage rows remain visible. The preferred IPA-4000 and HS-24WR pairing needs independent model-specific panel-key and exact appliance-suffix evidence. G3, G4 and independent source review remain open. Preserve project profiles and installations.

**Blockers** - Authoritative currentness/retention/applicability, exact identity links, Indiana adoption and professional mappings remain open. Independent engineering, source, office-workstation, security and release decisions are separate. No project migration, installation, merge or release.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
