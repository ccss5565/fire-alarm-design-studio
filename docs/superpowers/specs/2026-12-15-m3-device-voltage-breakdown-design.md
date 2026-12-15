# Milestone 3 Device-by-Device NAC Voltage-Drop Breakdown Design

**Date:** December 15, 2026  
**Target application:** 0.4.1  
**Specification:** 0.1.0  
**Project schema:** 1  
**Branch:** `dev/0.4.1-incomplete`  
**Base:** `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`  
**Status:** Owner-approved design, written specification and implementation plan; implementation, final local/hosted verification and fresh-clone recovery passed; separate owner interactive and independent acceptance remain pending

## 1. Purpose

Add an inspectable, device-by-device voltage-drop breakdown for supported notification appliance circuits as a separate Milestone 3 patch before Milestone 4 implementation. The designer must be able to select a NAC, establish its supported electrical order, and inspect every ordered device and preceding conductor segment without losing the existing circuit-level estimate.

This is a deterministic calculation and review feature. It does not infer actual wiring from drawing proximity, distribute an aggregate circuit drop across devices, create code or manufacturer requirements, or constitute professional approval.

The owner approved the separate-operation approach, the design, this written specification and the subsequent implementation plan on December 15, 2026. Tasks 1–4 are implemented; final local/hosted verification and fresh-clone recovery passed. Separate owner interactive and independent acceptance remain pending.

## 2. Existing architecture and observed limits

The pre-design trace established the following current behavior:

- `shared/electricalOperations.ts` implements `radialNacDrop` as `radial-nac-drop@1`. It is a DC-pair, all-load-at-the-far-end lump-sum calculation using aggregate one-way length, conductor resistance, total current, source voltage and minimum voltage.
- `shared/electrical.ts` calls that operation from `calculate(project)` and returns numeric circuit-level `plan`, `installed`, `loop`, `drop`, `end` and `margin` fields. It also returns assigned device objects as `members`, but their array order is placement/project order, not electrical wiring order.
- `shared/design.ts` stores device-to-route assignment through `device.load.nac`. A route circuit stores aggregate `extra`, `ohms`, `volts`, `minimum`, `radial`, conductor text and source text. It has no ordered device path, segment ID, segment length or separate minimum-voltage provenance.
- `src/Calculations.tsx` recomputes `calculate(p)` while editing, displays the far-end result on each NAC circuit, and persists worksheet/route/device edits through the existing Apply changes path.
- `shared/engineering.ts`, `shared/savedCalculations.ts`, `src/engineeringActions.ts` and `server/engineering.ts` implement sealed, content-addressed scalar rule runs, canonical replay, immutable history and dependency staleness. Their calculation outputs are scalar records, not structured device arrays.
- `projectRuleInputs` currently maps selected worksheet/capacity fields and leaves unrecognized rule inputs unresolved. It is not an existing persisted device-voltage-breakdown result.
- Existing route and device context references digest the complete current records. Additive path fields therefore participate in the existing saved-run staleness convention without a second stale-result store.
- `tests/fixtures/electrical.json`, `tests/electrical-typed.test.mjs`, `tests/electrical.test.mjs` and `tests/worksheet.spec.ts` independently cover the existing operations, worksheet integration and browser recalculation behavior.

The existing independent radial reference remains authoritative for the old operation: 200 ft plan length + 20 ft extra, 18 Ω/1000 ft, 500 mA, 24 V source and 20 V minimum produce 220 ft one-way, 7.92 Ω loop resistance, 3.96 V drop, 20.04 V end voltage and 0.04 V margin. This patch must not change those values or the operation's findings.

## 3. Considered approaches and decision

### 3.1 Extend `radial-nac-drop@1` directly

This would place ordered arrays beside the existing aggregate inputs and structured rows beside scalar outputs. Although it would reuse one function name, it would blur two different engineering assumptions and complicate the scalar rule-output and replay contracts. It is rejected.

### 3.2 Add a separate point-to-point operation and explicit optional path data

A new pure operation will consume explicit ordered segments and device loads. The existing `calculate(project)` circuit result will expose its structured result beside the unchanged lump-sum fields. Optional route data will persist only the inputs, not a duplicate derived result. This is the approved approach.

### 3.3 Infer electrical order from canvas geometry

