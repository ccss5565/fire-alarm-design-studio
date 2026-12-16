# M4 Rectangular Smoke-Detector Placement Implementation Plan

> **Execution:** After separate owner approval, use `superpowers:executing-plans` inline, task by task. Do not use subagents. Every task is red-first, privately checkpointed, and leaves draft PR #7 draft and unmerged.

**Goal:** Implement the approved deterministic, offline smoke-detector grid for one explicitly confirmed rectangular Room, with exact reviewed rule evidence, an unsaved ghost preview, conservative Modify checks, atomic Accept, Undo, per-device rationale, and replayable schema-1 evidence.

**Approved specification:** `docs/superpowers/specs/2026-12-14-m4-smoke-placement-design.md`

**Plan status:** Owner-approved December 15, 2026. All eight inline implementation/verification tasks are complete. Final evidence checkpoint is in progress; owner synthetic acceptance and independent review/release gates remain separate.

**Architecture:** Keep electrical rules and replay unchanged. Add a separate `placementDefinitions` collection to rule drafts/packages, pure placement schemas/geometry in `shared/placement.ts`, and sealing/replay/candidate construction in `shared/placementDecisions.ts`. Keep proposal state in React only. Accept through the existing authenticated project PUT with a mutually exclusive placement intent; the server independently validates the exact package, reviews, room, geometry, deterministic replay, device diff, and appended decision before the normal transactional revision insert.

**Tech stack:** TypeScript 7, React 19, Zod 4, Decimal.js 10.6, Node 24.19.0 test runner, Playwright 1.66/Chromium, existing SQLite revision store.

## Global constraints

- Work only in `C:\Users\ccss5\OneDrive\Documents\ChatGPT\Fire Alarm Design Studio\artifacts\worktrees\m4-0.5.0` on `dev/0.5.0-incomplete`.
- Approved base for this plan is specification-approval checkpoint `f977743ade60840ced95e04e8de85cc2c720e19d`; original version base is `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`.
- Application/specification/project schema remain `0.5.0` / `0.1.0` / `1`. Do not change the SQLite user version, migrate projects, merge, release, install, or claim professional/engineering approval.
- Smoke detectors and one rectangular `Room` only. No routing, circuit assignment, other device generation, nonrectangular/multi-room placement, difficult ceilings, optimization, simulation, AI coordinates, production NFPA content, or manufacturer selection.
- All test values and source identities are invented synthetic fixtures. Do not commit standards text, licensed PDFs, customer drawings, credentials, account data, or secrets.
- `shared/rules.ts` electrical `definitions`, mandatory electrical `threshold`, `evaluateRulePackage`, `shared/savedCalculations.ts`, and existing calculation-run bytes remain behaviorally unchanged.
- Proposal generation, ghost moves/removals, Reject, and preview close never call `edit()` and never write drafts/revisions. Room confirmation is a separate deliberate normal save completed before a proposal exists.
- Accept requires a clean saved project, current editor lease/revision, exact current evidence, one appended sealed decision, and only the expected appended smoke devices/rule pin. Failure saves nothing and retains the candidate.
- Update `CHANGELOG.md` with each meaningful implementation checkpoint and update `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `evidence/m4.md`, `evidence/current.json`, and generated status at task/final boundaries.
- Use the verified local runtime in every verification shell:

```bash
export PATH="/c/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/worktrees/m3-0.4.0/artifacts/tools/node-v24.19.0-win-x64:/c/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/worktrees/m3-0.4.0/artifacts/tools/pwsh:$PATH"
node --version
pwsh --version
```

Expected runtime: Node `v24.19.0`, PowerShell `7.5.4`. Stop and record an environment mismatch rather than changing application code to accommodate it.

## Explicit implementation assumptions

These choices implement, and do not expand, the approved specification:

1. A traced Room is not confirmed merely because it exists. `Route.geometryConfirmation` is a new optional record containing the canonical polygon digest, actor, and timestamp. Only `Room` routes may carry it. The user must select **Confirm room geometry**, save that normal revision successfully, and then separately request a proposal. Rejecting/closing a proposal cannot create or alter this record.
2. Placement definitions are additive and optional on existing rule packages, so old packages remain valid. A generation-eligible package must have exact package/definition/source digests, a resolved engineering-reviewed code profile matching the project, and exact G3 `reconciled` plus G4 `reviewed` attestations for the package digest with scope `rectangular-smoke-grid@1`. A generic or wrong-revision review is insufficient.
3. Placement snapshots encode plan/local coordinates and scaled measurements as canonical decimal strings, not binary floating-point numbers. Convert an input JavaScript number with `new Decimal(value.toString()).toFixed()`. Generate with Decimal precision 40; convert output plan coordinates with `Number(decimal.toFixed(9))`, then rerun all containment and rule-limit checks using the converted values. Any over-limit conversion invalidates the whole proposal; never round a failed limit until it passes.
4. Rectangle shape checks use relative perpendicular/parallel/equality tolerance `1e-9`. Boundary inclusion for existing devices uses scaled tolerance derived from plan tolerance `1e-7`; generated/manual acceptance rule limits use no tolerance that permits an actual over-limit result. These are numerical geometry policies, not code allowances.
5. `MAX_AXIS_COUNT = 100` and `MAX_GRID_POINTS = 500` are resource bounds only. A larger required layout returns a finding and no coordinates.
6. Modify supports arbitrary moves and removals as unsaved review actions. Acceptance is conservative: every active point must be contained, satisfy wall limits, retain at least the deterministic minimum count, satisfy relevant neighbor spacing, and cover the complete local rectangle under the exact coverage sweep below. Any removal or move that fails these checks remains visible with findings and disables Accept. Studio never silently recenters, drops, repairs, or accepts a partial layout.
7. Accepted device IDs are allocated only when Accept is staged. The sealed decision records accepted revision `baseRevision + 1`, authenticated actor, timestamps, device/proposal-point links, and every modification. The server, not client-supplied coordinates, determines whether the submitted device diff is valid.
8. Synthetic tests use an administrator to publish and attest packages. Read-only placement-evidence endpoints may expose exact package/review metadata to authenticated users, but all mutations retain their existing administrator and authority checks. New engineering evidence on project save retains existing Admin/Manager authority rules.

---

### Task 1: Independent fixtures, canonical geometry, and explicit Room confirmation

**Files:**

- Create: `tests/fixtures/placement.json`
- Create: `tests/placement.test.mjs`
- Create: `shared/placement.ts`
- Modify: `shared/design.ts`
- Modify: `src/placementActions.ts` (new in this task)
- Modify: `server/api.ts`
- Modify: `src/Editor.tsx`
- Modify: `tests/projects.test.mjs`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**Interfaces:**

- `canonicalPoint(point: Point): CanonicalPoint`, where `CanonicalPoint = { x: string; y: string }`.
- `rectangleFrame(points: Point[]): RectangleFrame | PlacementFailure`; no scale or rule evaluation in this helper.
- `confirmRoomGeometry(project, floorId, roomId, actor, at): Promise<Project>`; returns a normal project candidate but does not save it.
- `verifyRoomConfirmations(before: Project | undefined, after: Project, actor: string): Promise<void>` in `shared/placement.ts`; server-side normal-save validation without importing browser code.
- Optional `Route.geometryConfirmation: { polygonDigest: string; confirmedAt: string; confirmedBy: string }`.

- [x] **Step 1: Hand-derive and record independent synthetic fixtures**

Create `tests/fixtures/placement.json` with a `fixtures` array. Include these exact independently calculated cases and explicit `synthetic: true`, `engineeringUse: false` metadata:

```json
{
  "fixtureId": "two-by-one-hand-derived",
  "polygon": [{"x":0,"y":0},{"x":400,"y":0},{"x":400,"y":200},{"x":0,"y":200}],
  "scale": {"a":{"x":0,"y":0},"b":{"x":100,"y":0},"feet":10,"confirmed":true},
  "limits": {"spacingU":"30","spacingV":"30","wallU":"15","wallV":"15"},
  "expected": {
    "lengthU":"40","lengthV":"20","countU":2,"countV":1,
    "pitchU":"20","pitchV":"20","edgeU":"10","edgeV":"10",
    "local": [{"u":"10","v":"10"},{"u":"30","v":"10"}],
    "plan": [{"x":"100","y":"100"},{"x":"300","y":"100"}]
  }
}
```

Add a second case identical except `wallU = wallV = "12"`; expected count and coordinates stay the same and maximum wall clearance is `10`. Add hand-derived one-row, one-column, square, narrow, and asymmetric-limit cases. For the rotated case use vertices `(0,0)`, `(30,40)`, `(-10,70)`, `(-40,30)`, with U axis `(3/5,4/5)` and V axis `(-4/5,3/5)`. At 100 plan units = 10 ft, both side lengths are 5 ft; with spacing 5 ft and wall limit 2.5 ft on both axes, the single exact plan center is `(-5,35)`. Document the chosen origin and U/V axes in the fixture. Add near-rectangle failures on both sides of relative tolerance `1e-9`, boundary/on-boundary existing-detector cases, and an arbitrary modified-layout coverage case. Expected values are written by hand, never generated by `shared/placement.ts`.

- [x] **Step 2: Write failing schema and frame tests**

Start `tests/placement.test.mjs` with real assertions:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { projectSchema } from '../shared/design.ts'
import {
  canonicalPoint,
  rectangleFrame,
  geometryConfirmationDigest,
} from '../shared/placement.ts'

const fixtures = JSON.parse(readFileSync('tests/fixtures/placement.json', 'utf8')).fixtures

test('canonical points preserve input number meaning without binary fractions', () => {
  assert.deepEqual(canonicalPoint({ x: 0.1, y: 300 }), { x: '0.1', y: '300' })
  assert.throws(() => canonicalPoint({ x: Number.NaN, y: 0 }))
})

test('independent axis-aligned rectangle frame has exact hand-derived dimensions', () => {
  const fixture = fixtures.find((row) => row.fixtureId === 'two-by-one-hand-derived')
  const frame = rectangleFrame(fixture.polygon)
  assert.equal(frame.kind, 'rectangle')
  assert.deepEqual(frame.origin, { x: '0', y: '0' })
  assert.equal(frame.axisU.x, '1')
  assert.equal(frame.axisU.y, '0')
  assert.equal(frame.axisV.x, '0')
  assert.equal(frame.axisV.y, '1')
})

test('Room confirmation is additive and other route kinds cannot carry it', async () => {
  const points = [{x:0,y:0},{x:400,y:0},{x:400,y:200},{x:0,y:200}]
  const polygonDigest = await geometryConfirmationDigest(points)
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room',
    points, geometryConfirmation: {
      polygonDigest, confirmedAt: '2026-12-15T00:00:00.000Z', confirmedBy: 'synthetic-admin',
    },
  }
  assert.equal(projectSchema.safeParse({
    schema: 1, id: crypto.randomUUID(), name: 'Confirmation', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{ id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1000, height: 800,
      scale: null, devices: [], routes: [room] }],
  }).success, true)
  assert.equal(projectSchema.safeParse({
    schema: 1, id: crypto.randomUUID(), name: 'Bad confirmation', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{ id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1000, height: 800,
      scale: null, devices: [], routes: [{...room, kind: 'Boundary'}] }],
  }).success, false)
})
```

