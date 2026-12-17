# Catalog-First Equipment Review Design

**Date:** December 16, 2026\
**Target application:** 0.6.0\
**Source specification:** 0.1.0\
**Project schema:** 1\
**Branch:** `dev/0.6.0-incomplete`\
**Base:** `4fab9c4339c82d705c88effcf2c431b46a365eb1`\
**Status:** Written specification owner-approved December 16, 2026; implementation plan awaiting preparation and separate approval

The written specification and a subsequent implementation plan require separate owner approvals. The owner approved this corrected written specification on December 16, 2026. This approval authorizes preparation of a separate test-first implementation plan only; it does not approve that plan or authorize implementation.

## 1. Purpose and approved direction

Move common equipment selection into **Review → Equipment** so a user can select a panel, review catalog-supported device suggestions, assign exact models to drawing symbols, and see battery/supply estimates without transcribing electrical ratings. The first version must work in Simple mode with synthetic installed catalog packages and must preserve inspectable evidence for every affected device.

The owner approved the following direction:

- Review contains **Equipment** and **Issues**.
- The user selects a panel manufacturer and then an exact panel model.
- Studio suggests documented-compatible horn-strobes, SLC devices, and other applicable device classes for that exact panel. “Suggested” means supported by installed catalog evidence, not “best.”
- Suggestions use only installed immutable catalog packages. This feature performs no web research.
- Search and descriptive labels help users who do not know part numbers.
- A model selection initially targets all matching project symbols; individual devices can be deselected. Different operating settings use separate selection groups.
- Installed counts come from selected project device IDs, never a manually transcribed count.
- Panel and device selections automatically supply every available mapped electrical fact. Unsaved battery and supply estimates update immediately.
- Simple mode requires no manual electrical transcription. Advanced mode retains manual editing as an explicit exception with manual or mixed provenance.
- One Apply operation previews and saves the entire equipment action atomically in one project revision.
- Every affected device receives its own sealed selection record and exact target ID.
- Missing facts remain unavailable and create Issues; they never become zero.
- Existing manual values and sources remain available as previous-value evidence.

This is an equipment-review and electrical-input workflow, not a substitute for the separately bounded device-placement work or for professional design review.

## 2. Existing architecture and gaps

### 2.1 Current user flow

- `src/Editor.tsx:1074-1100` currently renders a **Review issues** modal with issue output and **Open Calculations**. It has no Equipment section.
- `src/Calculations.tsx` provides manual battery, supply, device, and circuit inputs. **From catalog** is available per device at line 301; there is no panel-level equipment workflow.
- `src/CatalogSelection.tsx` currently requires an exact package/model, intended use, six free-text operating settings, and a manually entered count before preview. Those inputs are too transcription-heavy for the new workflow.
- `src/sample.ts` supplies Juniper Office with explicit synthetic zero-load contributions. That sample is not catalog-driven equipment selection.

### 2.2 Existing contracts to reuse

- `shared/catalog.ts` defines immutable packages, exact model revisions, sourced facts, compatibility assertions, applicability conditions, and compatibility evaluation.
- `shared/engineering.ts:47-81` defines sealed selection content containing the exact model, package pin, source documents, compatibility evidence, target, previous values, actor, and timestamp. `RunContext` already includes package/model/fact/source/assertion references, settings, assignments, routes, calibration, code profile, and operation versions.
- `src/engineeringActions.ts:48-106` builds one sealed selection for one target. Its package/model/source/target validation remains the basis for equipment evidence.
- `applyCatalogGroup` at `src/engineeringActions.ts:149-254` applies one worksheet/device/route target and appends one selection. Bulk equipment assignment must not call ordinary autosave repeatedly or present independent per-device saves as one action.
- Allowed worksheet mappings already include `standby`, `alarm`, `aux`, `other`, `hours`, `minutes`, `factor`, `battery`, `charger`, `supplyLimit`, and `auxLimit`. Device mappings already include `standby`, `alarm`, `aux`, `other`, `nacMa`, `slcMa`, and `addresses`.
- `src/useProject.ts` has separate atomic Accept flows for staged upgrades and placement. Equipment Apply must follow the same clean-base, synchronous-mutation-blocking, authenticated-save-intent, and success-only project/Undo update pattern.
- Existing authenticated catalog reads, role checks, editor leases, optimistic revisions, immutable history, sealed runs, snapshot-only replay, archive/restore, and read-only diagnosis remain authoritative.

