# M6 Spatial Device Placement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, inline, red-first, without subagents. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the placement engine from smoke-only to heat, strobe, horn/strobe and pull stations with honest per-family coverage overlays, per the owner-approved specification `docs/superpowers/specs/2026-12-17-m6-spatial-device-placement-design.md` (approved December 17, 2026, checkpoint `ab50c4d664e2cfcf77d796785a0a94e2ed37a3fc`).

**Architecture:** One engine, per-family strategies dispatched by the rule-package definition `operation`. Smoke behavior is preserved verbatim. Strobe coverage ratings and mounting are catalog model facts (`fieldPath: 'coverage.visibleAreaSqFt'` unit `sq ft`; `fieldPath: 'mounting'` value `wall` | `ceiling` as a sourced textual fact) — no catalog schema change. Wall-mount strobes place along walls; ceiling-mount place on a centered coverage grid. Sleeping-area rooms (user-attested per proposal) require horn/strobe models with a low-frequency tone fact (`fieldPath: 'audible.tone'`, value `low-frequency-520hz`) — a selection constraint, never an audibility claim. Pull stations are placed adjacent to `Door` routes crossing the Room boundary. Coverage overlays are a view preference rendering per-device coverage geometry; gaps stay visibly uncovered.

**Tech Stack:** TypeScript (strict), zod, decimal.js, React, Playwright Chromium (`channel: msedge`), Node test runner.

## Global Constraints