Run:

```bash
node --test tests/placement.test.mjs
```

Expected RED: `ERR_MODULE_NOT_FOUND` for `shared/placement.ts`. If the failure is a fixture syntax/type error, correct the test before implementation.

- [x] **Step 3: Add strict confirmation and pure rectangle geometry**

In `shared/design.ts`, import `sha256Schema`, define/export `geometryConfirmationSchema`, add `geometryConfirmation: geometryConfirmationSchema.optional()` to the route object, and add a project refinement that rejects the field on any `kind !== 'Room'`. Do not infer confirmation from `validShape`, a label, or a candidate.

In `shared/placement.ts`, use only type-only imports from `shared/design.ts`; do not import `engineering.ts`. Implement canonical point encoding, `geometryConfirmationDigest`, finding types, and `rectangleFrame`. Use Decimal for lengths/dot products. Require four distinct stored vertices, no repeated closing vertex, nonzero edges, simple polygon, perpendicular adjacent edges, and equal/parallel opposite edges within relative `1e-9`. Establish origin at stored vertex 0, U along vertex 0→1, and V along vertex 0→3; return canonical origin, axes, and unscaled side lengths. Return structured findings rather than throwing for ordinary invalid geometry.

In `shared/placement.ts`, implement `verifyRoomConfirmations`; in `src/placementActions.ts`, implement the normal candidate builder:

```ts
export async function confirmRoomGeometry(
  project: Project,
  floorId: string,
  roomId: string,
  actor: string,
  at = new Date().toISOString(),
): Promise<Project> {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  const room = floor?.routes.find((candidate) => candidate.id === roomId && candidate.kind === 'Room')
  if (!floor || !room || rectangleFrame(room.points).kind !== 'rectangle') {
    throw new Error('Select a valid rectangular Room before confirming its geometry.')
  }
  const geometryConfirmation = {
    polygonDigest: await geometryConfirmationDigest(room.points),
    confirmedAt: at,
    confirmedBy: actor,
  }
  return {
    ...project,
    floors: project.floors.map((candidate) => candidate.id === floorId ? {
      ...candidate,
      routes: candidate.routes.map((route) => route.id === roomId ? {...route, geometryConfirmation} : route),
    } : candidate),
  }
}
```