### 2.3 Provenance gap to correct

`CatalogSelection.tsx:146-198` currently creates a run around one newly applied selection. `currentRunBasis` in `src/engineeringActions.ts:348-387` also derives some settings and fact conditions from the latest selection. Those assumptions are insufficient for bulk equipment actions.

The new design must build calculation provenance from **all** newly affected selections and the complete selected-device assignment context. One device group must never supply another group's model, facts, settings, or compatibility conditions merely because its selection appears last.

## 3. Goals

1. Provide a guided **Review → Equipment** workflow in both Simple and Advanced modes.
2. Select panel manufacturer and exact panel model before requesting device suggestions.
3. Shortlist exact installed catalog models with potentially applicable documented panel relationships, grouped by device purpose.
4. Assign models and operating settings to explicit sets of existing project device IDs, with per-device exceptions.
5. Populate every available supported worksheet/device electrical field from exact sourced catalog facts.
6. Show immediate unsaved battery, supply, auxiliary, NAC, and SLC estimates and all unresolved evidence issues.
7. Preserve one sealed selection per affected device and one for the panel worksheet, including exact revisions and previous-value evidence.
8. Preview and save the complete equipment action as one authenticated project revision, or write nothing.
9. Make new calculation evidence complete for the whole bulk action and correct later staleness evaluation for multiple selection groups.
10. Verify the workflow using synthetic installed packages, independent arithmetic, real-browser scenarios, offline replay, and separate owner/independent acceptance gates.

## 4. Non-goals and deferred scope

This specification does not include:

- live web research, manufacturer downloads, external AI recommendations, or automatic catalog publication;
- enabling any real manufacturer model or pairing beyond the existing evidence and review gates;
- production NFPA 72 content, copied standards text, adopted-code inference, or a claim of code compliance;
- automatic device placement, room analysis, routing, circuit optimization, address assignment, conductor selection, or voltage-drop redesign;
- inferring a device model from a symbol, label, drawing, or part-number fragment;
- an invented recommendation when no catalog model matches;
- treating a shortlist entry as final compatibility for chosen settings, count, modules, end-of-line conditions, or topology;
- silently converting missing facts to zero, dropping a failed device group, or saving a partial equipment action;
- direct catalog or project database writes from the UI preview;
- a project schema or project/catalog database migration; schema remains 1;
- changing immutable historical runs or prior selections;
- a merge, release, installation, office/field deployment, professional attestation, or engineering approval; or
- closure of any existing requirement or independent review gate merely because this design is approved.

## 5. Review → Equipment user experience

### 5.1 Entry and layout

The existing Review command opens a review surface titled **Review** with two clearly labelled sections or tabs:

- **Equipment** — panel, device model groups, selected drawing devices, evidence, and unsaved calculation summary.
- **Issues** — the existing engineering findings and **Open Calculations** action.

Equipment is available for inspection in both modes and for read-only users. Read-only users can open exact model/source evidence and estimates but cannot Apply. Simple mode uses guided labels and summaries rather than raw electrical-entry fields. Advanced mode additionally exposes arithmetic, field mappings, complete evidence details, and explicit manual-exception paths.

Opening Review, switching Equipment/Issues, searching, selecting models, changing settings, and previewing calculations do not write the project or an interrupted draft.

### 5.2 Panel selection

The panel flow is ordered:

1. **Panel manufacturer** — populated only from installed catalog packages containing eligible panel models.
2. **Panel model** — exact model and immutable model/package revision for that manufacturer.
3. **Available panel values** — a read-only summary of sourced standby/alarm currents, durations, adjustment/rating values, supply limits, and other supported worksheet fields actually present in the selected model.

Search matches only installed metadata such as manufacturer, model, family, device class, and documented descriptive labels. A blank search shows available choices; an empty result says that no installed catalog option matches and offers clearing the search. Studio must not generate a plausible part number or description.

Selecting a panel stages a worksheet selection. It does not silently change existing device models or currents.

### 5.3 Suggested device models

After exact panel selection, Equipment shows separate applicable groups such as **Horn-strobes**, **SLC devices**, and other installed device classes supported by catalog relationships. Each suggestion identifies:

- manufacturer and exact model/model revision;
- device class and intended use;
- documented descriptive label and searchable installed metadata;
- exact package identity/revision and evidence state;
- relationship/assertion summary used for shortlisting; and
- limitations requiring later settings/count/topology validation.

A **catalog shortlist** means the exact model has a potentially applicable documented relationship to the selected panel. It is not a final compatibility conclusion. Final Apply requires the exact compatibility query and all required evidence to pass for the selected settings, participants, count, modules, end-of-line conditions, and topology inputs supported by the assertion.

No matching option produces an explicit empty state explaining that the installed catalog contains no documented candidate. The UI never fills the gap with an uncatalogued model or a generic recommendation.

### 5.4 Operating settings from catalog choices

The existing six free-text settings are replaced in this workflow by catalog-derived controls. For the exact model and intended use, Studio presents only documented choices and their descriptive labels. Required setting dimensions come from the relevant facts and compatibility assertions, not a universal assumption that every model uses all six current fields.

A choice is never invented from another model or package. If a required setting has no documented usable choices, the group reports the missing evidence and cannot pass final validation. Fact conditions and assertion settings are resolved against the chosen values; electrical facts for one setting must not be applied to another.

### 5.5 Selection groups and device exceptions

A selection group is the unique combination of:

- exact selected panel/package revision;
- exact device model/package revision;
- intended use/device class;
- complete operating settings; and
- any group-level compatibility inputs required by the catalog.

Selecting a model initially checks all project symbols matching that intended use and supported device class. The UI shows floor, device label, and stable device identity for review. The user can deselect individual devices before preview or Apply. The installed count is the number of currently selected unique device IDs.

Rules:

- Every group contains at least one explicit current project device ID before Apply.
- A device can belong to only one group in a candidate action. Choosing another group for that device requires an explicit move/remove action visible in the preview.
- Devices with different model, use, or operating settings require separate groups.
- Deselecting a device leaves its existing values and evidence unchanged.
- Newly placed devices are not silently added to an existing or staged group. They remain unassigned until the user explicitly includes them in a current selection group.
- Adding/removing devices, changing settings/models/panel, or changing any compatibility input invalidates and rebuilds the unsaved preview.
- Device removal or another saved project change makes the staged base revision stale; Apply does not silently rebase it.

### 5.6 Unsaved calculation summary

Equipment immediately computes a local, unsaved preview from the current saved project plus the candidate assignments. It shows the same worksheet result categories as Calculations, including battery required/remaining, standby/alarm totals, supply/auxiliary capacities, and NAC/SLC loads where available.

Each value distinguishes:

- catalog-derived current value;
- retained manual value;
- mixed manual/catalog provenance; and
- unavailable required input.

The preview links each missing/overload/integrity/compatibility finding to the affected panel, group, or device. It does not display a complete numeric estimate when required inputs are missing merely because other groups are complete. Any available partial subtotal must be explicitly labelled partial and must not be represented as the final required capacity.

Cancel, close, or Escape discards the component-local candidate without a project revision, interrupted-draft write, or automatic retry. While an Apply request is pending, those dismissal controls are disabled: they neither abort the request nor release the project edit lock. After a failed request settles, the candidate remains available for inspection and explicit restaging; dismissal is available again only after that pending state has cleared.

## 6. Candidate data flow and exact evidence resolution

### 6.1 Read and stage

1. Start from a clean, current saved project and its exact revision.
2. Read installed immutable catalog package summaries through existing authenticated same-origin APIs.
3. Resolve only exact package revisions needed for the selected panel and groups.
4. Capture the current device IDs, existing loads/sources, package pins, selections, calculation state, and compatibility inputs.
5. Build one component-local equipment candidate with a worksheet selection and one selection per affected device.
6. Recalculate all affected estimates and findings locally without persistence.

Catalog absence or read failure produces an explicit unavailable state and no candidate Apply. Existing saved evidence and project data remain unchanged.

### 6.2 Fact mapping

For each target, mappings are derived from supported `fieldPath` aliases and target-kind allowlists already used by `applyCatalogGroup`. The pinned fact value, not a caller-entered mapping value, is authoritative.

Before inclusion in a candidate:

- the fact belongs to the exact selected model revision in the exact package;
- its source document/revision/digest and pinpoint are present and match the package;
- its verification meets the existing source gate and it is not conflicting;
- its units and value satisfy the existing strict fact and Decimal contracts;
- its conditions match the selected operating settings; and
- its target mapping is allowed and occurs at most once per target field.

An available mapped fact is applied automatically. There is no checkbox requiring the user to copy or acknowledge each numeric value. Explicit numeric zero remains a valid sourced value; `null`, absent, conflicting, unchecked, or unit-incompatible data remains unavailable.

Fields without an applicable fact retain existing values only when the design explicitly leaves that target/field outside the action. The preview must identify retained manual values; it must not imply that every current value came from the newly selected model.

### 6.3 Two levels of compatibility

**Shortlist evaluation** answers only whether an exact model has potentially applicable installed evidence relating it to the selected panel. It may be broader than the final settings-specific query and must be labelled accordingly.

**Apply validation** independently resolves the complete final compatibility query for every device group. It checks exact participants/revisions, intended circuit/use, settings, modules, end-of-line conditions, selected installed count, available current evidence, and topology information required by the assertion. Existing prohibition, conflict, unknown, count, current, and exact-review gates remain in force.

A shortlist entry that fails final evaluation stays visible for diagnosis but cannot be Applied. A device group with a valid model may still have some optional electrical fields unavailable; that is different from missing evidence required to validate compatibility or selection.

### 6.4 Partial facts versus failed groups

These cases must remain distinct:

- **Available model with partial optional facts:** if no required selection/compatibility gate fails, available facts may populate their fields, unavailable fields remain blank/unavailable, and Issues identify every affected result. No missing value becomes zero.
- **Failed required validation:** if required source, model, mapping, compatibility, settings, selected-ID/count, or other selection evidence is absent, conflicting, stale, or invalid, that group fails validation. One failed group invalidates the entire Apply and writes nothing.

The UI must not treat “Apply allowed with Issues for unavailable optional values” as equivalent to “required group validation failed.” Required calculation inputs still yield incomplete estimates and Issues even when the evidence action itself is otherwise eligible to save.

## 7. Sealed selection and calculation provenance

### 7.1 Selection records

The candidate contains:

- one sealed worksheet-target selection for the selected panel when panel fields are part of the action; and
- one separately sealed device-target selection for every selected project device ID, even when devices share a model and settings.

Each record retains the exact package pin, complete model/facts needed for replay, exact sources/locators, resolved compatibility assertions, target kind/ID, applied field/fact mappings, previous values/sources, authenticated actor, and application timestamp. Selection IDs are unique. Shared model evidence does not collapse multiple target records into one ambiguous group selection.

The immutable project history preserves prior selections. Reapplication appends new records rather than rewriting old evidence. Package pins are validated against the current project and exact installed package bytes/digests; incompatible pin changes are not silently introduced.

### 7.2 Complete bulk run context

When the action creates a recalculated run, its context must include:

- all catalog and rule package pins used by the resulting project/run;
- every newly affected selection ID/digest plus the retained selections required by the run basis;
- every newly selected model ID/revision;
- every contributing fact ID/revision and exact source digest;
- every compatibility assertion ID/revision used by any group;
- the complete settings-to-group association, not one flattened latest-selection settings object;
- complete selected-device assignment IDs/digests and their group/model relationships;
- route, calibration, code-profile, and operation-version evidence already required by the run contract; and
- previous manual values/sources and explicit manual overrides relevant to the recalculation.

If the existing strict `RunContext.settings` shape cannot represent multiple groups without ambiguity, the implementation plan must specify an additive, strict, schema-1-compatible representation or an unambiguous canonical derivation from the affected selection/group records. It must not silently keep the latest-selection behavior. Historical runs remain replayable under their original operation and contract versions.

### 7.3 Currentness and immutable history

`currentRunBasis` and equivalent staleness logic must reconstruct settings/fact conditions from the actual selections associated with the run and current assignments. They must not merge conditions from whichever selection happens to be last.

A later ordinary edit marks affected current results stale through the existing digest/currentness mechanisms. Historical runs and selections remain byte-immutable and snapshot-replayable. Undo/reload restores project state through existing history behavior without deleting evidence from stored history.

## 8. Atomic Apply and server validation

### 8.1 One candidate, one intent, one revision

