# 0.6.0 catalog-first equipment review — independent review summary

Prepared December 17, 2026 for independent software/security review of `dev/0.6.0-incomplete` at `9114d7619c8223d9288747edc955e584338ddf6b` (tree `f22382a822bf87ec55827659aabf38d225ee097b`, 228 tracked files), draft PR #9 against `main` (unmerged).

## Scope

- Specification: `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md` (owner-approved).
- Plan: `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` (owner-approved), executed inline in eight tasks without subagents.
- Application/source specification/project schema: `0.6.0` / `0.1.0` / `1`; no project or catalog database migration.
- All catalog content is synthetic (`Synthetic` manufacturer, `TEST-*` models). No real manufacturer data, production NFPA content, real-equipment enablement, or professional approval.

## What the feature does

Review → (now top-level) **Equipment** dialog lets a user pick an installed-catalog panel and per-use device models, previews the resulting power estimate and compatibility evidence without saving, and applies it through a success-only transaction. The server re-derives the result from installed evidence only (exact pinned package revision, per-group final compatibility, one sealed selection per target with previous-value evidence, whole-project structural equality) and rejects anything else. Selections are sealed snapshot envelopes verifiable offline via `verifyEngineeringIntegrity`.

## Implementation record

- Tasks 1–8 red/green record, deviations, and verification: `evidence/equipment.md` (Task-by-task table).
- Key shared code: `shared/equipment.ts` (contracts, shortlist/settings, candidate application, run context), `shared/engineering.ts` (additive `settingGroups`).
- Server: `server/engineering.ts` `validateEquipmentAcceptance`, `server/api.ts` save command with at-most-one-of upgrade/placement/equipment.
- Client: `src/Equipment.tsx`, `src/useProject.ts` `acceptEquipment`, `src/Editor.tsx` toolbar dialog, `src/ui.tsx` intent mapping.

## Owner acceptance (December 16–17, 2026)

All 10 checklist items verified interactively (`evidence/equipment.md`), including offline independent verification of the owner's exported backup (zero findings). Post-acceptance owner-driven changes, each verified and checkpointed:

1. Visible **Estimated power** heading; saved-evidence list shows labeled targets ("HS-01 · Synthetic TEST-HS-A rev 1"), collapsed by default; internal device-ID suffixes removed; panel documented values rendered with labels and spacing.
2. Equipment moved from a Review tab to its own top-level toolbar dialog; Review is issues-only. **Place smoke detectors** retained as the auto-placement entry.
3. Saved indicator shows live elapsed time ("Saved just now" → clamped "Saved 1 hour ago").
4. Red alert styling for unassigned-device/prohibited/panel-changed alerts; **Apply equipment** confirms by name when unassigned new devices remain (cancel writes nothing; confirm applies with them untouched).
5. Temporary authenticator bypass `STUDIO_FACTOR=off` for acceptance only — direct password sign-in when set; off by default; recorded as not for shipping enabled.
6. Owner decision: re-applying equipment **supersedes** the previous selection per target instead of appending duplicates. A latent server bug was found and fixed during this work: the selection-immutability check called `same(undefined, …)` ("Unsupported canonical value") on any removed selection, masking the validation error and blocking every replacement path.

A test-only race was also fixed (deselection scenario proceeded to Apply during an in-flight autosave; the client guard correctly refused — no application code changed).

## Verification at the review head

Local and fresh-clone recovery (`artifacts/worktrees/recovery-review`, `evidence/recovery.md`):

- TypeScript `--noEmit`: clean. Production build: clean (existing nonfatal warnings only).
- Node: 217 pass / 2 fail — both the recorded environmental `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs` (PowerShell 7 unavailable this session).
- Chromium: 59/59, zero skips.
- Recovery clone matched independent GitHub commit/tree IDs (228 files), `npm ci --ignore-scripts` zero vulnerabilities, same test totals, status/diff checks and `git fsck --full` clean.
- Hosted Windows checks on PR #9: **success** at head `d37232bd009589fb37ac664773df5acae94d7367` (two "Windows verification" runs, completed 2026-12-17 ~18:33 UTC). Earlier heads `29a6687` and post-acceptance heads were also local-verified.

## Security-relevant notes for the reviewer

- New server trust boundary: the `equipment` save intent; validation is server-authoritative over installed catalog evidence with digest recomputation and structural equality.
- `STUDIO_FACTOR=off` bypasses second-factor verification entirely when set (setup/login issue direct sessions). It is opt-in, undocumented in user-facing copy, and intended for local acceptance only — reviewer should confirm it cannot be enabled accidentally in packaged builds.
- Sealed selections remain immutable except through server-authorized replacement (equipment supersede, upgrade comparison).

## Independent review outcome (December 17, 2026)

Independent software/security review completed with **no changes requested**. Owner confirmed completion.

## Open gates (all unauthorized)

Merge of PR #9, release, migration, production NFPA content, real-equipment enablement, and qualified professional approval. A passing test suite, owner acceptance, and independent review are not engineering approval.