The caller must use ordinary `edit()` and wait for **Saved** before enabling proposal generation. Any later Room vertex edit clears `geometryConfirmation`; a direct API edit cannot retain a stale digest.

- [x] **Step 4: Verify confirmation on normal server saves**

Add a failing `tests/projects.test.mjs` scenario that creates a Room, saves a confirmation with the authenticated actor, and proves: wrong actor on a newly changed confirmation is 400/403; a changed polygon with the old digest is 400; unchanged historical confirmation survives a later ordinary save; no revision is inserted for rejected writes; non-Room confirmation is 400.

Implement `verifyRoomConfirmations` in `shared/placement.ts` using `geometryConfirmationDigest(room.points)` and call it from project PUT before the transaction. For each new/changed confirmation require `confirmedBy === actor`; for every present confirmation require exact current polygon digest. Clear confirmation in the existing Editor `change()` path whenever a Room's `points` reference changes. Do not add a special placement route for this normal save.

Run:

```bash
node --test tests/placement.test.mjs tests/projects.test.mjs && npm run check && git diff --check
```

Expected: focused tests and TypeScript pass; all prior project scenarios remain green.

- [x] **Step 5: Commit and privately checkpoint**

Update the changelog with the additive geometry-confirmation contract and observed test totals, then run:

```bash
git add shared/design.ts shared/placement.ts src/placementActions.ts server/api.ts \
  tests/fixtures/placement.json tests/placement.test.mjs tests/projects.test.mjs \
  src/Editor.tsx CHANGELOG.md docs/superpowers/plans/2026-12-15-m4-smoke-placement.md
git commit -m "feat: add confirmed rectangular room placement inputs"
git push origin dev/0.5.0-incomplete
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/dev/0.5.0-incomplete)"
```

---

### Task 2: Additive placement rule packages and exact review evidence

**Files:**

- Create: `tests/fixtures/placement-rules.mjs`
- Modify: `shared/rules.ts`
- Modify: `server/catalog.ts`
- Modify: `server/catalogApi.ts`
- Modify: `shared/placement.ts`
- Modify: `src/placementActions.ts`
- Modify: `tests/placement.test.mjs`
- Modify: `tests/catalog-packages.test.mjs`
- Modify: `tests/catalog-api.test.mjs`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**Interfaces:**

- `placementDefinitionSchema`, operation `rectangular-smoke-grid`, version `1`.
- `RulePackage.placementDefinitions?: PlacementDefinition[]`; `RuleDraftContent` gains the same optional field.
- `PlacementPackageEvidence = { package: RulePackage; comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }`.
- `validatePlacementPackage(evidence, expectedCodeProfile: CodeProfile): Promise<PlacementDefinition[]>`; returns eligible definitions or throws `PlacementEvidenceError` with a stable finding code. Generation passes the current project profile and converts that error to a structured no-coordinate result; replay passes the sealed decision profile, so replay needs no current project.
- `loadPlacementPackages(): Promise<PlacementPackageEvidence[]>`; uses only same-origin authenticated catalog APIs.

- [x] **Step 1: Write failing additive schema/publication tests**

Add tests proving old rule packages without `placementDefinitions` still parse and retain byte-identical electrical definitions. Add a synthetic placement definition with four explicit constraints. Use this contract:

```ts
export const placementConstraintSchema = z.strictObject({
  value: unsignedDecimalSchema,
  unit: z.literal('ft'),
  fact: factSchema,
})

export const placementDefinitionSchema = z.strictObject({
  id: requiredText(160),
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
  title: requiredText(300),
  kind: z.enum(['manufacturer-constraint', 'adopted-code', 'studio-policy']),
  operation: z.literal('rectangular-smoke-grid'),
  operationVersion: z.literal(1),
  constraints: z.strictObject({
    spacingU: placementConstraintSchema,
    spacingV: placementConstraintSchema,
    wallU: placementConstraintSchema,
    wallV: placementConstraintSchema,
  }),
  sources: z.array(sourceDocumentSchema),
  applicability: applicabilitySchema,
  exceptions: z.array(z.strictObject({ description: requiredText(500), resolved: z.boolean() })),
  unresolvedConditions: z.array(requiredText(500)),
  explanation: requiredText(4000),
  professionalReview: z.enum(['none', 'required']),
  verification: verificationStateSchema,
  jurisdiction: nullableText(160),
  adoptedEdition: nullableText(160),
  amendments: z.array(requiredText(500)),
  effectiveApplicability: nullableText(500),
}).superRefine((definition, context) => {
  for (const [name, constraint] of Object.entries(definition.constraints)) {
    if (constraint.fact.value !== constraint.value || constraint.fact.unit !== 'ft') {
      context.addIssue({ code: 'custom', message: `Constraint ${name} must exactly match its sourced fact` })
    }
  }
})
```

Require positive constraint decimals and source-checked/engineering-reviewed facts with exact source references and pinpoints during eligibility validation; schema validation alone is not evidence approval. Each referenced source digest must equal `contentDigest(source)`. Require a unique definition ID/package/revision and a valid self-digest.

Add a publication test with one eligible and one unverified placement definition: only the eligible definition publishes, the other remains in a fresh remainder draft with `placementDefinitions` preserved. Add copy, import, and rollback assertions. Add digest-corruption and wrong-package-ID failures.

Run:

```bash
node --test tests/placement.test.mjs tests/catalog-packages.test.mjs
```

Expected RED: missing `placementDefinitionSchema` / `placementDefinitions` and failing publication assertions. Do not make electrical `threshold` optional and do not route placement through `evaluateRulePackage`.

- [x] **Step 2: Carry placement definitions through every catalog lifecycle**

In `shared/rules.ts`, add the additive optional array to `rulePackageSchema` and include it in `ruleDraftContentSchema`. Keep existing `definitions` required and unchanged.

In `server/catalog.ts`, update all four rule-content construction paths (`createDraft`, `importPackage`, `rollbackPackage`, and remainder content) and `prepareRulePublication`. Validate every placement definition's package identity and self-digest. Treat a package with eligible placement definitions as publishable even when electrical `definitions` is empty and `codeProfile` is present. Preserve unresolved placement definitions in the remainder; never silently discard them. Imported packages retain digest validation and existing review rules. Rollback creates a new revision and does not transfer old attestations.

- [x] **Step 3: Add exact, read-only placement-evidence API**

Add a same-origin authenticated GET endpoint:

```text
/api/v1/catalog/packages/rules/:id/:revision/placement-evidence
```

Return `{ package, comparisons, reviews }` only when the exact immutable rule package exists and contains placement definitions. Any authenticated role may read this derived review metadata; POST/PUT/import/publish/attest/rollback permissions remain unchanged. A viewer test must prove read access and denied mutation. Missing/wrong-kind packages remain sanitized 404/validation responses.