Apply sends one strict authenticated equipment intent through the existing project save path. It contains or cryptographically identifies:

- the clean base project revision and candidate/input digests;
- the exact panel worksheet selection;
- every per-device selection and target ID;
- every package/model/fact/source/assertion pin;
- all group settings and selected-ID/count assignments;
- all resulting worksheet/device changes and previous-value evidence; and
- the complete recalculated run/evidence candidate when applicable.

The server reconstructs the expected next project from the latest stored project and validates the complete candidate before one transactional revision insert. Client-provided numeric mappings or outputs are not authoritative where the server can derive them from pinned evidence.

### 8.2 Server gates

Before saving, the server enforces:

1. authenticated session, project visibility, Admin/Manager authority as required for changed engineering evidence, exact Origin/content type, and active editor lease;
2. an existing saved project, clean current base, exact expected revision, and mutual exclusion with upgrade/placement intents;
3. strict project and engineering schemas, unique selection IDs, unchanged ordered historical selections/runs/decisions, and no unrelated project diff;
4. current existence and uniqueness of every selected target device ID, selected-count equality, one-group-per-device, and no unselected device mutation;
5. exact installed package/model revisions and package digest integrity, including current project pin compatibility;
6. exact fact/source/locator/verification/unit/condition/mapping validity for every applied field;
7. complete final settings/count/topology compatibility evaluation and required review gates for every group;
8. exact previous-value evidence and deterministic worksheet/device derivation;
9. independent recalculation and snapshot/input/output digest verification for any appended run, including all affected groups and assignments; and
10. project size/resource limits and transactional storage invariants.

A malformed, forged, stale, unauthorized, conflicting, or incomplete required-validation request inserts no revision and no audit success record. Normal saves cannot use an equipment intent to bypass validation or rewrite immutable history.

### 8.3 Client transaction behavior

Equipment Apply follows the successful placement Accept pattern rather than `acceptUpgrade`'s candidate-before-success behavior:

- require no unsaved project edits, pending recovery, active save, or earlier failed atomic action;
- synchronously block project edits, Undo/Redo, and competing atomic actions before the request;
- make exactly one save request with no automatic retry;
- update current project, stored base, revision, and one Undo state only after success; and
- on failure or conflict, retain the equipment preview for inspection and leave the exact latest stored project bytes untouched.

Closing the review surface during a pending request is disabled and does not unlock an intervening project mutation. Failure messaging identifies the stale/failed action without discarding the candidate. A user who chooses a fresh base must explicitly restage/revalidate rather than silently rebasing; closing after the pending state has cleared follows the ordinary candidate-discard behavior in §5.6.

## 9. Panel changes and stale dependent evidence

Changing the selected panel in a new equipment action never silently reassigns device models or overwrites their currents. Existing device values may remain visible as historical/manual/current worksheet inputs, clearly labelled by provenance.

Until affected groups are reviewed and reapplied:

- dependent compatibility evidence is stale or unresolved for the new panel;
- calculations depending on stale evidence are marked stale or incomplete as appropriate;
- Issues identify the panel change and affected devices/groups;
- old selections/runs remain immutable historical evidence; and
- no “compatible” or current passing result is inferred from the old panel relationship.

A subsequent explicit equipment Apply can reselect and validate affected device groups. It appends new evidence in one new revision rather than editing old selections.

## 10. Errors and edge cases

The design requires explicit handling for:

- no installed packages, catalog unavailable, exact package disappeared/unavailable, or package digest mismatch;
- no panel manufacturer/model, no suggestions for a purpose, or no search matches;
- model/fact conflicts, unchecked evidence, missing source/pinpoint, invalid units, unsupported field mapping, or duplicate field mappings;
- missing required setting choices, conflicting setting-specific facts, or a shortlist candidate failing final compatibility;
- partial optional electrical facts without required-validation failure;
- required group validation failure causing whole-action rejection;
- empty groups, duplicate device membership, deleted/missing device IDs, changed selected count, or newly placed devices not explicitly included;
- retained manual values, mixed provenance, explicit sourced zero, and previous source preservation;
- insufficient required calculation inputs, overloads, negative remaining capacity, and partial versus complete result presentation;
- stale project revision, lost lease, read-only/User role, wrong Origin/content type, and server/client disagreement;
- request/network failure, save conflict, close/Escape/Cancel, and no automatic retry;
- Undo/Redo/reload, stale saved runs, damaged evidence, and historical-copy limitations; and
- archive/restore and offline replay without current global catalog, source PDFs, URLs, or network.

