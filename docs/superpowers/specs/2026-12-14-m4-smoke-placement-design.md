# Milestone 4 Smoke-Detector Placement Design

**Date:** December 14, 2026\
**Target application:** 0.5.0\
**Specification:** 0.1.0\
**Project schema:** 1\
**Branch:** `dev/0.5.0-incomplete`\
**Base:** `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`\
**Status:** Owner approved the written specification on December 15, 2026; a separate implementation plan and its approval are required before implementation

## 1. Purpose and approved direction

Add the first bounded automatic-placement slice so Studio can propose smoke-detector locations from confirmed room geometry, confirmed scale, and reviewer-verified engineering constraints. The result must be an inspectable proposal with dimensions, spacing, wall clearances, assumptions, and exact evidence—not an unexplained set of coordinates.

The owner approved an **analytic rectangular-grid engine**. It is deterministic, offline, and based on explicit geometry and decimal arithmetic. Candidate-point optimization and AI-generated coordinates are not part of this slice. Studio proposes; the user reviews, modifies, accepts, or rejects. A proposal never writes directly to project storage.

Milestone 4 is decomposed into three stages:

1. placement and coverage, beginning with this smoke-detector slice;
2. routing and circuit assignment in a later, separately approved slice; and
3. optimization and simulation in later, separately approved work.

This specification covers only the first stage's single-room rectangular smoke-detector workflow. It does not declare all M4 requirements complete and does not authorize implementation before this written specification and its subsequent implementation plan are separately approved.

## 2. Existing architecture to reuse

The implementation will build on the existing contracts rather than create a parallel project system:

- `shared/geometry.ts` supplies area kinds, polygon validation, containment, and scale-aware area calculation. `Room`, `Boundary`, `Corridor`, `Stair`, and `Obstacle` remain distinct; only a confirmed `Room` is eligible for this slice.
- `shared/architecture.ts` distinguishes `suggested`, `confirmed`, and `dismissed` architectural candidates. Suggested geometry is evidence for review, not placement authority.
- `shared/scales.ts` and the existing floor scale state supply the confirmed scale. A detected scale label or unconfirmed candidate is insufficient.
- `shared/rules.ts` supplies code profiles, immutable rule definitions and packages, source locators, verification states, structured findings, and review references.
- `shared/engineering.ts` supplies strict schema-1 engineering evidence, exact package pins, canonical snapshot envelopes, and integrity findings.
- Existing editor leasing, optimistic project revisions, immutable history, and authenticated save APIs remain the only persistence path.

The existing rule operation union currently covers electrical operations. The implementation plan must specify a separately versioned placement operation and its strict input/output contract without weakening existing electrical validation or replay.

## 3. Goals

1. Generate reproducible smoke-detector coordinates for one confirmed rectangular room at a time.
2. Require a confirmed scale and confirmed rectangular room polygon before calculation.
3. Use the project's adopted NFPA 72 edition, applicable local amendments, applicable manufacturer constraints, exact source references, and a reviewer-verified rule-package revision.
4. Return explicit findings instead of coordinates whenever required geometry, scale, ceiling, rule, or review evidence is absent, invalid, conflicting, or unsupported.
5. Display a dimensioned ghost-device preview with actual spacings, wall clearances, assumptions, and evidence.
6. Keep Reject non-mutating; save accepted devices and their engineering evidence in one project revision.
7. Let Modify move or remove ghosts and recalculate all affected checks before acceptance.
8. Give every accepted device a **Why is this here?** explanation tied to the exact proposal, rule package, algorithm version, and project revision.
9. Preserve accepted evidence in schema-1 project archives and make it available during offline reopen and replay.
10. Verify the analytic engine with independent hand-derived synthetic fixtures and the workflow with real-browser tests.

## 4. Non-goals and deferred scope

This slice does not implement:

- heat detectors, notification appliances, pull stations, modules, panels, or mixed-device optimization;
- nonrectangular rooms, multi-room generation, corridors, stairs, open areas, or whole-floor placement;
- sloped, beamed, coffered, obstructed, irregular, or otherwise non-smooth ceilings;
- obstructions, ceiling-height rules, airflow, environmental suitability, occupancy-based initiation strategy, or performance-based design;
- automatic interpretation of unconfirmed PDF/OCR/DXF geometry into placement authority;
- automatic selection of a manufacturer, detector model, current draw, circuit, address, route, or wire;
- circuit assignment, SLC/NAC routing, voltage drop, battery loading, pathway fill, or optimization;
- a generic smoke-detector spacing default or an unsupported claim of NFPA 72 compliance;
- a production NFPA rule package, copied standard text, professional attestation, AHJ approval, or engineering approval;
- direct database writes from the placement engine;
- a project schema or SQLite migration; or
- a merge, production release, installation, field acceptance, or closure of any independent review gate.

