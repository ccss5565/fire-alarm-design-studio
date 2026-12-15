# Engineering validation ledger

No verified code edition, manufacturer data, circuit calculation or professional approval is available. All device marks are generic drawing annotations. Unknowns remain unresolved in every mode and export. No operational use.

For each future check record input units, jurisdiction, scope and exceptions, licensed source and edition, exact model revision, independent hand example, error bounds, boundary tests and qualified reviewer. Reconcile discrepancies before enabling any claim. Keep policy margins separate from law and manufacturer constraints.

## 0.1.1 manual worksheet

Use synthetic test data only. All durations, loads, conductor properties, model identifiers, revisions, adjustment factors and ratings are entered by the operator. Generic symbols provide no ratings. A typed reference cannot establish that a document is authentic, current or applicable. Unknowns block affected results. A visible number is an unverified estimate even when the issue count is zero.

- One battery bank and one supply per worksheet. Enter off-drawing base loads plus one contribution per symbol. Keep battery currents separate from simultaneous supply outputs. Base, auxiliary, NAC and SLC output categories must be mutually exclusive. Assign positive circuit loads explicitly.
- Battery arithmetic combines current and duration for each state, then applies the entered factor. Compare the example worksheets in the [Potter Advanced Fire Training Manual, 8700055 Rev H, section 7, pp. 7-52–7-54](https://www.pottersignal.com/product/training/8700055_FireTrainingManual.pdf#page=56). No manual-specific rating or duration is supplied by Studio.
- Voltage drop uses a DC pair with all load modeled at the far end, only after the user selects that assumption. Estimated one-way length equals confirmed plan length plus entered extra length. Loop resistance uses twice that length. See the [lump-sum example on page 7-53](https://www.pottersignal.com/product/training/8700055_FireTrainingManual.pdf#page=57). Other wiring arrangements, temperature, waveform effects, shared returns, separate supplies and routing constraints are outside this estimate.
- Studio's separate [expansion policy](MASTER_PROMPT.md#L263) adds 10% to adjusted battery demand, with a separate charger maximum. Output capacity reserves 10% of the entered limit. Address reserves round up. No policy margin substitutes for regulatory or product requirements.
- Synthetic hand check for tests only. Standby contributes 2.4 Ah and alarm contributes 0.1 Ah. The fixture's adjustment of 1.2 yields 3.0 Ah, then Studio adds 0.3 Ah. With 11 hypothetical addresses, 2 remain reserved. A 1 Ω synthetic loop at 0.6 A drops 0.6 V. See tests/electrical.test.mjs. These examples are arithmetic checks only.

All input changes recalculate from the current draft. Apply stores the inputs in the project revision. Undo, device edits, assignments and calibration changes recompute affected results. Missing, ambiguous and legacy scales block electrical length estimates. Displayed values may be rounded. Professional engineering validation, manufacturer compatibility checks, conductor selection approval, field testing and jurisdictional review remain open.

## Plan measurements

Only a user scale supplies real units. Areas use the absolute shoelace sum divided by two times the square of feet per drawing unit. Suppress area on crossed, degenerate, mixed-scale or enclosing-detail outlines. Perimeter includes the closing edge. Manual ceiling heights do not establish coverage. Only SLC and NAC paths enter electrical worksheets. The 20 by 10 ft rectangle is synthetic, with 60 ft perimeter and 200 square feet.

## M2 architectural evidence and revisions

PDF text, OCR and DXF layer names provide reviewable suggestions only. Confidence is an interface cue, not measured recognition accuracy. Confirm or edit the kind and label before relying on a candidate; no identification supplies scale, code compliance, occupancy classification or authoritative geometry. DXF rendering remains bounded to supported line and polyline entities. Verify all dimensions and architectural conditions against the original drawing.

Plan comparison locates changed pixels in bounded, aligned previews. A revision cloud does not establish what architectural element changed. Nearby devices and crossing routes receive review suggestions, never automatic moves, rewiring, recalculation or approval. Visually inspect every cloud and affected item. Accepting or dismissing a suggestion records review state only. Original plans and existing design coordinates remain intact. SVG and print output stay marked UNVERIFIED DRAFT and require independent qualified review before any operational use.

## M3 source gates and compatibility

Source facts retain exact document identity/revision, original-byte metadata when lawfully available, a real page/section/table/figure/note pinpoint, units, conditions, applicability, exceptions, extraction method, verifier, and review timestamps. Null is missing, not zero. Changing engineering content invalidates prior verification; a note-only revision does not transfer professional review. Verification precedence is Conflicting, Incomplete, Unverified, Source checked, then exact-scope Engineering reviewed.

Equipment matching uses exact model IDs/revisions and participant roles, never manufacturer or family similarity. A compatibility query must exactly match the circuit type, all settings, required modules, and end-of-line conditions. Counts and Decimal currents are checked in declared units. Missing evidence is Unknown, documented prohibitions remain Prohibited, and contradictory evidence is Conflicting. Publication and review gates do not infer a listing or professional approval. All five real first-slice candidates remain disabled; see `evidence/m3-source-validation.md` §21 for the owner closeout and per-job field-only acceptance. No field test or signed package-level G3/G4 attestation is claimed.

## Typed operations and independent fixtures

Pure operations use decimal strings and Decimal arithmetic at precision 40, safe integers for counts, canonical outputs, and explicit findings. Missing input never becomes zero. The independent hand-derived fixtures in `tests/fixtures/electrical.json` are the expected-value authority, not output generated from the implementation:

- Battery: `0.2 A × 24 h + 0.6 A × 10/60 h = 4.9 Ah`; factor 1.2 gives 5.88 Ah; separate Studio 10% reserve gives 0.588 Ah and 6.468 Ah required.
- Continuous capacity: 2 A limit and 1.5 A used produce 0.2 A Studio reserve, 1.8 A usable, and 0.3 A remaining.
- Discrete capacity: 159 limit and 143 used produce `ceil(15.9) = 16` reserved, 143 usable, and zero remaining.
- Radial NAC estimate: 200 ft plan plus 20 ft extra, 18 Ω/1000 ft, 500 mA, 24 V source, and 20 V minimum produce 220 ft one way, 7.92 Ω loop, 3.96 V drop, 20.04 V end, and 0.04 V margin.

The confirmed non-voice comparison applies the owner-selected 20% battery allowance once before the separate Studio 10% expansion reserve. The synthetic 10 Ah subtotal therefore produces a 12 Ah workbook comparison and 13.2 Ah including Studio expansion. It does not resolve the documented manual/calculator discrepancy, establish workbook rounding parity, select a battery, or approve a design. NAC and SLC conductor preferences in the source register are not automatic production defaults; route, product, setting, listing, and project evidence remain required.

The legacy worksheet adapts finite display numbers only at its numeric boundary. Typed runs retain the original decimal strings and units. Radial results remain suppressed unless topology and assignments are confirmed. No conductor gauge, cable classification, equipment rating, duration, or code requirement is inferred from a generic symbol.

## Five outcomes, saved runs, and upgrades

Rule outcomes are Pass, Fail, Not Applicable, Insufficient Information, and Requires Professional Review. Resolved false applicability precedes evaluation; unknown applicability/evidence, unresolved exceptions, and unsupported operations cannot pass. A known threshold violation remains Fail even with unrelated missing information or mandatory review. Raw manufacturer demand and Studio reserve are evaluated separately. Unresolved Indiana adoption and lawful NFPA access create findings, not an assumed edition or substantive code rule.

Explicit catalog application preserves prior manual values/sources and records manual, catalog, or mixed provenance. Missing facts leave existing values unchanged, explicit zero remains zero, and conflicting or cross-model values cannot be applied. Saved runs are content-addressed and attributed. Staleness compares the complete input/dependency projection. Read-only package comparison exposes affected selections/runs and invalidated reviews; explicit upgrade acceptance reseals affected selections, appends recalculated runs, and preserves immutable history and manual overrides. Cancel is non-mutating and global rollback does not repoint projects.

`reproduceCalculationRun` verifies strict schema, snapshot and input digests, supported operation versions, and canonical outputs/findings using only embedded evidence. Corruption and replay mismatch yield no numeric passing output. Encrypted restore and historical import use the same reproduction path without manufacturer originals or current packages. These software checks are not professional engineering approval or real-equipment acceptance.