Device proximity, symbol placement order or the nearest route point cannot establish actual electrical order or conductor length. Such inference could create plausible but unsupported intermediate voltages. It is rejected.

## 4. Goals

1. Preserve the verified far-end lump-sum method, its evidence and every existing M3 expected value.
2. Add point-to-point results only for an explicitly supported radial path with ordered devices, stable segments, lengths, loads, conductor data, source voltage and documented minimum voltage.
3. Let the designer select a NAC and inspect every explicitly ordered device in electrical order.
4. Show the device/floor, preceding segment and length, segment load, segment drop, device voltage, documented minimum and remaining margin for each row.
5. Expose source voltage, conductor assumptions and minimum-voltage provenance beside the rows.
6. Compare at calculation precision, round only for presentation, and identify the lowest-margin and failing devices deterministically.
7. Keep missing inputs, incomplete paths and unsupported arrangements visibly unresolved.
8. Reopen older projects with aggregate totals but no device order without inventing rows or invalidating the old totals.
9. Extend the existing live calculation result with stable IDs so the UI and later reports consume the same records.
10. Add an independent hand-derived radial reference with unequal segment lengths and unequal device loads, including explicit verification of the final device.

## 5. Non-goals and preserved boundaries

This patch does not implement:

- automatic wiring-order inference, automatic routing, cable selection or pathway occupancy;
- branched, T-tapped, looped, shared-return, mixed-resistance or other non-supported topology calculations;
- AC, filtered-DC waveform, temperature, terminal, contact, power-supply regulation or manufacturer-specific voltage models beyond the explicitly entered DC-pair inputs;
- a substantive NFPA 72 rule, an adopted minimum voltage, an equipment rating or a professional compliance conclusion;
- printable reports, wire-pull sheets, affected-sheet reissue lists, revision impact tracking or reassignment workflows;
- a project schema or SQLite migration;
- changes to the preserved M4 specification or `dev/0.5.0-incomplete`;
- a merge, release, installation, field acceptance or engineering approval.

Explicitly entered synthetic or manually documented values remain subject to the application's existing review and provenance limitations. The patch does not label a circuit compliant because a numeric margin is nonnegative.

## 6. Additive schema-1 input contract

### 6.1 Ordered path

Add an optional `devicePath` property to the existing route `circuit` object. Its logical contract is:

```ts
type DevicePath = {
  topology: 'radial' | 'branched-or-other'
  entries: {
    deviceId: string       // existing device UUID
    segmentId: string      // persisted segment UUID; never an array index
    lengthFt: number       // preceding one-way segment length
  }[]
}
```

The entry array order is the electrical order from the source toward the far end. Each entry's segment is the conductor pair immediately preceding that device. The first segment runs from the source to the first device; every later segment runs from the preceding ordered device to that entry's device.

The UI generates and persists a UUID for each new segment. Stable identity must survive recalculation, save, reload and archive/restore. Reordering or editing a path is an explicit design change, not a silent renumbering. Future routing work may supply these same ordered records through its own reviewed workflow.

A `radial` path is eligible for point-to-point calculation only when its entries form an exact permutation of the NAC's resolved assigned devices:

- every assigned device appears exactly once;
- no duplicate, unknown, unassigned or wrong-circuit device appears;
- every segment ID is a unique, valid persisted UUID;
- every preceding segment has a supported positive one-way length; and
- each device has a known NAC load. An explicitly entered zero remains a known zero.

The path may be saved while incomplete, subject to the existing project validation and save rules, but incomplete data cannot produce a resolved breakdown. An explicitly selected `branched-or-other` topology remains readable and returns an unsupported-condition finding rather than calculated device voltages.

No aggregate `planFt`, `extraFt`, circuit current, total drop or end margin may be divided, interpolated or otherwise allocated to manufacture path entries. Explicit segment lengths do not depend on inferring lengths from the aggregate route. Geometry-derived lengths supplied by later milestones must establish their own confirmed-scale evidence before entering this contract.

### 6.2 Minimum-voltage provenance

Add an optional `minimumSource` text reference to the existing route circuit. It identifies the document, revision and pinpoint supporting the entered device minimum. It remains optional at persistence so older and incomplete projects can open and be edited.