Rooms that need deferred capabilities remain explicit unsupported cases. They are not silently converted into rectangles or assigned simplified passing results.

## 5. Required inputs and evidence gates

### 5.1 Room and scale

The user selects exactly one `Room` on the current floor. The room must have a confirmed polygon and the floor must have a confirmed scale applicable to every polygon vertex.

The first slice accepts only a four-vertex simple rectangle:

- exactly four distinct, finite vertices;
- nonzero adjacent edge lengths;
- adjacent edges perpendicular within a documented numerical tolerance;
- opposite edges parallel and equal within the same tolerance;
- no self-intersection or repeated closing vertex in the stored four-point representation; and
- positive scaled area.

Axis alignment is not required. The engine establishes a local orthonormal frame from two adjacent edges and transforms local coordinates back into plan coordinates. Rectangle validation and tolerance behavior must be deterministic and covered by exact and near-boundary tests.

An unconfirmed candidate, a non-Room area, a nonrectangular or invalid polygon, an ambiguous scale, or a scale that does not cover the room returns a finding and no coordinates. Studio must not infer room dimensions from a label when confirmed scale/geometry is unavailable.

### 5.2 Ceiling and existing devices

The reviewer must confirm that the room has a **flat, smooth, unobstructed ceiling** within this operation's limited scope. Unknown or unconfirmed ceiling conditions produce no coordinates. A confirmed sloped, textured/irregular, beamed, or obstructed ceiling returns an unsupported-condition finding and no generated layout.

If any existing smoke detector is inside or on the boundary of the selected room, Studio returns a finding and does not mix existing and generated layouts. Other device kinds do not supply smoke-detector coverage and do not cause this specific finding. Detection uses the same confirmed room geometry and explicit boundary-inclusive containment rules.

### 5.3 Code and manufacturer evidence

Generation requires one exact, immutable, reviewer-verified placement rule-package revision applicable to:

- the project's jurisdiction and project date;
- the adopted NFPA 72 edition established by the project's code profile;
- recorded applicable local amendments and effective dates;
- the rectangular flat/smooth/unobstructed ceiling conditions; and
- any manufacturer placement constraint intentionally included in the exact package.

The adopted-code rules require an engineering-reviewed code profile with jurisdiction, project date, adopted edition, and adoption evidence. Rule and fact verification must cover the exact immutable revision, values, units, conditions, and source pinpoints. Required professional review must be satisfied for the exact rule-package revision before adopted-code coordinates can be generated.

Every required parameter must identify its source and applicability. Studio must not supply a spacing value because it is customary, remembered, or used by another edition. No manufacturer or model is selected automatically. If no applicable manufacturer constraint has been selected and verified, the proposal states that limitation rather than implying manufacturer review.

Conflicts between alternative values for the same required parameter block generation. A rule package may define how distinct applicable constraints combine, but that relationship must itself be explicit, source-backed, and reviewer verified; the engine must not silently choose a convenient value.

## 6. Placement operation and deterministic geometry

### 6.1 Resolved constraints

Define the placement operation as `rectangular-smoke-grid`, operation version `1`. Its strict input contract resolves, in feet and in the room's local axes:

- `lengthU` and `lengthV`: confirmed scaled rectangle side lengths;
- `spacingU` and `spacingV`: maximum permitted adjacent detector-center spacing in each axis; and
- `wallU` and `wallV`: maximum permitted detector-center clearance from the corresponding end walls in each axis.

All six values must be present, finite, positive, unit-compatible, and supported by the verified package. The package may use a symmetric value for both axes, but resolution must explicitly produce all required axis values. Missing, zero, negative, non-finite, conflicting, unverified, or inapplicable values return no coordinates.

The operation also receives the confirmed polygon, confirmed scale evidence, exact package identity/revision/digest, code-profile snapshot, source/fact references, algorithm version, and explicit assumptions. Those evidence inputs do not silently become numeric defaults.

### 6.2 Decimal grid formulas

Use Decimal arithmetic for scaled dimensions, counts, limits, and derived measurements. Convert to the application's numeric `Point` coordinates only at the geometry/output boundary, with a documented precision policy and a final containment/limit check.

For each axis `a` in `{U, V}`:

```text
effectivePitchLimit[a] = min(spacing[a], 2 × wall[a])
count[a] = ceiling(length[a] / effectivePitchLimit[a])
pitch[a] = length[a] / count[a]
edgeClearance[a] = pitch[a] / 2
center[a, i] = edgeClearance[a] + i × pitch[a]
             = (i + 1/2) × length[a] / count[a]
for i = 0 … count[a] − 1
```

The Cartesian product of the U and V center coordinates forms the grid. Local coordinate `(u, v)` maps to plan coordinate using the rectangle origin and its two unit axis vectors. The result is centered by construction and uses equal pitches within each axis.

For every generated point, the engine verifies and records:

- the point is inside the rectangle, including a clearly defined boundary policy;
- adjacent center spacing along U is no greater than `spacingU`;
- adjacent center spacing along V is no greater than `spacingV`;
- the two U-end wall clearances are no greater than `wallU`; and
- the two V-end wall clearances are no greater than `wallV`.

Any failed postcondition, out-of-room coordinate, unsafe count, non-finite result, or numeric conversion that violates a limit invalidates the entire proposal. Studio must not drop a bad point and present the remainder as a valid generated grid.

### 6.3 Independent synthetic example

This example uses invented test values only. It is not NFPA text, a default, or engineering guidance.

Given `lengthU = 40 ft`, `lengthV = 20 ft`, `spacingU = spacingV = 30 ft`, and `wallU = wallV = 15 ft`:

```text
countU = ceiling(40 / min(30, 30)) = 2
countV = ceiling(20 / min(30, 30)) = 1
pitchU = 20 ft; pitchV = 20 ft
U centers = 10 ft, 30 ft
V center = 10 ft
proposal = (10,10), (30,10) in local room coordinates
```

A separate boundary fixture with `wallU = wallV = 12 ft` uses `effectivePitchLimit = 24 ft`, so `countU = 2`, `countV = 1`; expected local centers remain `(10,10)` and `(30,10)` and the recorded maximum wall clearance is `10 ft`. These expectations must be hand-derived independently of the implementation and stored as synthetic fixtures.

### 6.4 Output and determinism

A successful proposal contains:

- a stable proposal ID for the interactive session;
- floor ID, room ID, original polygon, confirmed scale snapshot, and local-axis orientation;
- exact rule-package pin and resolved parameter snapshots with source references;
- algorithm ID/version, counts, pitches, wall clearances, and ordered local/plan coordinates;
- ceiling and scope assumptions;
- structured findings and review references; and
- an input digest suitable for deterministic replay and staleness comparison.

The same canonical inputs and operation version must reproduce identical ordered coordinates, counts, measurements, findings, and digest without network access. Random IDs and timestamps are attribution/session metadata, not geometric inputs. Proposal generation does not create project device IDs or save anything.

## 7. Proposal UI and review workflow

### 7.1 Generate and preview

The editor command is available only as an entry point; command visibility does not bypass evidence gates. The user chooses an eligible confirmed room, confirms the limited ceiling conditions, selects the exact applicable reviewed rule package when more than one is available, and requests a proposal.

Studio displays ghost smoke detectors distinct from saved devices. The preview includes:

- room dimensions and confirmed scale reference;
- detector count and row/column counts;
- actual U/V pitches and all governing wall-clearance values;
- exact package ID, immutable revision, digest, adopted edition, amendments, and verification/review state;
- assumptions, exclusions, findings, and unresolved review requirements; and
- a per-device **Why is this here?** action.

Dimensions and evidence remain available in a textual panel; the canvas is not the only way to inspect the proposal. No network request, external AI service, or manufacturer selection is needed for generation or replay.

### 7.2 Accept

**Accept** creates all accepted smoke detectors and appends the sealed placement-decision record in exactly one normal project revision. It uses the existing authenticated editor lease, optimistic revision, authorization, validation, and audit path. A stale revision or failed validation saves nothing and preserves the proposal for review.

Acceptance does not relabel a proposal as code compliant or professionally approved. A placement `Fail`, missing/conflicting required evidence, invalid coordinate, or failed postcondition blocks acceptance. A `Requires Professional Review` finding remains visible in the saved evidence and is not cleared by clicking Accept.

On success, ghosts become ordinary editable devices with links to their placement evidence. The revision history identifies the placement operation and exact decision record.

### 7.3 Modify

**Modify** keeps the proposal unsaved and permits moving or removing individual ghosts. Each edit records the original coordinate or removed generated point, the revised state, and the user/action attribution available to the session.