- Application `0.9.0`; source specification `0.1.0`; project schema `1` — **no migration**.
- Branch `dev/0.9.0-incomplete`, worktree `artifacts/worktrees/spatial-0.9.0`; all commands run there with the recorded Node 24.19.0 binary `C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (the PATH `node` is the Kimi Electron shim — never use it).
- Rebuild `dist` before any Playwright run after UI source changes: `"$NODE" node_modules/vite/bin/vite.js build && "$NODE" scripts/icons.mjs && "$NODE" scripts/ocr-assets.mjs && "$NODE" scripts/cache.mjs`.
- No invented values: every placement parameter comes from an installed rule package definition or a catalog model fact; missing → finding, never a default.
- Spec Amendment 1 (owner directive December 17, 2026): ceiling-mount strobes via the model `mounting` fact with a dedicated `ceiling-strobe-coverage` operation; sleeping-area rooms (user-attested) require low-frequency-tone models for horn/strobes — a selection constraint with a blocking finding, not an audibility claim.
- No audibility claims anywhere (no dB, no audible overlay, no audible copy; the low-frequency tone fact governs model eligibility only).
- All catalog/rule content stays synthetic (`Synthetic` manufacturer, `TEST-*` models).
- No real manufacturer data, production NFPA content, real-equipment enablement, or professional approval. `STUDIO_FACTOR=off` stays off.
- Every task: update CHANGELOG.md in the same commit; `git push origin dev/0.9.0-incomplete` and confirm `git rev-parse HEAD` == `git rev-parse origin/dev/0.9.0-incomplete`.
- Baseline (already green): Node 229 pass / 2 fail (both recorded environmental `spawnSync pwsh ENOENT` in `tests/office.test.mjs`), Chromium 68/68 zero skips. Every task must end at the same environmental-only failures with the new tests added to the passing counts.

## File Structure

- `shared/rules.ts` — per-operation placement definition schema (Task 1).
- `shared/placement.ts` — family strategies, generalized proposal/decision schemas, `generatePlacement` dispatcher (Task 2).
- `shared/placementDecisions.ts` — per-family acceptance builder + reproduction (Task 3).
- `server/engineering.ts` — generalized `validatePlacementAcceptance` (Task 3).
- `src/Placement.tsx` — family-aware dialog (Task 4).
- `src/placementActions.ts` — per-family package loading (Task 4).
- `src/Editor.tsx` — Place devices toolbar flow (Task 4); Review aggregation additions (Task 5).
- `src/Sheet.tsx` — coverage overlay rendering + legend (Task 5).
- `src/main.tsx` — coverage overlay preference (Task 5).
- `tests/placement-families.test.mjs` — Node contract/strategy/acceptance/server tests (Tasks 1–3).
- `tests/placement-families.spec.ts` — Chromium scenarios (Tasks 4–6).

---

### Task 1: Per-operation placement definitions in `shared/rules.ts`

**Files:**
- Modify: `shared/rules.ts:99-131` (`placementDefinitionSchema`)
- Test: `tests/placement-families.test.mjs` (create)

**Interfaces:**
- Consumes: existing `placementConstraintSchema`, `factSchema` (unchanged).
- Produces: `placementOperationSchema` (`z.enum(['rectangular-smoke-grid','rectangular-heat-grid','wall-strobe-coverage','ceiling-strobe-coverage','exit-adjacent-pull-station'])`), `type PlacementOperation`; amended `placementDefinitionSchema` whose `constraints` fields are per-operation (see code). Later tasks import both.

- [ ] **Step 1: Write the failing test**

Create `tests/placement-families.test.mjs`:

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placementDefinitionSchema, placementOperationSchema } from '../shared/rules.ts'

const fact = (value) => ({
  id: `fact-${value}`, revision: 1, subjectId: 'subj', fieldPath: 'placement.spacing',
  value, unit: 'ft', conditions: null, source: null, locator: null, excerpt: null,
  applicability: [], exceptions: [], unresolvedQuestions: [], extraction: 'manual-transcription',
  verification: { state: 'verified' }, verifier: null, verifiedAt: null, reviewNote: null,
  supersedes: null, supersededBy: null,
})
const constraint = (value) => ({ value, unit: 'ft', fact: fact(value) })
const base = {
  id: 'def-1', packageId: 'pkg', revision: 1,
  digest: 'a'.repeat(64), title: 'Definition', kind: 'adopted-code',
  sources: [], applicability: {}, exceptions: [], unresolvedConditions: [],
  explanation: 'x', professionalReview: 'none',
  verification: { state: 'verified' }, jurisdiction: null, adoptedEdition: null,
  amendments: [], effectiveApplicability: null,
}

test('grid operations require the four spacing constraints and reject adjacencyRadius', () => {
  const grid = {
    ...base, operation: 'rectangular-heat-grid', operationVersion: 1,
    constraints: {
      spacingU: constraint('25'), spacingV: constraint('25'),
      wallU: constraint('12.5'), wallV: constraint('12.5'),
    },
  }
  assert.equal(placementDefinitionSchema.safeParse(grid).success, true)
  const withRadius = { ...grid, constraints: { ...grid.constraints, adjacencyRadius: constraint('5') } }
  assert.equal(placementDefinitionSchema.safeParse(withRadius).success, false)
  const missing = { ...grid, constraints: { spacingU: constraint('25') } }
  assert.equal(placementDefinitionSchema.safeParse(missing).success, false)
})

test('strobe coverage operations take no constraints; pull station takes adjacencyRadius only', () => {
  for (const operation of ['wall-strobe-coverage', 'ceiling-strobe-coverage']) {
    const strobe = { ...base, operation, operationVersion: 1, constraints: {} }
    assert.equal(placementDefinitionSchema.safeParse(strobe).success, true, operation)
  }
  const pull = {
    ...base, operation: 'exit-adjacent-pull-station', operationVersion: 1,
    constraints: { adjacencyRadius: constraint('5') },
  }
  assert.equal(placementDefinitionSchema.safeParse(pull).success, true)
  const pullMissing = { ...pull, constraints: {} }
  assert.equal(placementDefinitionSchema.safeParse(pullMissing).success, false)
})

test('smoke operation keeps requiring the four constraints (regression)', () => {
  const smoke = {
    ...base, operation: 'rectangular-smoke-grid', operationVersion: 1,
    constraints: {
      spacingU: constraint('30'), spacingV: constraint('30'),
      wallU: constraint('15'), wallV: constraint('15'),
    },
  }
  assert.equal(placementDefinitionSchema.safeParse(smoke).success, true)
  assert.deepEqual(placementOperationSchema.options, [
    'rectangular-smoke-grid', 'rectangular-heat-grid',
    'wall-strobe-coverage', 'ceiling-strobe-coverage', 'exit-adjacent-pull-station',
  ])
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `"$NODE" --test tests/placement-families.test.mjs`
Expected: FAIL — `placementOperationSchema` is not exported.

- [ ] **Step 3: Implement the per-operation schema**

In `shared/rules.ts`, add before `placementDefinitionSchema`:

```ts
export const placementOperationSchema = z.enum([
  'rectangular-smoke-grid',
  'rectangular-heat-grid',
  'wall-strobe-coverage',
  'ceiling-strobe-coverage',
  'exit-adjacent-pull-station',
])
export type PlacementOperation = z.infer<typeof placementOperationSchema>
```

Amend `placementDefinitionSchema`: replace `operation: z.literal('rectangular-smoke-grid'),` with `operation: placementOperationSchema,` and replace the `constraints` strictObject with:

```ts
  constraints: z.strictObject({
    spacingU: placementConstraintSchema.optional(),
    spacingV: placementConstraintSchema.optional(),
    wallU: placementConstraintSchema.optional(),
    wallV: placementConstraintSchema.optional(),
    adjacencyRadius: placementConstraintSchema.optional(),
  }),