A numeric `minimum` without `minimumSource` is visibly undocumented for this breakdown. Device voltages may still be calculated when their own dependencies are resolved, but margins, lowest-margin selection and below-minimum identification remain unresolved until both the numeric minimum and its provenance are present.

Existing `wire`, `source`, `ohms`, `volts` and `minimum` fields remain in use. The breakdown exposes the source voltage and its existing circuit evidence, conductor description/resistance and their existing source text, and the new minimum-specific reference. It does not silently repurpose the far-end `radial` checkbox as confirmation of an ordered path; `devicePath.topology` is the separate topology input.

### 6.3 Compatibility

All additions are optional in project schema `1`. Existing route records without `devicePath` or `minimumSource` remain valid. There is no migration and no database `user_version` change.

For a NAC without `devicePath`, the new result has a `not-configured` state and an empty row array. The existing circuit totals, issues and application state remain unchanged merely because this optional path is absent. Once a designer creates a path, its invalid, missing or unsupported conditions become visible findings associated with that NAC.

## 7. Point-to-point calculation

### 7.1 Separate versioned pure operation

Add a pure `radialNacDeviceDrop` operation with formula/operation identity `radial-nac-device-drop@1` in the shared electrical operations module. It is a worksheet calculation operation in this patch; it is not added to the scalar rule-package union or sealed calculation-run output schema.

Its inputs include:

- source voltage and documented minimum voltage as canonical decimal strings or null;
- the minimum-voltage source reference as nonblank text or null;
- conductor resistance in Ω/1000 ft;
- the topology and ordered device/segment identities;
- each preceding one-way segment length; and
- each device's NAC current in mA.

The integration supplies floor/device display identity and source references without allowing presentation text to affect arithmetic. Decimal inputs retain the existing canonical validation and 40-digit Decimal precision. Invalid, non-finite, negative or otherwise unsupported values produce structured findings. Unknown never becomes zero.

### 7.2 Decimal formulas

For ordered device `i`, with devices numbered from the source:

```text
segmentLoadmA[i] = Σ(deviceLoadmA[j]), for j = i … final
loopOhms[i] = 2 × lengthFt[i] × ohmsPer1000Ft ÷ 1000
segmentDropV[i] = loopOhms[i] × segmentLoadmA[i] ÷ 1000
cumulativeDropV[i] = Σ(segmentDropV[k]), for k = first … i
deviceV[i] = sourceV − cumulativeDropV[i]
marginV[i] = deviceV[i] − minimumV
```

The factor of two represents the supported DC-pair outgoing/return conductor assumption. Segment current includes the current device and all downstream devices; it is not the device's individual current and is not an allocated share of the circuit total.

### 7.3 Dependency-aware unresolved values

Findings use the existing `missing-input`, `invalid-input` and `unsupported-condition` categories with stable paths that identify the circuit, entry, device or segment as applicable.

- A missing device load remains unknown. Any segment load that depends on it is null, and every downstream electrical value whose dependency chain includes that segment is null.
- A missing or invalid segment length leaves that segment's resistance/drop and every dependent device voltage unresolved; independent earlier values need not be erased.
- Missing conductor resistance prevents segment drops, although independently known ordered loads and lengths remain inspectable.
- Missing source voltage prevents device voltages and margins, even if segment drops can be calculated.
- Missing minimum voltage or its required provenance prevents margins and failure/lowest-margin classification. It does not falsify an independently calculable device voltage.
- Unsupported topology produces no calculated segment drops, device voltages or margins. Explicit entries may remain visible for diagnosis, but they are not a resolved radial result.
- An invalid/incomplete device permutation produces findings and no resolved breakdown. Studio does not fill missing order from `members`, floor arrays, coordinates or labels.

No `NaN`, infinity, undefined numeric output or formatted placeholder may enter the result. A display dash means unavailable and is accompanied by the relevant finding.

### 7.4 Exact comparison and presentation

All arithmetic, cumulative values, minimum comparisons and lowest-margin selection use canonical Decimal values. Conversion or rounding for presentation occurs only after those decisions and never feeds back into the calculation.

A row is below minimum exactly when its calculated `marginV < 0`. Zero margin is not below minimum. Near-boundary tests must distinguish an exact zero from a negative value smaller than the display precision.

The result identifies:

- `failingDeviceIds`: every below-minimum device in electrical order;
- `lowestMarginDeviceIds`: every device tied at the exact minimum margin, in electrical order; and
- the exact lowest margin value when classification is resolved.

The UI may summarize one tied device for compactness only if it also exposes all tied IDs in the detailed view. Neither list is populated from rounded display values or incomplete margins.

## 8. Shared calculation result

Extend each NAC object returned by `calculate(project).circuits` with a `deviceVoltage` record. SLC results do not acquire NAC device rows. The logical record is:

```ts
type DeviceVoltageResult = {
  formulaId: 'radial-nac-device-drop@1'
  status: 'not-configured' | 'resolved' | 'unresolved' | 'unsupported'
  sourceV: string | null
  minimumV: string | null
  minimumSource: string | null
  conductor: {
    description: string | null
    ohmsPer1000Ft: string | null
    source: string | null
    assumptions: string[]
  }
  rows: {
    deviceId: string
    floorId: string
    floorName: string
    deviceLabel: string
    segmentId: string
    segmentLengthFt: string | null
    segmentLoadmA: string | null
    segmentDropV: string | null
    deviceV: string | null
    minimumV: string | null
    marginV: string | null
    belowMinimum: boolean | null
  }[]
  lowestMarginDeviceIds: string[]
  failingDeviceIds: string[]
  lowestMarginV: string | null
  findings: CalculationFinding[]
}
```

`resolved` means every row has a documented minimum, margin and exact classification. `unresolved` retains any independently supported values but identifies what remains unknown. `unsupported` identifies the topology limitation. `not-configured` contains no inferred rows.

The existing aggregate `loop`, `drop`, `end` and `margin` fields retain their current number-valued adapter behavior and far-end meaning. The new structured result retains decimal strings so inspection and later consumers need not recover precision from display numbers.

Only the path inputs are persisted in the project. Derived rows are recalculated from those inputs and are not duplicated into project engineering evidence. This prevents a saved row copy from being presented as current after an edit. Future reports must call or otherwise consume this same shared result rather than reimplementing segment arithmetic.

Existing full-route and full-device digests continue to cover the new input fields and load/order changes. Existing saved calculation-run seals, operation-version dispatch, numeric output records, replay comparisons and immutable history remain unchanged. Regression tests must prove that old sealed runs reproduce exactly and that relevant path edits are visible to the existing current/stale basis.

## 9. Calculations UI

### 9.1 Selection and editing

The Circuits section gains a **Device voltage breakdown** area with a NAC selector. The selector lists existing NAC routes by floor and label. Selecting an unsupported or incomplete NAC shows its findings rather than hiding it or substituting another circuit.

For the selected NAC, the designer can:

- choose single radial path or branched/other topology;
- add assigned devices to the electrical path;
- move entries earlier or later without using row position as identity;
- enter the preceding one-way length for each persisted segment;
- enter the minimum-voltage document/revision/pinpoint; and
- review all results before using the existing Apply changes action.

Controls follow existing read-only, invalid-input, cancel, dirty-state and save behavior. No breakdown edit writes directly to storage. Removing or reassigning a device through the existing Devices controls recalculates path validity and leaves an explicit unresolved finding rather than silently dropping its row from a configured path.

### 9.2 Inspection

The selected result displays:

- the unchanged far-end estimate, clearly distinguished from the point-to-point breakdown;
- source voltage and circuit evidence;
- conductor description, Ω/1000 ft, DC-pair assumption and conductor/circuit source;
- documented minimum and `minimumSource`;
- ordered rows with device ID/label, floor/location, preceding segment ID/length, segment load, segment drop, device voltage, minimum and remaining margin;
- exact lowest-margin and below-minimum summaries, including ties and the final device; and
- all unresolved or unsupported findings adjacent to the affected breakdown.

A zero displays as zero; a dash means unavailable. Negative margins use the existing prominent negative styling. Display formatting may use the established maximum-three-decimal convention or a clearer inspection format, but tests must prove that formatting cannot change classification.

The table has accessible headers and device/segment names in addition to UUIDs. Narrow layouts may scroll the table horizontally without hiding the device identity or findings. Read-only users can select and inspect every saved row even though editing controls are disabled.

### 9.3 Older and unresolved projects