After every modification, Studio recalculates containment, pairwise spacing, wall clearances, counts, findings, and evidence digests. Modify does not silently re-center the room, repair a manual edit, invent a new rule value, or hide a newly uncovered region. Out-of-room points and placement failures remain visible and block acceptance. The user can return to the deterministic generated grid by regenerating from unchanged inputs; that creates a fresh candidate proposal rather than overwriting saved history.

### 7.4 Reject and Undo

**Reject** discards the candidate proposal and changes no project devices, engineering records, revision number, or persisted state.

The existing project Undo behavior applies only after an accepted revision. Undo/restoration must restore both devices and their associated project state according to the existing history contract, without deleting immutable historical evidence or claiming that a later current layout still matches an old proposal. Reject and closing an unsaved preview require no undo revision.

## 8. Why is this here? and persisted evidence

Every accepted device links to the accepted decision and its own generated/modified coordinate record. **Why is this here?** displays:

- room identity, confirmed polygon and scale evidence;
- local axes, dimensions, row/column counts, pitch, wall clearances, and coordinate derivation;
- resolved constraint values and units;
- exact NFPA 72 edition and applicable local amendments established by the code profile;
- exact source locators and rule/fact references retained in the package snapshot;
- manufacturer constraints actually applied, or an explicit statement that none were selected;
- algorithm ID/version, input digest, assumptions, exclusions, and findings;
- proposal and acceptance timestamps/attribution;
- all modifications made in Modify before acceptance; and
- whether the current device coordinate still matches the accepted decision.

### 8.1 Additive schema-1 record

Add an optional `placementDecisions` collection to the existing strict `engineering` object. Existing projects without the collection remain valid and readable. Project schema remains `1`, the project database version remains unchanged, and no migration is planned.

Each immutable sealed decision contains at least:

- decision ID and accepted project revision;
- floor/room identity and canonical geometry/scale snapshots;
- exact rule-package pin and all rule definitions, resolved facts, code-profile data, source locators, and review references needed for offline replay;
- operation/version, inputs, units, input digest, assumptions, outputs, and structured findings;
- accepted device IDs and their coordinate/evidence links;
- pre-acceptance manual modifications; and
- acceptance timestamp and attributed user.

Extend engineering digest verification to these snapshots. A malformed or digest-corrupted decision produces a visible integrity finding and cannot supply a passing replay. Historical decisions remain reproducible from their embedded evidence when the global package or original source document is unavailable. Missing original bytes must remain distinguishable from retained derived evidence.

Later ordinary device edits do not rewrite an immutable decision. **Why is this here?** continues to show the historical rationale and reports a stale/current-coordinate mismatch, with History supplying the later revision evidence. A new accepted placement action appends a new decision rather than replacing an earlier one.

## 9. Findings and no-coordinate cases

The operation returns structured, human-readable findings using the existing five-outcome model where applicable. At minimum, tests must distinguish:

- no selected room or more than one selected room;
- suggested or dismissed rather than confirmed room geometry;
- missing, ambiguous, unconfirmed, or inapplicable scale;
- invalid, degenerate, self-intersecting, non-four-vertex, or nonrectangular geometry;
- unknown or unsupported ceiling conditions;
- an existing smoke detector in or on the room boundary;
- missing jurisdiction, project date, adopted NFPA 72 edition, amendments evidence, or required engineering review;
- missing, conflicting, unverified, inapplicable, or stale rule-package parameters;
- missing source pinpoints or invalidated review;
- unsupported operation version or algorithm version;
- invalid decimal values, units, counts, coordinate conversion, or arithmetic overflow/bounds; and
- any generated or manually moved point outside the room or violating a required limit.

A no-coordinate response may contain diagnostics and evidence gaps, but never a partial set of generated points presented as a valid proposal. Findings do not silently turn unknown into Pass or Not Applicable.

## 10. Security, offline, and compatibility constraints

- Placement is a pure local calculation over validated inputs. Imported text, source excerpts, and drawing content cannot execute instructions or change rule authority.
- Proposal generation and saved-decision replay require no external network access.
- Only the existing save API can persist Accept. Normal role, project visibility, editor lease, revision, and engineering-evidence authority checks remain enforced.
- Reject, preview, and failed/stale Accept create no revision.
- Existing schema-1 projects, manual device placement, calculations, catalog/rule packages, archive/restore, and electrical replay remain compatible.
- Real standards text, credentials, licensed source PDFs, customer drawings, account data, and secrets are not committed to Git.
- Synthetic packages in tests use invented values and identifiers and are clearly labelled non-engineering fixtures.