```

Extend the existing `.superRefine` (keep the fact-match loop over present constraints only) with per-operation shape rules:

```ts
const GRID = ['rectangular-smoke-grid', 'rectangular-heat-grid']
// inside superRefine, after the fact-match loop:
const c = definition.constraints
const gridKeys = ['spacingU', 'spacingV', 'wallU', 'wallV'] as const
if (GRID.includes(definition.operation)) {
  if (gridKeys.some((k) => !c[k]) || c.adjacencyRadius) {
    context.addIssue({ code: 'custom', message: `Operation ${definition.operation} requires exactly the four spacing constraints` })
  }
} else if (definition.operation === 'exit-adjacent-pull-station') {
  if (!c.adjacencyRadius || gridKeys.some((k) => c[k])) {
    context.addIssue({ code: 'custom', message: 'Pull-station placement requires exactly adjacencyRadius' })
  }
} else if (gridKeys.some((k) => c[k]) || c.adjacencyRadius) {
  context.addIssue({ code: 'custom', message: 'Strobe coverage placement takes no rule constraints' })
}
```

(The existing fact-match loop `for (const [name, constraint] of Object.entries(definition.constraints))` already skips absent keys — `constraint` may be `undefined`; guard it: `if (!constraint) continue`.)

- [ ] **Step 4: Run test to verify it passes**

Run: `"$NODE" --test tests/placement-families.test.mjs`
Expected: 3/3 PASS. Then full Node suite: 231 + 3 = 234 tests, 232 pass / 2 environmental fail.

- [ ] **Step 5: Commit**

CHANGELOG entry (Task 1 red/green + counts). `git add -A shared tests CHANGELOG.md && git commit -m "feat: per-operation placement definitions for device families" && git push -q origin dev/0.9.0-incomplete` and compare SHAs.

---

### Task 2: Family strategies and generalized schemas in `shared/placement.ts`

**Files:**
- Modify: `shared/placement.ts` (schemas ~371-495; strategies after `generateSmokeGrid` ~604-860)
- Test: `tests/placement-families.test.mjs` (extend)

**Interfaces:**
- Consumes: Task 1 `PlacementOperation`; catalog model facts via a `coverage.visibleAreaSqFt` fieldPath lookup.
- Produces:
  - `generatePlacement(input: PlacementGenerationInput): Promise<PlacementProposal | PlacementFailure>` — dispatches on the validated definition's `operation`.
  - `generateHeatGrid(input)` — smoke algorithm with family `H` (shares the smoke code path; the only differences are the operation literal and the existing-device kind check).
  - `generateStrobeCoverage(input)` — wall strategy; requires `input.catalogModel` (pinned installed model) with a verified fact `coverage.visibleAreaSqFt` (sq ft) and a `mounting` fact equal to `wall` (mismatch → `placement-mounting-mismatch` finding); places points along the longer room walls.
  - `generateCeilingStrobeCoverage(input)` — ceiling strategy; same rating requirement plus `mounting` equal to `ceiling`; `count = ceil(area / rating)` points arranged on the most-square centered grid (like the smoke grid's centering, driven by the coverage rating rather than rule spacing).
  - Both strobe strategies honor the sleeping-area attestation (below): when `input.sleepingArea === true` and `family === 'HS'`, the model must carry a verified `audible.tone` fact equal to `low-frequency-520hz`, else a blocking `placement-low-frequency-required` finding.
  - `generatePullStationPlacement(input)` — one point per `Door` route crossing the Room boundary, inset by the definition's `adjacencyRadius`.
  - Amended `placementProposalSchema` / `placementDecisionSchema`: `operation: placementOperationSchema`; additive optional `family: z.enum(['S','H','V','HS','F'])`; `ceiling` literal optional but required for grid operations (superRefine); additive optional `catalogModel` pin `{ package: PackagePin; modelId; modelRevision }` (import `packagePinSchema` from `./catalog.ts`), required for both strobe operations; additive optional `sleepingArea: z.boolean()` (attested at generation; sealed into the proposal and decision like the ceiling confirmation).
  - `coverageFact(model): { value: string; unit: 'sq ft' } | null` and `mountingFact(model): 'wall' | 'ceiling' | null` and `toneFact(model): string | null` helpers exported for Tasks 4/5 (read the model's verified facts).

- [ ] **Step 1: Write the failing tests** (append to `tests/placement-families.test.mjs`)

Strategy fixtures mirror `tests/placement.test.mjs`'s rectangle-room fixture style. Cover: (a) heat grid produces a proposal with `operation: 'rectangular-heat-grid'` and `family: 'H'`; (b) wall-strobe coverage on a 40ft×30ft room with a 900 sq ft rating yields `ceil(1200/900)=2` points on the long walls, and a model without the rating returns a `placement-coverage-rating-missing` finding; (b2) a `mounting: 'ceiling'` model under the wall operation returns `placement-mounting-mismatch`; (b3) ceiling-strobe coverage on the same room/rating yields 2 centered-grid points; (b4) an HS proposal with `sleepingArea: true` and a standard-tone model returns `placement-low-frequency-required`, while a low-frequency-tone model is accepted; (c) pull stations on a room with two Door routes yield two points inset `adjacencyRadius` inside the boundary, and a room with no Door returns a `placement-exit-unmarked` finding; (d) `generatePlacement` dispatches all five operations and rejects an unknown one; (e) smoke regression — the existing smoke fixture still yields an identical proposal digest as before this change.

- [ ] **Step 2: Run to confirm red**

Run: `"$NODE" --test tests/placement-families.test.mjs`
Expected: FAIL — `generatePlacement` / strategy functions not exported.

- [ ] **Step 3: Implement**

1. Schema amendments in `shared/placement.ts` (keep every existing field; additive only):
   - `resolvedPlacementConstraintsSchema`: the four spacing fields become `.optional()` and `adjacencyRadius: placementConstraintSchema.optional()` is added (mirrors Task 1).
   - `placementProposalSchema` and `placementDecisionSchema`: `operation: placementOperationSchema` (import from `./rules.ts`); add `family: z.enum(['S','H','V','HS','F']).optional()`; `ceiling: z.literal('flat-smooth-unobstructed').optional()`; add `catalogModel: z.strictObject({ package: packagePinSchema, modelId: z.string().trim().min(1).max(160), modelRevision: z.int().positive() }).optional()`; add a superRefine: grid operations require `ceiling`; `wall-strobe-coverage` requires `family` in `('V','HS')` and `catalogModel`; `exit-adjacent-pull-station` requires `family === 'F'`; grid operations require `family` in `('S','H')`.
2. `generateHeatGrid`: extract the smoke body so smoke and heat share it; the shared body takes `operation` and `family` and checks existing devices of that family kind (`device.kind !== family` instead of `!== 'S'`).
3. `generateStrobeCoverage` (wall) and `generateCeilingStrobeCoverage` (ceiling): same frame/confirmation/scale guards as smoke; resolve the coverage rating from `input.catalogModel`'s verified facts (`fieldPath === 'coverage.visibleAreaSqFt'`, `unit === 'sq ft'`, `verification.state === 'verified'`); missing → `placement-coverage-rating-missing`; non-finite/<=0 → `placement-coverage-rating-invalid`. The model's verified `mounting` fact must equal the strategy's mounting (`wall`/`ceiling`), else `placement-mounting-mismatch`; absent mounting fact → `placement-mounting-unknown`. Wall: `count = ceil(lengthU*lengthV / rating)` points distributed on the two longer walls, offset `wallOffset = min(5% of the wall length, 6in)` inside the room (documented as Studio policy in `assumptions`), evenly spaced. Ceiling: `count = ceil(area / rating)` points on the most-square centered grid (counts `countU×countV` chosen so `countU≥countV`, `countU = ceil(√(count·lengthU/lengthV))`, cells centered exactly like the smoke grid). Both report pitch fields from their layout and keep the smoke postconditions (finite, in-room, count matches). Sleeping-area rule (both): `input.sleepingArea === true` and `family === 'HS'` require `toneFact(model) === 'low-frequency-520hz'`, else a blocking `placement-low-frequency-required` finding.
4. `generatePullStationPlacement`: collects `Door` routes on the floor whose polyline intersects the room rectangle boundary (use the existing `segmentsIntersect`); for each door, the point inset `adjacencyRadius` (scaled to plan units) inside the room at the door's midpoint along the boundary normal; no doors → `placement-exit-unmarked` finding; `count > 100` → `placement-count-bound`.
5. `generatePlacement(input)`: validates the package once (`validatePlacementPackage`), then dispatches on `definitions[0].operation` to the five strategies; unknown operation → `placement-operation-unsupported` failure. `generateSmokeGrid` remains exported with unchanged behavior (delegates into the shared body).

- [ ] **Step 4: Run to green**

Run: `"$NODE" --test tests/placement-families.test.mjs tests/placement.test.mjs`
Expected: all pass (new strategy tests + smoke regression). Full Node suite + TypeScript clean: 234 tests + strategy additions, only the 2 environmental failures.

- [ ] **Step 5: Commit**

CHANGELOG entry (families, operations, red/green, smoke regression digest unchanged). Commit + push, compare SHAs.

---

### Task 3: Per-family acceptance and server validation

**Files:**
- Modify: `shared/placementDecisions.ts` (`buildPlacementAcceptance`, `reproducePlacementDecision`), `server/engineering.ts` (`validatePlacementAcceptance`)
- Test: `tests/placement-families.test.mjs` (extend)

**Interfaces:**
- Consumes: Task 2 `generatePlacement`, generalized schemas.
- Produces: `familyLabelPrefix(family): 'S'|'H'|'V'|'HS'|'F'`; acceptance that regenerates via `generatePlacement` (not `generateSmokeGrid`) and labels/kinds devices per family; server validation accepting all four operations with unchanged structural-equality guarantees.

- [ ] **Step 1: Write the failing tests**

Acceptance: (a) a strobe proposal accepted end-to-end yields `kind: 'V'` devices labeled `V-01…` and a decision reproducible by `reproducePlacementDecision`; (b) tampering with `catalogModel.modelRevision` after generation is rejected; (c) server `validatePlacementAcceptance` accepts a valid pull-station acceptance and rejects one with a swapped device kind (`F`→`S`) or a replayed intent; (d) smoke acceptance regression unchanged.

- [ ] **Step 2: Run to confirm red** — `"$NODE" --test tests/placement-families.test.mjs` (acceptance paths still smoke-hardcoded).

- [ ] **Step 3: Implement**

In `buildPlacementAcceptance`: dispatch regeneration through `generatePlacement` with the proposal's operation; replace the hardcoded `'S'` label prefix/kind with `familyLabelPrefix(family)` / `family` (family from the proposal, defaulting to `'S'` when absent for legacy smoke proposals); assert for both strobe operations that the model pin exactly matches an installed catalog model and recompute the mounting/coverage/tone facts server-side (same pin shape and digest recomputation pattern as `shared/surveyAcceptance.ts`). In `reproducePlacementDecision`: same dispatch. In `server/engineering.ts` `validatePlacementAcceptance`: accept all five operations (drop the smoke-operation literal assumption), recompute coverage/mounting/tone facts server-side from the installed catalog for strobe proposals, and keep every existing guard (revision, identity, immutability, actor, structural equality).

- [ ] **Step 4: Run to green** — new tests + focused `tests/placement*.test.mjs tests/engineering.test.mjs`; then full suite (only the 2 environmental failures) + TypeScript clean.

- [ ] **Step 5: Commit** (CHANGELOG, commit, push, compare SHAs).

---

### Task 4: Family-aware placement UI

**Files:**
- Modify: `src/Placement.tsx`, `src/placementActions.ts`, `src/Editor.tsx` (toolbar `Place smoke detectors` → `Place devices` with family chooser)
- Test: `tests/placement-families.spec.ts` (create)

**Interfaces:**
- Consumes: `generatePlacement`, `coverageFact`, per-family packages via `loadPlacementPackages(operation)`.
- Produces: `Placement` prop `family: 'S'|'H'|'V'|'HS'|'F'`; ghost rendering unchanged (points are operation-agnostic); catalog model picker for strobe families (installed models with a `coverage.visibleAreaSqFt` fact, filtered to device class `notification-appliance`, labeled with their `mounting`); a **Sleeping area** attestation checkbox shown for the HS family (sealed as `sleepingArea`); when checked, the picker is restricted to low-frequency-tone models; exit-door hint copy for pull stations.

- [ ] **Step 1: Write the failing Chromium scenario** (`tests/placement-families.spec.ts`): open the seeded synthetic project (reuse `tests/placement.spec.ts` helpers), choose **Place devices → Strobe**, pick the synthetic wall-mount model with a coverage rating, see the ghost preview and rationale, Accept, verify `V-01` devices persist across reload; **Place devices → Horn/strobe** with the ceiling-mount model yields the centered-grid ghost; **Place devices → Horn/strobe** with **Sleeping area** checked shows only the low-frequency synthetic model; **Place devices → Pull station** on a room with a Door route proposes points and accepts; Simple mode completes the flows.

- [ ] **Step 2: Run to confirm red** (rebuild `dist` first) — no `Place devices` button exists.

- [ ] **Step 3: Implement** — family chooser step in the Placement flow; per-operation package loading (`loadPlacementPackages` gains an `operation` filter); strobe model picker populated from installed catalog models exposing a verified `coverage.visibleAreaSqFt` fact (via `coverageFact`); generation call switches to `generatePlacement` with the selected family/model; acceptance call unchanged (`accept(project, proposal, intent)`); toolbar button relabel with backward-compatible `aria-label="Place devices"` (keep `Place smoke detectors` as the smoke-family chooser option label).

- [ ] **Step 4: Run to green** (rebuild `dist`, run `tests/placement-families.spec.ts` + full Chromium suite — 68 + new scenarios, zero skips).

- [ ] **Step 5: Commit** (CHANGELOG, commit, push, compare SHAs).

---

### Task 5: Coverage overlays and legend

**Files:**
- Modify: `src/Sheet.tsx` (overlay rendering + legend rows), `src/Editor.tsx` (overlay toggle + Review aggregation for placement-blocking findings), `src/main.tsx` (`coverage` view preference in the header switch area, persisted via `updatePrefs` like `advanced`)
- Test: `tests/placement-families.spec.ts` (extend)

**Interfaces:**
- Consumes: accepted devices per family + their decisions' pitch/rating evidence; `coverageFact` for strobe models.
- Produces: `coverageGeometry(device, decision, model): { kind: 'rect'; center: Point; widthFt: string; heightFt: string } | { kind: 'unknown' }` in `shared/placement.ts` (grid families: pitch box around the device; strobes: square of side `sqrt(rating)` around the device; missing evidence → `'unknown'`), rendered by Sheet as a semi-transparent overlay with a legend row per visible family and an `Unknown coverage` legend row when applicable. No audible overlay, ever.

- [ ] **Step 1: Write the failing Chromium scenario**: after accepting strobe + smoke placements, toggle **Coverage** on: per-family overlay groups render (`data-testid="coverage-smoke"`, `coverage-strobe"`), the room shows visibly uncovered corners (gap rectangles present as `coverage-gap` elements), a strobe device whose model lacks a rating renders as `coverage-unknown`; toggling off removes the layer; print/SVG output contains the same overlay groups; state persists across reload via prefs.

