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
