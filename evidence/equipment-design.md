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