- [ ] **Step 2: Run to confirm red** (rebuild `dist`).

- [ ] **Step 3: Implement** `coverageGeometry` + Sheet overlay groups + legend rows + prefs toggle (`prefs.coverage` default `false`) + Review entries for placement-blocking findings (`code: 'placement-finding'`, status `Requires Professional Review`).

- [ ] **Step 4: Run to green** (rebuild, spec + full Chromium suite, zero skips; TypeScript clean).

- [ ] **Step 5: Commit** (CHANGELOG, commit, push, compare SHAs).

---

### Task 6: Edge and failure browser coverage

**Files:**
- Test: `tests/placement-families.spec.ts` (extend)

- [ ] **Step 1: Write the scenarios (red first where behavior is new)**
  1. Strobe family with no installed rated model → finding `placement-coverage-rating-missing`, no ghost, nothing saved.
  2. Pull station on a room with no Door route → finding `placement-exit-unmarked`, nothing saved.
  3. HS in a sleeping-area room with only standard-tone models installed → blocking `placement-low-frequency-required` finding, nothing saved.
  4. Ceiling-mount model selected for a wall strategy (direct generation call) → `placement-mounting-mismatch` finding.
  5. Reject discards the ghost with zero PUTs; Modify then Accept yields a sealed decision with the modification recorded (per family).
  6. Read-only user sees coverage overlays but no Place devices action.
  7. Export/reopen carries per-family decisions and re-verifies integrity with zero findings.