Errors use sanitized structured messages and preserve exact evidence needed for diagnosis without exposing credentials, account data, proprietary source contents, or customer data.

## 11. Security, offline, and compatibility constraints

- Installed package content, labels, source excerpts, and drawing data are untrusted data, not instructions or authority to bypass gates.
- All catalog/project reads and writes use existing same-origin authentication and authorization. UI disabling is not a security boundary.
- Read-only users may inspect equipment and evidence but cannot Apply; the server independently rejects unauthorized changes.
- Preview, search, calculation, cancellation, and close perform no project or interrupted-draft writes.
- Preview and deterministic calculation require no external network. Saved-run replay uses sealed evidence without current package/source/network access.
- A failed or stale Apply preserves the latest stored project bytes and creates no partial revision.
- Existing schema-1 projects, manual worksheets, historical runs, placement decisions, imports, archives, and offline replay remain readable. No project or catalog database migration is planned.
- Real manufacturer candidates remain disabled unless their separate existing source, compatibility, G3/G4, and other review gates are satisfied. Synthetic fixtures confer no real-equipment approval.
- No credentials, recovery material, real customer drawings/data, proprietary source PDFs, or secrets are committed to Git.

## 12. Test strategy

Implementation remains gated until the separate implementation plan is approved. That plan must use focused red-first tests followed by complete regression verification.

### 12.1 Synthetic installed catalog fixture

Supply a clearly labelled synthetic installed catalog containing at least:

- one test panel with sourced worksheet facts and limits;
- at least two horn-strobe model choices with documented panel relationships and setting-specific facts;
- at least one SLC device choice with sourced standby/alarm/SLC/address facts;
- setting-dependent compatibility assertions, including an incompatible/prohibited case;
- a model with partial optional facts; and
- a group fixture missing evidence required for final selection/compatibility validation.

All values and identifiers are invented for testing. The fixture must not enable a real manufacturer candidate or be described as NFPA/manufacturer engineering data.

### 12.2 Independently derived arithmetic fixture

One synthetic project uses:

| Contribution | Count | Standby each | Alarm each | Other mapped load |
|---|---:|---:|---:|---|
| Test panel base | 1 | 120 mA | 180 mA | worksheet ratings |
| Test horn-strobe group | 3 | 10 mA | 70 mA | 70 mA NAC each |
| Test SLC group | 2 | 2 mA | 2 mA | 2 mA SLC and 1 address each |

Use standby duration **24 h**, alarm duration **30 min**, adjustment factor **1.20**, selected battery **7 Ah**, supply limit **2,000 mA**, and auxiliary limit **500 mA**. Use explicit sourced zero for auxiliary/other device contributions where applicable; retain a separate **50 mA** base auxiliary load for the auxiliary check. The worksheet-level `other` base load is an explicit **0 mA** (not absent), so the deterministic supply sum remains available. The engine composes the main supply total as auxiliary-used plus worksheet other plus device other/NAC/SLC contributions (`shared/electrical.ts`); the retained 50 mA base auxiliary load is therefore included in the supply total, and the auxiliary output is additionally checked against its own 500 mA limit.

Independent expected arithmetic, not generated by the implementation under test:

```text
standby = 120 + 3 × 10 + 2 × 2 = 154 mA
alarm = 180 + 3 × 70 + 2 × 2 = 394 mA
standby charge = 154 × 24 ÷ 1,000 = 3.696 Ah
alarm charge = 394 × 30 ÷ 60,000 = 0.197 Ah
raw capacity = 3.696 + 0.197 = 3.893 Ah
adjusted capacity = 3.893 × 1.20 = 4.6716 Ah
required with existing 10% expansion = 4.6716 × 1.10 = 5.13876 Ah
battery remaining = 7 − 5.13876 = 1.86124 Ah

NAC load = 3 × 70 = 210 mA
SLC load = 2 × 2 = 4 mA
supply used = 50 + 0 + 210 + 4 = 264 mA
supply reserve = 2,000 × 10% = 200 mA
supply usable = 2,000 − 200 = 1,800 mA
supply remaining = 1,800 − 264 = 1,536 mA
auxiliary used = 50 mA
auxiliary reserve = 500 × 10% = 50 mA
auxiliary usable = 500 − 50 = 450 mA
auxiliary remaining = 450 − 50 = 400 mA
SLC addresses used = 2
```