In `src/placementActions.ts`, list `kind=rules`, fetch each exact package, then fetch placement evidence only for packages containing placement definitions. Do not fetch URLs, source documents, AI services, or any external origin. Sort eligible packages by package ID then revision for deterministic UI order.

- [x] **Step 4: Enforce package/profile/review gates**

Implement `validatePlacementPackage` in `shared/placement.ts`:

- verify `contentDigest(package) === package.digest` and every placement definition self-digest;
- require operation/version exactly `rectangular-smoke-grid@1` and `verification` source-checked or engineering-reviewed;
- require an engineering-reviewed package code profile and expected code profile with equal canonical content, non-null jurisdiction/projectDate/adoptedEdition, evidence, effective dates, matching definition jurisdiction/edition/amendments, and non-null effective applicability;
- reject unresolved conditions, unresolved exceptions, conflicting/missing/unit-mismatched values, missing source/fact/pinpoint data, and inapplicable definitions;
- require at least one G3 attestation with `decision === 'reconciled'` and one G4 with `decision === 'reviewed'`; both must have `kind === 'rules'`, exact package ID/revision/digest/subjectDigest, and `scope === 'rectangular-smoke-grid@1'`;
- return no eligible coordinates if any required gate fails. Multiple applicable definitions with different constraint values are a conflict, not a choice.

Add exact tests for missing/wrong/stale G3/G4, wrong scope, wrong digest, unresolved profile, conflicting axis values, unsupported version, missing pinpoint, and valid synthetic evidence.

Run:

```bash
node --test tests/placement.test.mjs tests/catalog-packages.test.mjs tests/catalog-api.test.mjs && npm run check && git diff --check
```

- [x] **Step 5: Commit and privately checkpoint**

Record additive catalog support and actual results in the changelog. Stage only the listed files plus the required continuity/evidence records, commit as `feat: version smoke placement rule evidence`, push without force, and compare local/remote SHAs.

---

### Task 3: Deterministic Decimal grid and conservative Modify recalculation

**Files:**

- Modify: `shared/placement.ts`
- Modify: `tests/placement.test.mjs`
- Modify: `tests/fixtures/placement.json`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**Interfaces:**

```ts
export type PlacementGenerationInput = {
  baseRevision: number
  floor: Floor
  room: Route
  evidence: PlacementPackageEvidence
  codeProfile: CodeProfile | null
  ceiling: 'flat-smooth-unobstructed' | 'unknown' | 'unsupported'
  proposalId: string
  generatedAt: string
  generatedBy: string
}

export async function generateSmokeGrid(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure>

export function modifySmokeGrid(
  proposal: PlacementProposal,
  modifications: PlacementModification[],
): PlacementProposal

export async function placementInputDigest(input: PlacementCanonicalInput): Promise<string>
```

`PlacementProposal` contains base revision evidence supplied by the caller, canonical geometry/scale, exact package/review evidence, resolved constraints, algorithm `rectangular-smoke-grid@1`, counts/pitches/clearances, ordered proposal-point IDs, canonical local/plan points, assumptions, modifications, findings, and input digest. Proposal ID/timestamps/actor are session/attribution metadata and excluded from geometric input digest.

- [x] **Step 1: Add red-first generation and no-coordinate tests**

Import every hand-derived fixture and assert exact counts, ordered local/plan coordinates, pitches, wall clearances, canonical input digest, and repeated-output equality. Include:

- axis-aligned 40 × 20 ft example yielding `(10,10)` and `(30,10)`;
- wall limit 12 ft boundary example;
- one row, one column, square, narrow, asymmetric, and rotated cases;
- zero/negative/missing/non-finite/wrong-unit constraints;
- unconfirmed/mismatched polygon, unconfirmed/inapplicable/crossing detail scale;
- non-Room, non-four-point, degenerate, self-intersecting, nonrectangular, and near-tolerance shapes;
- unknown/unsupported ceiling;
- existing smoke detector strictly inside and exactly on boundary, with a non-smoke device not triggering that finding;
- count 101 on an axis and total count 501 resource failures;
- deterministic output under repeated execution and no `fetch`/network dependency.

Run `node --test tests/placement.test.mjs`; confirm the new assertions fail because generation is absent, not because Task 1/2 behavior regressed.

- [x] **Step 2: Implement generation with Decimal and final postconditions**

Use `activeScale(floor, [...room.points, room.points[0]])`; require non-null confirmed/applicable scale and exact current `geometryConfirmation.polygonDigest`. Compute scaled `lengthU/lengthV` using Decimal pixel lengths and `Decimal(String(scale.feet)).div(pixelDistance)`. Never use `lengthFeet` for rule dimensions.

Implement the approved formulas directly:

```ts
const effectivePitchLimit = {
  U: Decimal.min(spacingU, wallU.times(2)),
  V: Decimal.min(spacingV, wallV.times(2)),
}
const countU = new Decimal(lengthU).div(effectivePitchLimit.U).ceil().toNumber()
const countV = new Decimal(lengthV).div(effectivePitchLimit.V).ceil().toNumber()
if (countU > 100 || countV > 100 || countU * countV > 500) {
  return noCoordinates('placement-count-bound', 'The required grid exceeds the supported calculation bounds.')
}
const pitchU = new Decimal(lengthU).div(countU)
const pitchV = new Decimal(lengthV).div(countV)
const centersU = Array.from({length: countU}, (_, i) =>
  new Decimal(i).plus('0.5').times(lengthU).div(countU))
const centersV = Array.from({length: countV}, (_, i) =>
  new Decimal(i).plus('0.5').times(lengthV).div(countV))
```

Map local to plan using canonical origin and orthonormal axes. Convert each final plan coordinate using `Number(decimal.toFixed(9))`; encode the actual resulting number back to a canonical decimal string. Recalculate local coordinates from those actual output numbers and verify containment, pitch/spacing, both end-wall clearances, finite/safe values, and exact expected counts. Any failed check returns no coordinates, not a partial array.

The input digest covers canonical room/floor IDs, polygon/confirmation digest, applicable scale snapshot, exact package and review evidence, resolved four constraints, the empty accepted-input `existingSmokeDetectors` snapshot, ceiling confirmation, operation/algorithm versions, and scope assumptions. A successful proposal and its decision therefore record explicitly that no smoke detector was inside or on the Room boundary at generation/acceptance. It excludes proposal ID and wall-clock attribution.

- [x] **Step 3: Implement complete modified-layout verification**

Represent each modification as a strict record with proposal-point ID, action `move`/`remove`, original and revised canonical local/plan points for moves, actor, and timestamp. Preserve generated points and append modifications; never overwrite history.

