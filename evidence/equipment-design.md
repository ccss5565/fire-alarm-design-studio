# 0.6.0 catalog-first equipment-review design evidence

## December 16, 2026 · Written specification checkpoint

- Branch/worktree: `dev/0.6.0-incomplete` in `artifacts/worktrees/equipment-0.6.0`.
- Verified base and initial local head: `4fab9c4339c82d705c88effcf2c431b46a365eb1`, matching `origin/dev/0.5.0-incomplete` after fetch. `origin/main` was `1870df5924da4b3046ff33b6e54e5f1a9791751c`.
- Specification: `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md`.
- Application/source specification/project schema: `0.6.0` / `0.1.0` / `1`; no project or catalog database migration.
- Status: design direction owner-approved in sections; written specification awaiting owner review. Implementation planning and implementation remain separately gated.
- PR #7 and `dev/0.5.0-incomplete` are untouched. A separate 0.6.0 draft PR is required after private push.

## Approved design boundaries

- Review contains Equipment and Issues. Equipment selects panel manufacturer, exact panel model, and installed-catalog-only device suggestions with descriptive search.
- “Suggested” means potentially applicable documented panel relationship, not best or final settings/count/topology compatibility.
- Exact model selection initially targets matching project symbols; individual devices can be deselected, different settings require separate groups, and newly placed devices are not silently included.
- Selected project device IDs supply installed counts. Available panel/device facts populate supported electrical values automatically; no electrical transcription is required in Simple mode.
- Advanced manual editing remains an explicit exception with manual/mixed provenance. Existing manual values/sources become previous-value evidence.
- One candidate contains the worksheet selection and one sealed selection per affected device, exact pins/sources/compatibility/settings/assignments, complete recalculated evidence, and one project revision.
- Missing facts remain unavailable and create Issues, never zero. Partial optional facts differ from failed required group validation; one failed group rejects the whole Apply.
- Cancel/close/Escape write no project or interrupted draft. Read-only inspection is allowed; server authorization remains authoritative. Failure/conflict preserves the preview and exact stored bytes with no automatic retry.
- Panel changes do not silently reassign devices; dependent current evidence/results become stale pending explicit review/reapplication.
- Synthetic installed packages and independent arithmetic fixtures are required. Real candidates remain disabled under existing evidence/review gates.

## Self-review record

The specification was checked for shortlist-versus-final-compatibility ambiguity, partial-fact versus failed-group behavior, complete multi-group calculation provenance, atomic server validation, no-write cancellation, panel-change staleness, read-only authorization, offline replay, independent arithmetic, scope creep, and unfinished implementation claims.

The existing `currentRunBasis` latest-selection assumption is explicitly identified for correction/generalization. Self-review also resolved the Apply-dismissal ambiguity: dismissal controls are disabled while a request is pending, while a settled failure retains the candidate for inspection and explicit restaging. No implementation plan or code change is included.

## December 16, 2026 · Independent specification review and supply-fixture correction

- The written specification was reviewed against the actual source at remote-matched `bfffd3c86ed7a7f83c1438e5a6673e5c5c8ad92e`.
- Verified accurate: every §2 code reference and line range (`Editor.tsx` Review modal, `CatalogSelection.tsx` six free-text settings and manual count, `engineeringActions.ts:48-106` and `:149-254`, allowed worksheet/device mappings); the §2.3 `currentRunBasis` latest-selection settings/fact bleed (`engineeringActions.ts:348-387`); the §7.2 flat `RunContext.settings` record (`shared/engineering.ts`) that cannot represent multiple groups; and the §8.3 `acceptPlacement` success-only versus `acceptUpgrade` candidate-before-success transaction contrast (`src/useProject.ts`).
- Battery fixture arithmetic independently re-derived and confirmed: 154/394 mA totals, 3.696 + 0.197 = 3.893 Ah raw, 4.6716 Ah adjusted, 5.13876 Ah required, 1.86124 Ah remaining; deselected variant 3.618 Ah raw, 4.77576 Ah required, 2.22424 Ah remaining. Reserve semantics (`limit × 0.1`) match `continuousCapacity`.
- Correction (owner-approved review finding): the original §12.2 supply fixture excluded the retained 50 mA base auxiliary load, but `shared/electrical.ts` `calculate()` composes supply used as auxiliary-used plus worksheet other plus device other/NAC/SLC. The fixture now uses engine-consistent values: supply used 264 mA, remaining 1,536 mA; deselected variant 194 mA, remaining 1,606 mA. The fixture also now states worksheet `other` is an explicit 0 mA so the supply sum is available rather than null.
- Review-session re-verification at `bfffd3c` under the recorded Node 24.19.0 binary: TypeScript passed, production build passed, 198/200 Node tests passed, 47/47 Chromium scenarios passed, zero skips. Both Node failures are `spawnSync pwsh ENOENT` in `tests/office.test.mjs`; PowerShell 7 was unavailable in this session (previously recorded environmental limitation, no code regression). The session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime, so verification steps were invoked directly with the 24.19.0 binary. Log: `artifacts/diagnostics/spec-review-baseline.log`.
- The corrected written specification was explicitly owner-approved on December 16, 2026 ("approved"). This records written-specification approval only.
- The test-first implementation plan `docs/superpowers/plans/2026-12-16-catalog-first-equipment-review.md` was prepared above remote-matched `b6226ada792a4de26252fbf2c9b2daa80a6f9342` and awaits explicit owner approval. Eight inline tasks cover contracts/fixtures, shortlist/settings/fact resolution, deterministic candidate application against the corrected §12.2 arithmetic, additive multi-group `settingGroups` run context with group-aware staleness, the server `equipment` intent, the success-only `acceptEquipment` transaction, the tabbed Review → Equipment UI, edge/failure browser coverage, and verification/recovery/handoff. Plan self-review recorded spec coverage and type consistency. No production code changed; no implementation is authorized yet.

## Observed verification

Clean pre-edit baseline using Node `24.19.0` and PowerShell `7.5.4`:

- `npm ci --ignore-scripts`: 83 packages installed, zero reported vulnerabilities.
- TypeScript and production build: passed.
- Node: 200/200 passed, zero failed/skipped.
- Chromium: 47/47 passed, zero failed/skipped.
- `npm run status -- --check` and `git diff --check`: passed.
- Log: `artifacts/diagnostics/equipment-design-baseline.log`.
- Existing nonfatal warnings: chunk size, Lucide `use client`, static/dynamic `placementDecisions` import, and NO_COLOR/FORCE_COLOR.

Final design-checkpoint verification using Node `24.19.0` and PowerShell `7.5.4`:

- `npm run status`: passed.
- TypeScript and production build: passed.
- Node: 200/200 passed, zero failed/skipped.
- Chromium: 47/47 passed, zero failed/skipped.
- `npm run status -- --check` and `git diff --check`: passed.
- Log: `artifacts/diagnostics/equipment-design-checkpoint.log`.
- Existing nonfatal warnings remain: chunk size, Lucide `use client`, static/dynamic `placementDecisions` import, and NO_COLOR/FORCE_COLOR.

Commit SHA, remote SHA comparison, and draft PR: **Pending**. These verification results cover the inherited application and documentation consistency only; they do not verify the proposed Equipment behavior or close any requirement/acceptance gate.

## December 16, 2026 · Implementation record moved

Implementation evidence for the owner-approved plan now lives in `evidence/equipment.md`: per-task red/green record, recorded deviations, observed verification at implementation head `787f401cfa53d0fbefccccf126bd6b2e7438ef4b`, and the owner synthetic acceptance checklist (all Pending).