An older project with valid far-end totals opens exactly as before and shows **Device order not recorded** with no device rows. It does not acquire a new failure merely because the optional feature was never configured.

A configured but incomplete path shows only its explicit entries and unresolved values. Unsupported topology remains visible as such. Neither state manufactures a passing row or replaces the old far-end result with a point-to-point value.

## 10. Independent reference and test strategy

### 10.1 Red-first implementation coverage

Before production implementation, add focused tests that fail for the absent operation, optional input contract, shared result and UI. Preserve all existing fixture expectations literally; the implementation must never calculate its own expected reference values.

The independent fixture will be appended to `tests/fixtures/electrical.json` with synthetic assumptions, derivation, exact expected rows, pending reviewer identity and limitations. Focused unit coverage belongs in `tests/electrical-typed.test.mjs`; project integration belongs in `tests/electrical.test.mjs`; real Chromium workflows belong in `tests/worksheet.spec.ts` or a focused new browser suite. Archive/schema tests will cover additive persistence and older-project reopening.

### 10.2 Hand-derived radial reference

Use three ordered devices with unequal segment lengths and unequal device loads:

- source = 24 V;
- documented minimum = 20 V with a synthetic source reference;
- conductor resistance = 5 Ω/1000 ft;
- D1: preceding segment 100 ft, device load 100 mA;
- D2: preceding segment 50 ft, device load 200 mA;
- D3: preceding segment 200 ft, device load 300 mA.

Independent derivation:

```text
D1 segment load = 100 + 200 + 300 = 600 mA
D1 loop = 2 × 100 × 5 ÷ 1000 = 1 Ω
D1 drop = 1 × 600 ÷ 1000 = 0.6 V
D1 voltage = 24 − 0.6 = 23.4 V
D1 margin = 23.4 − 20 = 3.4 V

D2 segment load = 200 + 300 = 500 mA
D2 loop = 2 × 50 × 5 ÷ 1000 = 0.5 Ω
D2 drop = 0.5 × 500 ÷ 1000 = 0.25 V
D2 voltage = 24 − 0.6 − 0.25 = 23.15 V
D2 margin = 23.15 − 20 = 3.15 V

D3 segment load = 300 mA
D3 loop = 2 × 200 × 5 ÷ 1000 = 2 Ω
D3 drop = 2 × 300 ÷ 1000 = 0.6 V
D3 voltage = 24 − 0.6 − 0.25 − 0.6 = 22.55 V
D3 margin = 22.55 − 20 = 2.55 V
```

The expected ordered rows are:

| Device | Segment length | Device load | Segment load | Segment drop | Device voltage | Margin |
|---|---:|---:|---:|---:|---:|---:|
| D1 | 100 ft | 100 mA | 600 mA | 0.6 V | 23.4 V | 3.4 V |
| D2 | 50 ft | 200 mA | 500 mA | 0.25 V | 23.15 V | 3.15 V |
| D3 | 200 ft | 300 mA | 300 mA | 0.6 V | 22.55 V | 2.55 V |

D3 must be explicitly asserted as both the final device and sole lowest-margin device. The cumulative point-to-point drop is 1.45 V. This is a separate result from the conservative far-end estimate and must not overwrite that estimate.

### 10.3 Required unit and integration cases

Cover at minimum:

1. every reference row and every field, including D3's final segment load, drop, voltage and margin;
2. stable device/segment IDs and deterministic electrical ordering across repeated calculation;
3. exact zero margin and a negative margin below display precision;
4. a below-minimum case at 23 V documented minimum: D1 = 0.4 V, D2 = 0.15 V and D3 = −0.45 V, with D3 failing and lowest;
5. multiple failures and exact lowest-margin ties in deterministic electrical order;
6. known zero device current versus a missing current;
7. each missing/invalid source, conductor, segment length, device load, minimum and minimum provenance dependency;
8. duplicate, omitted, unknown and wrong-circuit devices, and duplicate/invalid segment IDs;
9. unsupported branched/T-tapped topology with no calculated passing rows;
10. no allocation of aggregate totals when ordered data are absent;
11. additive schema parsing, save/reload, archive/restore and exact input persistence;
12. an older project with totals but no path opening with `not-configured`, zero rows and unchanged old outputs/issues;
13. recalculation after load, assignment, order, segment-length, conductor, source-voltage and minimum edits;
14. existing route/device digest staleness with the additive fields; and
15. unchanged `radial-nac-drop@1` outputs/findings and unchanged sealed scalar-run replay.