After every modification, recompute all active points, count, pairwise distances, wall clearances, findings, and canonical proposal digest. Use this conservative coverage algorithm exactly:

1. Transform each active plan point back into local Decimal U/V. Require finite values and `0 <= u <= lengthU`, `0 <= v <= lengthV`. Compute the two governing U-end gaps as `min(u)` and `lengthU-max(u)`, and the two V-end gaps as `min(v)` and `lengthV-max(v)`; require those four extreme-edge gaps to satisfy `wallU/wallV`. Do not require interior detectors to be near a wall.
2. Require active count to be at least the deterministic `countU × countV`. A removal below that count produces `placement-count-reduced` and blocks Accept.
3. For each detector, form the conservative axis-aligned coverage rectangle `[u-wallU,u+wallU] × [v-wallV,v+wallV]`, intersected with the room. For every pair whose two coverage rectangles overlap or touch in both axes, require `abs(du) <= spacingU` and `abs(dv) <= spacingV`; nonadjacent pairs whose coverage rectangles are separated are measured but are not treated as adjacent. Evaluate every pair, retain detailed measurements for relevant neighbors, and persist one deterministic summary of evaluated and relevant pair counts instead of an unbounded detailed record for every separated pair. A failed relevant neighbor pair blocks Accept.
4. Build sorted unique U boundaries from `0`, `lengthU`, and every clamped detector `u ± wallU`; do the same for V with `wallV`. For every nonempty elementary rectangle between adjacent boundaries, test its exact Decimal midpoint against every detector coverage rectangle. If no rectangle contains the midpoint, add `placement-uncovered-region` with that cell's canonical U/V bounds and block Accept. This checks the entire continuous rectangle because coverage membership is constant within each elementary cell.
5. Never recenter, delete, clamp, or repair a modified point. Do not label the remaining partial layout valid when any containment, wall, count, neighbor, coverage, arithmetic, or evidence check fails.

Add red-first move/remove tests before implementing this step: an in-room move that preserves all checks; an out-of-room move; a move violating wall clearance; a move violating neighbor spacing; a removal causing low count; a removal at/above count with an uncovered elementary cell; exact room/coverage boundaries; and a newly uncovered region after moving two points. Assert invalid points remain in output for diagnosis while `acceptable === false` and no Accept candidate can be constructed.

Run:

```bash
node --test tests/placement.test.mjs && npm run check && git diff --check
```

- [x] **Step 4: Commit and privately checkpoint**

Update the changelog with deterministic generation and conservative modification checks, including actual focused totals. Commit as `feat: calculate reviewable rectangular smoke grids`, push privately, and verify the remote SHA.

---

### Task 4: Sealed placement decisions, offline replay, integrity, and compatibility

**Files:**

- Modify: `shared/placement.ts`
- Create: `shared/placementDecisions.ts`
- Modify: `shared/engineering.ts`
- Create: `tests/placement-decisions.test.mjs`
- Modify: `tests/projects.test.mjs`
- Modify: `tests/archives.test.mjs`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**Interfaces:**

- `placementDecisionSchema` and `placementDecisionSnapshotSchema` live in `shared/placement.ts` without importing `engineering.ts`.
- `Engineering.placementDecisions?: SnapshotEnvelope<PlacementDecision>[]` is optional; project schema remains 1.
- `sealPlacementDecision`, `reproducePlacementDecision`, `buildPlacementAcceptance`, and `placementStaleness` live in `shared/placementDecisions.ts`, which may import engineering helpers.

- [x] **Step 1: Write red-first schema, integrity, and legacy tests**

Define a strict decision containing:

```ts
export const placementDecisionSchema = z.strictObject({
  decisionId: z.uuid(),
  proposalId: requiredText(160),
  acceptedRevision: z.int().positive(),
  floorId: z.uuid(),
  roomId: z.uuid(),
  geometry: canonicalPlacementGeometrySchema,
  scale: canonicalPlacementScaleSchema,
  package: rulePackageSchema,
  reviewEvidence: z.strictObject({
    comparisons: z.array(reviewAttestationSchema),
    reviews: z.array(reviewAttestationSchema),
  }),
  codeProfile: codeProfileSchema,
  existingSmokeDetectors: z.array(canonicalPointSchema).max(0),
  operation: z.literal('rectangular-smoke-grid'),
  operationVersion: z.literal(1),
  algorithmVersion: z.literal(1),
  inputDigest: sha256Schema,
  constraints: resolvedPlacementConstraintsSchema,
  assumptions: z.array(requiredText(1000)),
  generatedOutputs: placementOutputsSchema,
  acceptedOutputs: placementOutputsSchema,
  modifications: z.array(placementModificationSchema),
  findings: z.array(placementFindingSchema),
  reviewReferences: z.array(requiredText(300)),
  devices: z.array(z.strictObject({
    deviceId: z.uuid(),
    proposalPointId: requiredText(160),
    acceptedPlan: canonicalPointSchema,
  })).min(1).max(500),
  generatedAt: z.iso.datetime(),
  generatedBy: requiredText(240),
  acceptedAt: z.iso.datetime(),
  acceptedBy: requiredText(240),
}).superRefine((decision, context) => {
  const deviceIds = decision.devices.map((device) => device.deviceId)
  const pointIds = decision.devices.map((device) => device.proposalPointId)
  if (new Set(deviceIds).size !== deviceIds.length || new Set(pointIds).size !== pointIds.length) {
    context.addIssue({ code: 'custom', message: 'Placement device and proposal-point links must be unique' })
  }
})
```

Add tests for legacy engineering without the field, strict unknown keys, duplicate decisions/device links, malformed canonical decimals, snapshot corruption, input-digest corruption, unsupported operation/algorithm version, modified output mismatch, and no numeric passing result on integrity failure.

Run:

```bash
node --test tests/placement-decisions.test.mjs tests/projects.test.mjs
```

Expected RED: missing decision module/schema and absent integrity coverage.

- [x] **Step 2: Add optional evidence without migration**

Add `placementDecisions: z.array(placementDecisionSnapshotSchema).max(500).optional()` to `engineeringSchema`, with unique decision IDs. Do not add the field to `makeProject()` or `emptyEngineering()` unless a decision is accepted. Existing projects, archives, and engineering objects remain valid without it.

Extend `verifyEngineeringIntegrity` to verify every placement snapshot and recompute `placementInputDigest` from the decision's canonical geometry, scale, exact package/reviews, code profile, constraints, assumptions, and operation versions. Return distinct `snapshot-digest-mismatch`, `input-digest-mismatch`, or `engineering-schema-invalid` findings. Never rewrite malformed stored evidence; current read-only diagnosis/export behavior remains intact.

- [x] **Step 3: Implement sealing and snapshot-only replay**