- [ ] **Step 2–4:** Run red where applicable, fix forward (production changes only when a scenario exposes a real defect), rebuild, run to green across the full Chromium suite.

- [ ] **Step 5: Commit** (CHANGELOG, commit, push, compare SHAs).

---

### Task 7: Full verification, hosted checks, recovery, handoff

- [ ] **Step 1:** Complete local verification at the implementation head: TypeScript `--noEmit`, production build, full Node suite (only the 2 environmental failures), full Chromium suite with zero skips, `scripts/status.mjs` regeneration and `--check`, `git diff --check`. Logs to `artifacts/diagnostics/spatial-local.log` and `spatial-e2e.log`.
- [ ] **Step 2:** `evidence/spatial.md` — per-task red/green record, deviations, environmental limits, owner synthetic acceptance checklist (all Pending). Update `PROGRESS.md`, `TASKS.md`, `evidence/current.json`.
- [ ] **Step 3:** Commit + push; confirm hosted Windows verification succeeds at the pushed head.
- [ ] **Step 4:** Open the separate draft PR for 0.9.0 (base `main`, draft, body links spec/plan/evidence).
- [ ] **Step 5:** Fresh-clone recovery into a disposable directory: `check-recovery.mjs` against independent GitHub IDs, `npm ci --ignore-scripts` (zero vulnerabilities), same test totals, interrupted + disconnected rehearsals, `git fsck --full`; record in `evidence/recovery.md`.
- [ ] **Step 6:** Update `HANDOFF.md`; final commit + push; confirm the PR required check passes at the handoff head (record the run IDs, including if GitHub attaches the check to a push run as observed in 0.7.0).

