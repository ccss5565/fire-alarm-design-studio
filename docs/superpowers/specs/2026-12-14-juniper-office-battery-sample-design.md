# Juniper Office Battery Sample Design

**Date:** December 14, 2026  
**Application:** 0.4.0  
**Specification:** 0.1.0  
**Project schema:** 1  
**Branch:** `dev/0.4.0-incomplete`  
**Status:** Approved design; implementation and automated verification complete; awaiting owner interactive verification

## Purpose

Add a third built-in sample project that opens with a native office floor plan, placed devices, routes, and populated battery-sizing inputs. The owner can use it to check the existing battery worksheet and persistence behavior without manually recreating a project.

The sample uses synthetic data only. It does not introduce automatic device placement, spatial reasoning, code-compliance analysis, new engineering formulas, or a product battery recommendation.

## Approaches considered

1. **Dedicated battery-sample factory — approved.** Add `batterySample()` beside the existing sample factory and include its result in the sample-project cards. Reuse the existing synthetic office geometry without changing the Meridian Commons or Oakwood Clinic outputs.
2. **Named sample-variant union.** Rejected for this change because replacing the existing boolean selector would touch established callers without providing needed behavior.
3. **General configurable sample generator.** Rejected as unnecessary abstraction for one additional example.

## Sample project

Add a sample card named **Juniper Office**. It opens as a new editable project through the existing `create()` flow, so its project ID differs from the template and from other opened copies.

Reuse the native office background and the existing synthetic device and route geometry. The sample contains placed symbols and SLC/NAC routes; no external drawing, customer data, or downloaded blueprint is embedded.

Populate the existing project worksheet with:

| Input | Synthetic value |
| --- | ---: |
| Base standby | 200 mA |
| Base alarm | 600 mA |
| Standby duration | 24 hours |
| Alarm duration | 10 minutes |
| Adjustment factor | 1.2 |
| Selected battery | 7 Ah |
| Charger maximum | 8 Ah |

Set the worksheet source to **Synthetic battery arithmetic fixture; not equipment documentation.** Leave unrelated auxiliary and supply-limit inputs unknown rather than inventing equipment ratings.

The owner approved a test-driven design refinement on December 14: every placed device receives explicit **0 mA standby** and **0 mA alarm** contributions with source **Synthetic zero-load base arithmetic fixture; not equipment data.** The existing calculator includes every placed symbol, so blank device currents would make the estimate unavailable. These known synthetic zeros isolate the base-load arithmetic shown by the owner; they are not equipment ratings. Other device and route electrical inputs remain unset.

## Expected arithmetic

The existing calculation engine must produce these results from the populated base inputs:

- standby demand: `0.2 A × 24 h = 4.8 Ah`;
- alarm demand: `0.6 A × (10 / 60) h = 0.1 Ah`;
- adjusted demand: `(4.8 + 0.1) × 1.2 = 5.88 Ah`;
- separate Studio reserve: `5.88 × 0.1 = 0.588 Ah`;
- required battery: `5.88 + 0.588 = 6.468 Ah`;
- battery remaining: `7 - 6.468 = 0.532 Ah`.

These are arithmetic-fixture expectations only. The selected 7 Ah value is not represented as a manufacturer recommendation or a compliant design.

## Implementation boundaries

- Add the dedicated factory in `src/sample.ts` and its result to the existing sample list in `src/main.tsx`.
- Preserve Meridian Commons, Oakwood Clinic, the application version, specification version, and project schema.
- Do not modify battery formulas or calculation presentation.
- Update the user-facing sample-project documentation and changelog with the implementation.
- Record focused and full verification in the repository's normal progress, handoff, task, and evidence records.

## Test strategy

Add focused browser coverage that:

1. Opens **Juniper Office** from Sample projects and confirms its plan, devices, and routes render.
2. Opens Calculations and checks every populated worksheet value, the synthetic source label, **6.468 Ah** required battery, and **0.532 Ah** remaining.
3. Reloads the saved project and confirms the worksheet and calculated results persist.
4. Changes the selected battery in the opened copy, saves the change, returns to Sample projects, and opens a fresh **Juniper Office** copy with the original 7 Ah value.
5. Confirms the fresh copy has a different project URL/ID and the original samples remain available.

Run focused tests before implementation where practical and confirm the new sample-specific checks fail because the card is absent. After implementation, run focused browser coverage, TypeScript, the complete Node and browser suites, and the repository's standard verification/status commands. Record actual totals and any environment limitations.

## Acceptance criteria

The task is development-complete when the third sample opens independently, all specified inputs and arithmetic outputs are visible, saved values survive reopening, edits remain isolated to that copy, focused and complete automated checks pass, and documentation/evidence are checkpointed. Owner acceptance still includes opening the sample and checking the battery worksheet interactively. No merge, release, or engineering approval is implied.