`buildPlacementAcceptance` takes a clean current project, base revision, proposal, actor, and acceptance time. It allocates device IDs with `uid()`, creates ordinary unlocked smoke devices labeled deterministically `S-<next sequence>` with angle 0 and no invented load/model/circuit, appends the exact rule pin if absent, appends one sealed decision, and returns `{ project, decision, intent }`. The intent contains `decisionId`, `proposalId`, `baseRevision`, `inputDigest`, and `decisionDigest`.

`reproducePlacementDecision(envelope)` strict-parses and verifies the snapshot, input digest, exact package/definition/source/review evidence from embedded snapshots, deterministic generated grid, ordered modifications, final conservative checks, device links, and canonical outputs/findings. It accepts no global catalog, PDF, URL, network, current project, or current package argument. Missing original source bytes remain an explicit limitation; retained derived evidence is sufficient for deterministic replay.

`placementStaleness(project, decision)` reports current room/scale/profile/package/device mismatches without modifying history. Current device comparison uses `canonicalPoint(device.at)` against accepted `acceptedPlan`, so any actual later coordinate change is visible.

- [x] **Step 4: Prove offline historical/archive compatibility**

Extend project/archive tests to save and export a synthetic accepted decision, close/remove global catalog and original PDF access, reopen/replay from embedded evidence, restore an encrypted archive, and compare decision bytes/digests exactly. Historical imports preserve placement decisions and device IDs while retaining existing project-ID alias behavior. Ordinary projects without placement evidence remain editable. Corrupted stored decisions are exportable/read-only and cannot be silently resaved.

Run:

```bash
node --test tests/placement-decisions.test.mjs tests/projects.test.mjs tests/archives.test.mjs && npm run check && git diff --check
```

- [x] **Step 5: Commit and privately checkpoint**

Document additive schema-1 evidence and observed offline results in the changelog/evidence. Commit as `feat: seal and replay smoke placement decisions`, push privately, and compare local/remote SHAs.

---

### Task 5: Atomic server-side placement acceptance

**Files:**

- Modify: `server/engineering.ts`
- Modify: `server/api.ts`
- Modify: `src/ui.tsx`
- Modify: `src/useProject.ts`
- Modify: `tests/projects.test.mjs`
- Modify: `tests/placement-decisions.test.mjs`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**Interfaces:**

```ts
export type PlacementAcceptanceIntent = {
  decisionId: string
  proposalId: string
  baseRevision: number
  inputDigest: string
  decisionDigest: string
}

export async function acceptPlacement(
  next: Project,
  proposal: PlacementProposal,
  intent: PlacementAcceptanceIntent,
): Promise<boolean>
```

Extend `save(project, revision, editor?, intent?)` with a discriminated union containing existing upgrade and new placement intent. The request command permits at most one of `upgrade` and `placement`.

- [x] **Step 1: Write failing authorization and atomicity tests**

Add API scenarios using a real authenticated editor lease and exact synthetic published/attested package:

- valid Accept creates exactly the expected smoke devices and one appended decision at revision +1;
- missing lease, stale lease, wrong Origin/content type, unauthenticated/User/Manager/Admin cases follow existing authority rules;
- stale base revision returns 409 and inserts nothing;
- wrong decision/proposal/input/decision digest returns 400/409 and inserts nothing;
- wrong actor, accepted revision, floor/room, current geometry confirmation, scale, code profile, package revision/digest, or G3/G4 evidence fails;
- moved/out-of-room/uncovered/removed-invalid points fail even if the client reseals the decision;
- extra/removed/reordered/changed existing devices, unrelated floor edits, changed historical decisions, extra new decisions, and missing accepted devices fail;
- normal project PUT cannot append a placement decision without the placement intent;
- revision zero and `/draft` cannot use placement intent;
- unchanged historical decisions survive catalog absence and unrelated ordinary saves.

For each rejection, read latest revision and stored snapshot and assert both are unchanged. Confirm one audit `Revision saved` plus a placement audit containing decision ID, before/after revision, and exact package pin, but no source excerpts or coordinates beyond normal project storage.

Run `node --test tests/projects.test.mjs tests/placement-decisions.test.mjs`; confirm RED on absent intent/server validation.

- [x] **Step 2: Independently validate appended decisions and exact device diff**

In `server/engineering.ts`, preserve every existing selection/calculation check. Add historical placement immutability: each prior decision must remain byte-identical at the same index; normal saves cannot reorder/remove/edit them. New decisions require server authority and a matching placement acceptance intent.

Implement `validatePlacementAcceptance(before, after, intent, catalog, actor, revision)` and call it before `validateEngineeringTransition`. Extend the catalog interface with exact `listAttestations`. The validator must:

1. require current base revision, strict valid before/after projects, clean base integrity, exactly one appended decision, and exact intent IDs/digests/base revision;
2. verify authenticated `acceptedBy === actor`, `acceptedRevision === revision + 1`, exact target floor/Room, unchanged confirmed polygon, applicable scale, matching current code profile, and no pre-existing smoke detector in the Room;
3. load exact current rule package, compare its digest and every embedded definition/source/fact, retrieve exact G3/G4 rows, and compare embedded review evidence;
4. call `reproducePlacementDecision` and compare canonical generated/accepted outputs, findings, review references, input digest, modifications, and device/proposal-point links;
5. derive the expected accepted devices from the sealed decision and require the target floor's device diff to be exactly those appended records, with no other project/device/route/worksheet/comparison/source/geometry changes;
6. require the only engineering changes to be the appended decision and, when absent before, the exact rule-package pin; existing pins/selections/runs/decisions remain unchanged.

Pass the validated decision ID into `validateEngineeringTransition` so only that append is authorized. Include `placementDecisions` in `engineeringAuthorityFields`, retaining Admin/Manager authority for new evidence.

- [x] **Step 3: Preserve proposals on failed Accept and add Undo only after success**

In `src/useProject.ts`, add a placement-specific transaction rather than calling `edit(next)`:

```ts
async function acceptPlacement(
  next: Project,
  proposal: PlacementProposal,
  intent: PlacementAcceptanceIntent,
) {
  if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
    throw new Error('Save the current project and resolve editing access before accepting placement.')
  }
  if (proposal.baseRevision !== rev || !projectSchema.safeParse(next).success) {
    throw new Error('This placement proposal is no longer current. Regenerate it from the saved project.')
  }
  blocked.current = true
  setSaving(true)
  try {
    const result = await save(next, rev, lease.editor, intent)
    setPast([...past.slice(-39), project])
    setFuture([])
    set(next)
    setStored(next)
    setRev(result.revision)
    setError('')
    return true
  } catch (cause) {
    if (cause instanceof LeaseLost) lease.lost()
    setError(cause instanceof Error ? cause.message : 'Placement save failed. The proposal is still available.')
    throw cause
  } finally {
    blocked.current = false
    setSaving(false)
  }
}
```