**Pending owner gates after Task 7 (not this plan's work):** owner synthetic acceptance of the checklist; milestone merge per ADR 006 prerequisites (draft PR, green Windows on the exact candidate, recorded owner acceptance, owner approval). Independent software/security review happens once per release on the release candidate (ADR 006). No merge, release, migration, installation, real-equipment enablement, or professional approval is authorized by this plan.

---

## Self-review record (December 17, 2026; updated for spec Amendment 1)

- **Spec coverage:** decisions 1–6 map to Tasks 1–5 (strategies/engine → Tasks 1–3; no-invented-values → Task 1 schema + Task 2 missing-rating/parameter findings; no-audibility → Global Constraints + Task 5 no-audible-overlay; honest overlays → Task 5; M4 interaction contract → Task 4; Simple mode → Task 4 scenario). Amendment 1 (ceiling-mount strobes, low-frequency sleeping-area rule) maps to Task 1 (fifth operation), Task 2 (`generateCeilingStrobeCoverage`, mounting/tone facts, `sleepingArea` attestation), Task 3 (server-side fact recomputation), Task 4 (mounting-labeled picker, Sleeping area checkbox), Task 6 (scenarios 3–4). Error handling → Tasks 2/4/6 findings + staged-retry. Testing §5 → Tasks 1–7. FAS-055/116/164 partial coverage as scoped; exclusions respected (no ceilings work, no travel-distance compliance, no panel placement, no audibility claims — tone governs eligibility only).
- **Placeholder scan:** no TBD/TODO; every code step shows code or exact edits; Task 2/3 steps reference only interfaces defined in Tasks 1–2 or existing verified exports (`generateSmokeGrid`, `validatePlacementPackage`, `packagePinSchema`, `segmentsIntersect`, `activeScale`).
- **Type consistency:** `placementOperationSchema` values (five operations) identical across Tasks 1–4; `coverageFact`/`mountingFact`/`toneFact` shapes identical in Tasks 2–5; `familyLabelPrefix` defined Task 3, used only there; `coverageGeometry` shape (`'rect' | 'unknown'`) matches the Task 5 test IDs; `generatePlacement` signature identical in Tasks 2–4; `sleepingArea` optional-boolean identical in Tasks 2–4.