### 10.4 Browser and regression verification

Real browser scenarios must cover NAC selection, explicit ordering/reordering, segment and provenance entry, every displayed column, lowest/failing summaries, unresolved and unsupported states, read-only inspection, Apply changes, reload/reopen and older-project behavior. A display-rounding scenario must distinguish an exact boundary from a failure that appears rounded to zero.

Run focused red/green tests, TypeScript, production build, the complete Node and Chromium suites, `npm run status`, repository checks and `git diff --check`. Record actual totals, failures, skips and environment limitations. Hosted Windows verification and fresh-clone recovery are required for the completed implementation candidate.

Passing synthetic arithmetic or browser tests is not professional validation. Owner interactive acceptance, independent software review, security review, qualified fire-alarm professional review, office testing, field acceptance and release remain separate gates.

## 11. Later-milestone dependencies

These are contract handoffs only; this patch does not implement the later milestones:

- **M4:** routing supplies ordered segment IDs and lengths, plus cable occupancy for shared segments. Geometry-derived lengths must carry confirmed routing/scale evidence and explicit user review. M4 must not recalculate device voltage through a parallel formula or silently overwrite locked/manual paths.
- **M5:** change workflows track affected devices, segments and circuits, including old and new circuit assignments. Those workflows consume the stable IDs and invalidate/recalculate affected results without rewriting immutable history.
- **M6:** reporting consumes the shared device/segment records for printable device voltage-drop reports, segment-by-segment wire-pull sheets and affected-sheet reissue lists. M6 does not redistribute totals or create a second arithmetic implementation.

The existing M4 design and branch remain unchanged while this 0.4.1 patch is specified, implemented, verified and reviewed.

## 12. Acceptance criteria

The patch design is implementation-complete only when:

1. the old far-end operation and every existing M3 reference value remain unchanged;
2. supported radial paths produce every independently derived row, including the final device;
3. segment loads and drops use actual ordered downstream loads and explicit lengths, never allocated totals;
4. all required row, source, conductor and minimum-provenance fields are inspectable;
5. comparison, failure and lowest-margin decisions use calculation precision rather than display rounding;
6. missing, invalid, incomplete and unsupported cases remain explicit and unresolved;
7. older projects open without fabricated rows or changed old totals;
8. stable IDs, shared results, persistence, recalculation and existing staleness/replay contracts are verified;
9. requirements, tests, changelog, handoff, evidence and review records reflect actual observed results; and
10. the owner and required independent reviewers complete their separate acceptance gates without software tests being represented as engineering approval.

## 13. Pre-design baseline and current status

The distinct local branch `dev/0.4.1-incomplete` and isolated worktree `artifacts/worktrees/m3-0.4.1` begin at `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`. The prior M3 development base descends from reviewed head `ae5713cccecbff79818d738522e739951b6d6a0b`; main merge `3270a5ac1eec27bf640c31ea87d9c5e383266068` has the previously verified identical tree. No M4 implementation is included.

Using the established local Node `24.19.0` and PowerShell `7.5.4`, clean installation added 83 packages and reported zero vulnerabilities. The completed pre-edit verification passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures or skips. Nonfatal chunk-size and Lucide `use client` warnings remained. The retained log is `artifacts/diagnostics/m3-0.4.1-baseline.log`.

This is a pre-edit baseline only. After the documentation and version edits, the first design-checkpoint run passed TypeScript/build and 148 of 149 Node tests before the unchanged Windows clipboard harness raised `ExternalException`; the focused launcher suite then passed 2/2. A complete rerun passed TypeScript, production build, all 149 Node tests and all 34 Chromium scenarios with zero failures or skips. Logs are retained in `artifacts/diagnostics/`.

No device-breakdown production behavior, independent reference fixture, migration, installation, merge, release or engineering approval exists yet. The owner approved this written specification on December 15, 2026. The implementation plan is `docs/superpowers/plans/2026-12-15-m3-device-voltage-breakdown.md`; the owner approved it separately on December 15, 2026. Tasks 1-2 are implemented only as described in that plan; the shared result, UI, remaining verification and acceptance gates stay separate.