Do not set `project` before the server succeeds. The Editor retains its local proposal on failure, so no candidate bytes autosave and no Undo entry is added. On success, clear ghosts and expose one ordinary Undo state. Existing upgrade behavior remains unchanged.

- [x] **Step 4: Verify and privately checkpoint**

Run:

```bash
node --test tests/projects.test.mjs tests/placement-decisions.test.mjs tests/catalog-upgrade-api.test.mjs && npm run check && git diff --check
```

Expected: placement and all existing upgrade/project contracts pass. Update changelog/evidence, commit as `feat: accept smoke placement atomically`, push privately, and compare SHAs.

---

### Task 6: Simple/Advanced proposal UI, ghost editing, and rationale

**Files:**

- Create: `src/Placement.tsx`
- Modify: `src/Editor.tsx`
- Modify: `src/Sheet.tsx`
- Modify: `src/placementActions.ts`
- Modify: `src/style.css`
- Create: `tests/placement.spec.ts`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

**UI contract:**

- A **Place smoke detectors** command is available in both modes as an entry point only. It never bypasses evidence gates.
- Simple mode presents three plain-language steps: choose one Room, confirm ceiling condition and exact reviewed rule package, then review the proposal. Advanced mode exposes the same information with fuller technical measurements.
- If geometry is unconfirmed, the only mutating action is a distinct **Confirm room geometry** button. It calls normal `edit()`, closes without creating a proposal, and requires the user to wait for **Saved** and select the command again. Cancel/Reject at this stage performs no edit.
- Proposal, ghosts, selected ghost, modifications, and evidence are component-local. No ghost has a saved device ID. `Sheet` ghost callbacks never call floor `change()`.
- Accept is disabled while evidence is missing, findings fail, coverage is incomplete, project is dirty/saving/read-only, or proposal base revision/input digest is stale. Stale state instructs regeneration and preserves the unsaved candidate for comparison until explicitly discarded.
- Every accepted smoke device's inspector shows **Why is this here?** with historical rationale and current/stale coordinate state.

- [x] **Step 1: Write failing real-Chromium workflow scenarios**

Create `tests/placement.spec.ts` using `test`/`expect` from `tests/signedIn.ts`. Build synthetic projects through the existing authenticated APIs and publish/import only synthetic placement packages. Do not mock `shared/placement.ts` results. Capture the saved revision/project JSON before preview and after Reject/close.

Add these independently named scenarios:

1. Simple mode blocks unconfirmed Room, suggested/dismissed geometry, missing/inapplicable scale, unsupported ceiling, existing smoke detector, missing review, and conflicting parameters with readable findings and zero ghost devices.
2. After separate confirmation/save, Simple and Advanced preview show ghosts, room dimensions, row/column count, pitches, all wall clearances, exact package/revision/digest, adopted edition/amendments, assumptions/exclusions, and per-point evidence in text.
3. Modify moves a ghost through real pointer events and recalculates textual metrics; out-of-room, over-wall-limit, neighbor-spacing, and uncovered-region edits block Accept while leaving the invalid ghost visible.
4. Remove records the removed generated point and shows count/coverage findings; **Regenerate grid** creates a fresh candidate from unchanged inputs without saving the old candidate.
5. Reject, Escape, and preview close are byte-stable: same project revision, devices, engineering, geometry confirmation, and draft state; no placement PUT/draft request occurs.
6. Accept creates expected devices and exactly one revision; reload preserves them and the sealed decision; Undo removes the accepted current devices/state through existing history behavior without deleting immutable historical evidence.
7. A stale revision/failed Accept preserves the proposal and inserts nothing; after explicit regeneration the user can review again, with no automatic retry.
8. **Why is this here?** shows derivation, sources/reviews, modifications, actor/timestamps, and digest; later ordinary device movement retains historical rationale and reports current-coordinate mismatch.
9. Offline reopen/replay works with catalog routes and external requests aborted; ordinary legacy projects still open/edit.

Run:

```bash
npm run build && npx playwright test tests/placement.spec.ts
```

Expected RED: missing **Place smoke detectors** command/UI. Preserve the actual failure output in `artifacts/diagnostics/m4-placement-browser-red.log`.

- [x] **Step 2: Add non-persisted ghost rendering and separate pointer handling**

Extend `Sheet` props with optional `ghosts`, `selectedGhost`, `pickGhost`, and `moveGhost`. Use `data-testid="placement-ghost"` and `data-ghost-id`, visually dashed/translucent and distinct from saved devices. Extend the drag ref with a ghost discriminator. On ghost pointer down/move/up, call only ghost callbacks; do not populate `temp`, call `change(temp)`, or enter saved device lookup. `readOnly` cancels ghost dragging. Existing saved device/route behavior remains unchanged.

Keep ghost selection separate from saved `selected`, so global Delete/rotate/lock controls cannot mutate a ghost or an unrelated saved item. Provide explicit **Move detectors**, **Remove selected**, and **Regenerate grid** proposal controls.

- [x] **Step 3: Implement the guided proposal panel**

Create `src/Placement.tsx` with props for current project/floor, actor/role/mode, selected Room, close, and `acceptPlacement`. Use `loadPlacementPackages` and `generateSmokeGrid`; handle asynchronous completion with an active flag to avoid stale updates after close/floor switch. Show structured findings without coordinates on failure.

The evidence panel must include the exact confirmed polygon/scale reference, local axes, resolved constraints and units, exact package/review references, code profile, algorithm version, input digest, assumptions/exclusions, and each modification. Textual measurements are mandatory even though SVG dimensions/connector lines may also be drawn. Do not display “code compliant,” “approved,” or “AI optimized.”

Before Accept, recompute the proposal input digest against the current saved project and exact evidence. Only when clean/current, call `buildPlacementAcceptance` to allocate IDs and return `{ project: next, decision, intent }`, then call `store.acceptPlacement(next, proposal, intent)`. Do not retain new device IDs in the local ghost proposal before success. On success close and select one accepted device; on failure keep the panel and all modifications open with the error visible.

- [x] **Step 4: Implement per-device historical rationale**

In `src/Editor.tsx`, locate accepted decisions by `devices[].deviceId`. Add **Why is this here?** to smoke-device inspectors. The dialog/panel shows generated versus accepted coordinates, original room/scale/axes, counts/pitches/clearances, constraints/sources/reviews, assumptions/findings, modifications, decision/proposal IDs, input/snapshot digests, acceptance actor/time/revision, and `placementStaleness` result. A later move never rewrites the decision. History remains the source for later revision evidence.

Integrate placement replay states beside existing calculation replay without treating placement decisions as `CalculationRun`. Integrity/replay failures create visible issues and read-only behavior where existing stored-engineering rules require it.

- [x] **Step 5: Run focused browser and regression verification**