## 11. Test strategy

### 11.1 Red-first unit and contract tests

Before implementation, add focused tests that fail for the absent placement operation and evidence contract. Use synthetic rule packages with invented values, not copied NFPA text or implied legal defaults.

Cover:

1. independent hand-derived coordinates for one row, one column, multiple rows/columns, square and narrow rectangles;
2. exact spacing and wall-clearance boundaries plus immediately adjacent over-limit cases;
3. asymmetric axis limits and non-axis-aligned rectangles;
4. count ceiling behavior, centered coordinates, ordering, and Decimal precision;
5. invalid, zero, negative, missing, conflicting, unverified, and unit-mismatched parameters;
6. invalid/nonrectangular geometry, unconfirmed room/scale, unsupported ceilings, and existing smoke detectors;
7. final containment and postcondition failures, including manual out-of-room edits;
8. strict optional schema-1 evidence, unique decision/device links, canonical digests, corruption, and legacy-project compatibility;
9. deterministic replay and identical canonical output under repeated execution; and
10. offline replay without the global package, original PDF, URL, or network.

Expected coordinates in reference fixtures must be derived independently, not generated by the implementation under test.

### 11.2 Browser workflow tests

Use real Chromium scenarios with synthetic confirmed geometry and reviewed synthetic packages to cover:

- evidence-gated command behavior and readable no-coordinate findings;
- ghost preview, dimensions, counts, spacing, wall gaps, assumptions, and source/review evidence;
- Reject and preview close with no project mutation;
- Modify move/remove, recalculation, invalid-edit diagnostics, and regenerated-grid behavior;
- Accept creating the expected devices and exactly one revision;
- stale/failed Accept preserving unsaved work and saving nothing;
- Undo and exact reload/reopen persistence;
- per-device **Why is this here?**, manual-modification evidence, and later-edit staleness;
- encrypted archive/restore and offline saved-evidence replay; and
- ordinary projects without placement evidence remaining readable and editable.

Run focused tests before implementation where practical, then TypeScript, production build, the complete Node and browser suites, status/repository checks, and `git diff --check`.

### 11.3 Hosted and independent verification

Run the complete suite on hosted Windows for the exact candidate. Record actual totals, failures, skips, environment limitations, commit/tree IDs, and any unrun checks. Fresh-clone recovery must use the specified Node runtime and verify the remote head independently.

Owner interactive acceptance, independent software review, security review, qualified professional review, office testing, field acceptance, and release remain separate gates. Passing synthetic tests is never engineering approval.

## 12. Acceptance criteria

The design is implementation-complete only when:

1. eligible rectangular rooms produce the independently verified deterministic grid;
2. every listed no-coordinate case is explicit and cannot yield a partial valid proposal;
3. no production spacing default or unsupported NFPA/manufacturer claim exists;
4. preview, Modify, Reject, Accept, Undo, reload, history, and **Why is this here?** behave as specified;
5. accepted devices and sealed evidence save atomically in one revision and survive offline archive/restore/replay;
6. existing projects and project/schema/database version contracts remain compatible without migration;
7. focused and complete local and hosted Windows verification pass, with actual evidence recorded; and
8. the owner and required independent reviewers complete their separate acceptance gates without software tests being represented as professional approval.

## 13. Pre-design baseline observation

The new branch began at remote-matched `b2fae59760988e0973be2c6c8ee30e93e8fa5c69` with no M4 production changes. Clean `npm ci --ignore-scripts` installed 83 packages and reported zero vulnerabilities.

The first verification attempt used the environment's active Node `24.21.0`; TypeScript and production build passed, but account setup returned 500 instead of 202 and the complete runner timed out. The focused reproduction identified `ERR_CRYPTO_ARGON2_NOT_SUPPORTED` from that runtime. Directly running the same account test with the handoff-specified Node `24.19.0` passed. No account code was changed.

A subsequent verification run using the specified runtime passed TypeScript, production build, and 147 of 149 Node tests. The two private-HTTPS tests stopped at `spawnSync pwsh ENOENT` because PowerShell 7 was not on that invocation's path, and the browser stage did not run. The existing local M3 toolset supplied Node `24.19.0` and PowerShell `7.5.4`; the complete clean baseline then passed TypeScript, production build, all 149 Node tests, and all 34 Chromium scenarios with zero failures or skips. The output is retained in `artifacts/diagnostics/m4-baseline-specified.log`. No production code was changed to resolve either environment issue. This baseline predates the M4 implementation and is not evidence that the proposed placement behavior exists or is verified.