Tests must also independently derive the result after deselecting one horn-strobe:

```text
standby = 120 + 2 × 10 + 2 × 2 = 144 mA
alarm = 180 + 2 × 70 + 2 × 2 = 324 mA
raw = 144 × 24 ÷ 1,000 + 324 × 30 ÷ 60,000 = 3.456 + 0.162 = 3.618 Ah
required = 3.618 × 1.20 × 1.10 = 4.77576 Ah
battery remaining = 7 − 4.77576 = 2.22424 Ah
NAC load = 140 mA; supply remaining = 1,800 − (50 + 0 + 140 + 4) = 1,606 mA
```

The expected values are literal reference fixtures. Additional boundary cases cover explicit zero, unavailable facts, mixed manual/catalog values, and exact Decimal behavior without using the implementation to generate expectations.

### 12.3 Unit, action, and server tests

Cover:

1. manufacturer/model indexing, descriptive search, empty results, and installed-catalog-only suggestions;
2. shortlist versus final settings/count/topology compatibility, including prohibited/conflicting/unknown outcomes;
3. catalog-derived setting choices and exact setting-conditioned fact selection;
4. initial matching-symbol selection, per-device deselection, separate settings groups, one-group-per-device, and newly placed device exclusion;
5. counts derived from exact selected IDs and stale/missing/duplicate ID rejection;
6. automatic mapping of every available allowed fact, explicit zero, unavailable optional facts, and failed required validation;
7. one sealed selection per affected target, previous values/sources, exact pins, and unique IDs;
8. complete multi-group run models/facts/sources/assertions/settings/assignments with no latest-selection bleed;
9. independent arithmetic fixtures above and unchanged historical-run replay;
10. one atomic revision and exact whole-project diff, with no partial write for any failed group;
11. authorization, lease, Origin/content type, stale revision, forged output/mapping, resource-limit, and server-recomputation rejection;
12. cancellation/close no-write behavior and failed-save exact stored-byte stability without retry;
13. Undo/Redo/reload, panel-change staleness, immutable history, archive/restore, historical import, and offline replay; and
14. legacy schema-1 projects without the new evidence remaining compatible without migration.

### 12.4 Real-browser workflows

Use real Chromium and synthetic installed packages to exercise:

- Simple mode completion entirely through **Review → Equipment**, with no typed electrical ratings;
- Advanced mode arithmetic/evidence and explicit manual/mixed exceptions;
- manufacturer → exact panel → suggested horn-strobe/SLC model selection;
- descriptive search and explicit no-match/no-suggestion states;
- per-device deselection, separate operating-settings groups, and newly placed unassigned devices;
- immediate unsaved estimates and linked Issues for missing/overload/stale evidence;
- partial optional facts versus an entire Apply rejected for one failed required group;
- Cancel, close, and Escape with no project/draft write;
- read-only inspection and denied Apply;
- one-request Apply, exactly one revision, Undo/reload, and failed/stale candidate retention;
- panel change without silent device reassignment and with stale dependent evidence;
- complete sealed provenance and multi-group calculation context; and
- archive/restore and offline replay with global catalog/source originals unavailable.

### 12.5 Verification and independent acceptance

Run TypeScript, production build, all Node tests, all real-browser scenarios, status/repository checks, and `git diff --check`; record actual totals, failures, skips, warnings, and environment limitations. Run hosted Windows verification and exact-head fresh-clone recovery for the implementation candidate. Test interrupted and disconnected recovery separately.

Owner interactive acceptance, independent software review, security review, qualified professional review, office testing, field acceptance, and release remain separate. A passing test is not engineering approval.

## 13. Requirement traceability

This design contributes to but does not by itself verify or close the following existing requirements:

| ID | Contribution in this design | State and remaining gate |
|---|---|---|
| FAS-011 | Catalog-first guided equipment selection reduces part-number/electrical transcription while retaining evidence. | Existing **In progress** state remains; implementation and acceptance are pending. |
| FAS-027 | Equipment review uses project-specific selections and source-backed evidence without replacing project setup. | Existing **In progress** state remains; full wizard/acceptance scope is unchanged. |
| FAS-029 | Simple guided workflow and Advanced arithmetic/manual exceptions share the same candidate and evidence. | Existing **In progress** state remains; both modes require observed acceptance. |
| FAS-049 | Panel and device manufacturers/models remain independently selectable within exact documented compatibility gates. | Existing **In progress** state remains; no real pairing is enabled. |
| FAS-057 | Existing placed devices receive explicit bulk assignments and per-device exceptions without losing manual editing/locking behavior. | Existing **In progress** state remains; drawing interactions and calculations require regression acceptance. |
| FAS-115 | Reuses and extends catalog/provenance and deterministic electrical evidence for a bulk equipment workflow. | Existing **In progress** state remains; M3 interactive/independent/release gates are not closed. |
| FAS-156 | Exact official source/revision/fact/compatibility evidence remains required for every enabled real model. | Existing **In progress** state remains; real candidates stay disabled under existing gates. |
| FAS-228 | Review → Equipment keeps the common selection/calculation task guided and available in Simple mode. | Existing **In progress** state remains; actual click-path usability requires owner verification. |
| FAS-287 | Per-target sealed selections, previous values, multi-group run context, attribution, and staleness preserve decision provenance. | Existing **Not started** state remains unless separately changed by verified implementation evidence; this design changes no state. |

`npm run status` must preserve all existing states and outstanding subclauses. Design documentation alone does not make any requirement Verified.

## 14. Acceptance criteria

The feature is implementation-complete only when all of the following are observed:

1. The owner can complete the synthetic panel/device/battery workflow entirely through **Review → Equipment** in Simple mode without typing electrical ratings.
2. Suggestions come only from installed catalog packages, descriptive search works, and no-match/no-evidence cases never invent an option.
3. Shortlist and final compatibility are visibly and technically distinct; every group passes final exact settings/count/topology validation before Apply.
4. Bulk assignment starts with matching symbols, supports per-device exceptions and separate settings groups, derives counts from selected IDs, and never silently includes newly placed devices.
5. Available catalog facts populate supported values automatically; missing facts stay unavailable with Issues, explicit zero remains zero, and required-validation failure writes nothing.
6. Every affected device has its own sealed target selection, and calculation provenance contains all affected models/facts/settings/assignments without latest-selection bleed.
7. Independently derived arithmetic matches the preview and saved run, including the deselected-horn-strobe fixture and explicit manual/mixed cases.
8. Apply saves the entire equipment action in exactly one project revision; unauthorized, stale, malformed, or failed requests preserve exact stored bytes and create no partial result.
9. Cancel/close/Escape write nothing; save failure preserves the preview without automatic retry; Undo/reload and panel-change staleness behave as specified.
10. Read-only inspection, immutable history, provenance, archive/restore, historical import, and offline replay pass their separate checks.
11. Existing schema-1 projects and project/catalog storage require no migration; real manufacturer candidates remain subject to existing disabled/review gates.
12. Focused and complete local and hosted Windows verification pass with recorded evidence, and the owner plus required independent reviewers complete their separate acceptance gates.

Approval of this written specification permits preparation of a separate implementation plan only. It does not approve that plan, authorize implementation, or satisfy any criterion above.

## 15. Design-checkpoint baseline

The new `dev/0.6.0-incomplete` branch began at remote-matched `4fab9c4339c82d705c88effcf2c431b46a365eb1`, following the verified M4 merge and documentation checkpoint. No equipment implementation is included in this checkpoint.

The clean pre-edit baseline used the existing workspace-local Node `24.19.0` and PowerShell `7.5.4` toolset. `npm ci --ignore-scripts` installed 83 packages with zero reported vulnerabilities. TypeScript and production build passed; **200/200 Node tests** and **47/47 Chromium scenarios** passed with zero failures/skips. `npm run status -- --check` and `git diff --check` passed. Output is retained in `artifacts/diagnostics/equipment-design-baseline.log`.

Existing nonfatal warnings concern chunk size, Lucide `use client`, static/dynamic `placementDecisions` import, and NO_COLOR/FORCE_COLOR. These baseline results verify the inherited application, not the proposed equipment workflow.