Run:

```bash
npm run check && npm run build && npx playwright test tests/placement.spec.ts tests/geometry.spec.ts tests/workspace.spec.ts tests/catalog-upgrades.spec.ts && git diff --check
```

Expected: all focused scenarios pass in real Chromium with zero skips. Update changelog/evidence with actual totals, commit as `feat: review and explain smoke detector proposals`, push privately, and compare SHAs.

---

### Task 7: Complete archive/offline contracts and full local verification

**Files:**

- Modify: `tests/placement.spec.ts`
- Modify: `tests/placement-decisions.test.mjs`
- Modify: `tests/projects.test.mjs`
- Modify: `tests/archives.test.mjs`
- Modify: `tests/catalog-offline.spec.ts`
- Modify: `evidence/m4.md`
- Modify: `evidence/current.json`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

- [x] **Step 1: Close any unobserved contract with a focused test first**

Review specification sections 5–12 against the implemented tests. Add a failing test before any missing behavior, especially exact no-coordinate findings, unsupported geometry/ceiling, all Modify failure classes, failed/stale Accept byte stability, immutable history, offline snapshot-only replay, archive/restore, and legacy compatibility. Do not mark coverage complete from code inspection alone.

- [x] **Step 2: Run complete clean verification**

Ensure no development server is left running. Run:

```bash
npm ci --ignore-scripts
npm run status
npm run verify
npm run status
git diff --check
git status --short
```

Record the log as `artifacts/diagnostics/m4-placement-local.log`. Record actual TypeScript/build outcome, Node and Chromium totals, failures/skips, runtime versions, and all warnings. Expected final result: zero failures/skips across the complete existing and new suites; do not predict the new totals in evidence.

- [x] **Step 3: Perform independent synthetic owner acceptance preparation**

Prepare an owner checklist in `evidence/m4.md` covering Simple and Advanced workflows, independent hand-derived 40 × 20 ft expectations, Modify invalid diagnostics, Reject byte stability, Accept/Undo/reload, per-device rationale/staleness, and offline reopen. Label it **Pending** until the owner actually performs it. Keep independent software/security/professional/office/field/release gates separate and pending.

- [x] **Step 4: Privately checkpoint the complete local implementation**

Regenerate status, inspect the diff, and commit all implementation and evidence changes not already checkpointed as `test: verify M4 smoke placement workflows`. Push without force and compare exact local/remote SHAs. This is an incomplete development checkpoint, not a release or engineering approval.

---

### Task 8: Hosted Windows, fresh-clone recovery, and handoff

**Files:**

- Modify: `evidence/m4.md`
- Modify: `evidence/current.json`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `CHANGELOG.md`
- Modify: this plan's checkboxes

- [x] **Step 1: Verify hosted Windows on the exact candidate**

With the implementation commit pushed, use the existing GitHub CLI authentication:

```bash
gh run list --branch dev/0.5.0-incomplete --limit 10
gh run watch <push-run-id> --exit-status
gh pr checks 7
```

Record actual run IDs/URLs, exact commit, Node/build/test/browser/retention/package results, failures/skips, and unrun jobs. If a job fails, reproduce and diagnose before changing code; keep the same version branch and PR. A retry must identify the corrected cause or environmental evidence. Do not claim hosted success from a queued/in-progress run.

- [x] **Step 2: Recover from a fresh clone inside the workspace**

Clone `origin/dev/0.5.0-incomplete` into a new ignored directory under `artifacts/recovery/` named with the exact candidate SHA. Independently obtain GitHub commit/tree IDs, then run:

```bash
node scripts/check-recovery.mjs COMMIT_SHA TREE_SHA
npm ci --ignore-scripts
npm run verify
git status --short
```

Use Node `24.19.0` and PowerShell `7.5.4`. Compare the recovered tree and remote head, record actual totals, and confirm no untracked recovery artifacts are committed. Rehearse interrupted-checkpoint and disconnected-fetch preservation separately in disposable repositories without destructive resets; update `evidence/recovery.md` only with observed outcomes.

- [x] **Step 3: Final self-review and evidence checkpoint**

Before handoff, verify:

- every specification acceptance criterion maps to observed test evidence or remains explicitly pending;
- no production NFPA/manufacturer values, customer data, credentials, or secrets entered Git;
- application/specification/schema/database versions remain unchanged;
- Reject/preview never persisted proposal state and Accept remains atomic/server-replayed;
- old electrical packages/runs/projects remain compatible;
- local/remote SHA and hosted commit match the exact reviewed source;
- PR #7 is still draft/unmerged and all independent review/release gates remain separate.

Run final `npm run status`, `npm run verify`, `npm run status`, and `git diff --check`; update continuity documents with changed files, base, final SHA/tree, test totals, warnings, failures, migration state, and next actions. Commit as `docs: record M4 placement verification`, push privately, fetch, and compare final local/remote SHAs.

- [x] **Step 4: Request separate acceptance, not release**

Hand off the exact private checkpoint and owner checklist. Explicitly request owner interactive synthetic acceptance and independent software/security review as separate next gates. Do not merge PR #7, publish a release, install on owner/office machines, enable a production NFPA package, or claim qualified professional, AHJ, field, or engineering approval.

---

## Plan self-review traceability

| Specification area | Plan tasks and observable evidence |
| --- | --- |
| §5 confirmed Room, scale, ceiling, existing devices, code/manufacturer evidence | Tasks 1–3; strict schemas, exact review tests, no-coordinate Node/browser cases |
| §6 Decimal formula, rotated rectangles, deterministic outputs, postconditions | Tasks 1 and 3; independent JSON fixtures, exact repeated digests/coordinates, conversion/count bounds |
| §7 ghost preview, Modify, Reject, Accept, Undo | Tasks 3, 5, 6; local-only ghost callbacks, conservative coverage sweep, atomic API and real Chromium workflows |
| §8 rationale, additive sealed schema-1 evidence, offline replay/staleness | Tasks 4 and 6; strict decision snapshots, integrity/replay/archive tests, inspector rationale |
| §9 structured findings/no partial valid layout | Tasks 2, 3, 6; missing/conflicting/unsupported cases and invalid modified-layout diagnostics |
| §10 security/offline/compatibility | Tasks 2, 4, 5, 7; authorization/origin/lease/revision tests, no-network replay, legacy/archive coverage |
| §11 independent fixtures, browser, hosted/recovery | Tasks 1, 6, 7, 8; hand-derived expectations, real Chromium, complete local/hosted Windows and fresh clone |
| §12 acceptance criteria and separate review gates | Tasks 7 and 8; actual evidence plus pending owner/software/security/professional/office/field/release gates |

No implementation step is complete merely because code exists: its red-first observation, focused green result, required regression checks, changelog entry, and private remote-matched checkpoint must all be recorded.
