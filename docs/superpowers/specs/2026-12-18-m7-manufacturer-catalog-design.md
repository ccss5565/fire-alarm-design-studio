# M7 manufacturer catalog and guided equipment placement — design specification

- **Date:** December 18, 2026
- **Target application:** `0.10.0`
- **Source specification:** `0.1.0`
- **Project schema:** `1` (additive optional evidence; no migration)
- **Branch:** `dev/0.10.0-incomplete`
- **Base:** `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0`
- **Draft PR:** `#14`
- **Status:** Owner-approved design direction; written specification awaiting explicit owner approval

The owner approved the design direction, including the placement-led combined wizard, and explicitly authorized parallel specification reviews. Approval of this written specification, when separately given, authorizes preparation of a separate test-first implementation plan only. It does not approve that plan or authorize production or test implementation.

## 1. Purpose and milestone position

M7 delivers a testable, source-backed manufacturer-equipment workflow for a sample new-construction drawing. It combines the existing **Place devices** and **Review → Equipment** tasks into one guided wizard and adds exact installed catalog content for:

- Potter **IPA-4000** panel;
- Potter **HS-24WR** wall horn/strobe; and
- System Sensor L-Series LED **P2RLED** red indoor two-wire wall horn/strobe.

For each appliance, the user can inspect and switch between documented **15 cd** and **30 cd** configurations, see the exact source manual revision and page for each rating, and compare current, circuit load and voltage drop with independent arithmetic. A successful synthetic workflow saves, reopens and reproduces the selected settings and results.

The official evidence currently available does **not** prove either exact appliance pairing with the IPA-4000. Those real pairings remain inspectable but blocked. A separate, conspicuously synthetic installed catalog proves the successful end-to-end workflow without conferring compatibility, production enablement or engineering approval on real equipment.

M6 is complete and is not reopened. Server/API roadmap work follows M7. Automatic room detection, evidence-assisted room-type inference and code-cited room requirements remain separate future milestones with their own approval cycles.

## 2. Approved direction

1. **One placement-led wizard.** Both **Place devices** and **Equipment** open the same guided surface. The owner selected this combined approach over separate Equipment-first and placement-only flows.
2. **Existing or generated devices.** The wizard can assign equipment to existing selected drawing appliances, or generate appliances in a confirmed Room and assign their equipment before one final Accept.
3. **Complete configurations, not setting cross-products.** The 15 cd and 30 cd choices identify complete documented operating configurations. Studio does not combine independently unioned dropdown values into unsupported combinations.
4. **Evidence before acceptance.** Exact package/model revisions, settings, facts, compatibility, sources and required review gates resolve through one shared resolver. Missing, duplicate, conflicting or unchecked applicable evidence blocks the affected calculation, placement or Accept with an actionable explanation.
5. **One atomic result.** Generated placement and equipment save together in one project revision or not at all. Existing-device equipment assignment preserves device IDs and coordinates and saves without a fabricated placement decision.
6. **Manufacturer facts and Studio allowances remain separate.** Owner/Studio allowances never become manufacturer ratings, compatibility evidence or `run.sourceFacts`.
7. **Independent arithmetic.** Expected values are hand-derived fixtures, not outputs copied from the implementation. Missing inputs remain unavailable, never zero or Pass.
8. **Schema-1 continuity.** New records are additive and optional. Historical projects, runs and M6 placement decisions remain readable and replayable under their original contracts.

## 3. Goals and non-goals

### 3.1 Goals

- Install inspectable, immutable, source-backed real catalog packages for the three named models.
- Select existing drawing appliances or generate new appliances without tracing new workflow state into the project before Accept.
- Select exact panel and appliance model revisions and complete 15 cd or 30 cd operating configurations.
- Display each contributing rating with document number, revision/date, exact page/table/position and source identity.
- Resolve and explain exact cross-brand compatibility for the selected configuration, count, modules, end-of-line conditions and circuit context.
- Calculate appliance current, separately labelled selected-device contribution, full-route load and radial voltage drop using the existing deterministic engineering engine.
- Preserve exact configurations and evidence in sealed selections, placement decisions and calculation-run context.
- Demonstrate independent arithmetic, save/reopen reproduction, archive/restore and offline sealed-evidence replay.
- Block unsupported real pairings and incomplete real placement evidence without hiding the underlying model or ratings.

### 3.2 Non-goals

This milestone does not include:

- live web research during ordinary application use, manufacturer downloads by the wizard, external AI recommendations or automatic catalog publication;
- a claim that IPA-4000 + HS-24WR or IPA-4000 + P2RLED is compatible, prohibited, listed for the project or approved for installation;
- transferring compatibility for HS-24W, HS-24, P2RL or P2WL to HS-24WR or P2RLED;
- production NFPA content, adopted-code inference, audible-coverage claims, professional design approval or field acceptance;
- AI routing, automatic circuit optimization, conductor selection, automatic room detection or room-requirements generation;
- replacing the standalone Equipment or placement intent types; their UI entries route through the wizard, while the shared exact-configuration and currentness safeguards still apply;
- a project/catalog database migration, installation, merge, release, real-equipment enablement or professional attestation; or
- closure of any requirement or release gate merely because this specification is approved.

## 4. Source and package production

### 4.1 Source production rules

Real catalog content is assembled during development from retrieved official manufacturer documents and entered through the existing authenticated draft, comparison, immutable publication and review workflows. The running wizard reads only installed immutable packages; it performs no web requests.

Every real fact must identify:

- exact source document number/title, revision or issue date and original-byte SHA-256;
- exact model and model revision to which it applies;
- page and the narrowest available table, row, column, selector position or section locator;
- value, unit and complete applicable conditions;
- verification state and source comparison; and
- any limitation, conflict, missing companion evidence or unresolved identity link.

Retrieved manufacturer originals and extracted research text remain under ignored `artifacts/source-research/m7/`. Originals, proprietary source contents, credentials and customer data are not committed to Git. Published packages carry the required source metadata and evidence references under existing catalog rules; no source URL is treated as a substitute for checked content.

The following original-byte identities were observed during M7 research:

| Document | Exact observed identity | SHA-256 |
|---|---|---|
| Potter HS-24 series datasheet | `8830054 Rev D`, `5/24` | `50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7` |
| Potter EH/HS/S/CHS/CS installation manual | `550-0593`, issue `02/01/13` | `50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357` |
| Potter notification compatibility | `5403592 Rev Q`, `4/26` | `5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae` |
| Potter IPA-4000 datasheet | `8830102-K`, `08/26` | `d4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2` |
| System Sensor P2RLED installation instructions | `I56-0022-000`, `8/25/2023` | `d6869b5a559e403e7c852853a7d68f817581dc7d9a328e5ec413f0580d3b7590` |

These hashes identify retrieved bytes, not currentness, applicability, independent source approval or a compatibility conclusion.

The public `5403641_ipa-4000.pdf` request returned HTTP 401 during M7 research. `evidence/m3-source-validation.md` contains owner-supplied Rev T metadata, but the original was not reinspected for this milestone. The specification does not treat that metadata as a fresh M7 inspection or use it to close an exact-evidence gap.

### 4.2 Real electrical and placement facts

The initial real package content is bounded to the following transcribed observations and their exact conditions. “Transcribed” does not mean source-checked or engineering-reviewed. A fact becomes checked only after its applicable independent source-comparison and publication gates. An enabled real selection additionally requires the applicable G3 compatibility and G4 engineering/review gates; those later gates are not prerequisites for calling a source fact checked.

| Model / configuration | Published evidence | Use in Studio |
|---|---|---|
| HS-24WR, 15 cd, 2400 Hz Temporal 3, high volume, regulated 24 VDC | Datasheet `8830054 Rev D`, `5/24`, page 3: UL maximum strobe current **42 mA** in the 24 VDC (16–33 V) table; high 2400 Hz Temporal 3 horn maximum **28 mA**. Page 2 identifies switches **3 ON, 4 OFF, 5 ON** for 2400 Hz Temporal 3 and **6 ON** for high. | Two separate sourced component facts with their table/row/column and selector conditions. Their arithmetic sum, **70 mA**, is explicitly a **derived comparison**, not a published combined rating. |
| HS-24WR, 30 cd, same horn configuration | Same document and conditions, page 3: UL maximum strobe current **58 mA**; high 2400 Hz Temporal 3 horn maximum **28 mA**. | Separate sourced component facts; derived comparison **86 mA**, not a published combined rating. |
| P2RLED, 15 cd, Temporal 3 High, selector position 1 | `I56-0022-000`, `8/25/2023`, page 1 identifies P2RLED; page 4 position 1 and page 6 Table 3 give published combined horn/strobe UL/ULC maximum **35 mA RMS**, over **16–33 V DC**. | One configuration-specific combined appliance fact with exact model-identity, selector, unit and voltage-range evidence. |
| P2RLED, 30 cd, Temporal 3 High, selector position 1 | Same document, page 1 model identity, page 4 position 1 and page 6 Table 3: published combined horn/strobe maximum **38 mA RMS**, over **16–33 V DC**. | One configuration-specific combined appliance fact. |
| IPA-4000 | Datasheet `8830102-K`, `08/26`, page 1: six NACs, **3 A each**; a **10 A supply shared by NACs, I/O and P-Link**; and System Sensor **strobe** synchronization. | Panel/circuit capacity and strobe-only synchronization evidence. It does not prove horn synchronization, either exact appliance pairing, the selected protocol or a per-appliance limit. |

Mechanical Temporal 3 remains a separate HS configuration and is not silently substituted for the explicitly selected 2400 Hz Temporal 3 configuration. No rating from one candela, waveform, voltage, tone, volume or selector condition may populate another.

The IPA per-NAC and shared-supply checks are separate. Six 3 A NAC ratings do not imply 18 A of simultaneously available panel output. Aggregate supply evaluation must include every applicable NAC, I/O and P-Link load; if those inputs are unavailable, the aggregate supply result is unavailable rather than Pass.

For HS-24WR placement, installation manual `550-0593`, issue `02/01/13`, page 1 Table A documents one-light square-room maxima of **20 × 20 ft at 15 cd** and **28 × 28 ft at 30 cd**, with wall lens mounting **80–96 in**. M7 limits use of these particular values to a **one-light square Room** wholly within the corresponding documented dimension. A non-square Room must be covered by a permitted encompassing square or explicitly subdivided under documented rules; M7 does not automate that subdivision and blocks when the one-light precondition is not met. The four-light entries at 15 cd and 30 cd are **NA**, so Studio must not invent a four-light proposal from the one-light values.

The same manual page identifies Table A as NFPA 72, 2013 Edition guidance subject to AHJ provisions; this is source context, not adoption of that edition for a project or a code-compliance conclusion. Sleeping-area visible appliances have separate requirements: **110 cd** where ceiling-to-top-of-lens distance is at least 24 in, **177 cd** where it is less than 24 in, and location within **16 ft of the pillow**. Because the approved M7 choices are only 15/30 cd and pillow/ceiling-lens geometry is not captured, HS sleeping-area placement with these configurations blocks rather than applying the ordinary-room Table A values.

These facts do not establish panel compatibility or general room coverage beyond their stated evidence. Model-specific P2RLED 15/30 cd room-size coverage evidence is unresolved. Consequently, generated P2RLED placement has an additional blocking finding even if its electrical facts resolve. The UI must not reuse HS coverage, derive a square dimension from an unrelated model or shade unknown coverage as verified.

### 4.3 Exact compatibility findings

Potter `5403592 Rev Q`, `4/26` provides the following evidence, not final pair approval:

- page 3 places IPA panels in column D;
- page 5 lists **HS-24W**, not exact **HS-24WR**; and
- page 8 lists **P2RL/P2WL**, not **P2RLED**.

Neither IPA-4000 + HS-24WR nor IPA-4000 + P2RLED currently has proven exact-model compatibility. Both return **Unknown — exact model evidence missing**. This is not a documented prohibition. Counts **27** and **68** from rows for other model identities are not transferred to the requested pairings.

The wizard keeps these real models visible so the user can inspect exact ratings and the evidence gap. It must not hide them merely because no same-package assertion exists. Final compatibility, generated placement, design-calculation Pass and Accept remain blocked until applicable exact evidence and existing review gates are satisfied.

### 4.4 Studio allowances

The owner’s existing **70 mA per HS-24WR** Studio allowance remains a separate policy/comparison record. Its scope is only regulated 24 VDC, high-volume Temporal 3 at **15 cd**, for the documented mechanical or 2400 Hz cases in `evidence/m3-source-validation.md`. It does not extend to 30 cd, FWR, other models or other configurations.

Studio must display manufacturer facts, derived comparisons and Studio allowances under distinct labels. An allowance:

- is not a manufacturer maximum or a compatibility assertion;
- does not replace a missing required manufacturer fact;
- cannot make a blocked pairing compatible or a failed circuit Pass;
- cannot be added to `run.sourceFacts`; and
- must retain its own scope, reason and provenance wherever used.

At HS 15 cd / 2400 Hz, the allowance and derived comparison both happen to equal 70 mA, but their identities and provenance remain different. At HS 30 cd no owner allowance is inferred.

## 5. Shared exact-configuration resolver

### 5.1 One resolver for every consumer

A shared resolver is the single source of truth for the wizard, standalone Equipment behavior, placement generation, calculations, persistence validation and server reconstruction. Client previews are advisory; the server independently reruns resolution against installed evidence.

Its input includes:

- exact panel and appliance package pins, model IDs and model revisions;
- intended use/circuit type;
- exact selected configuration record, complete six-key compatibility settings and supplemental documented conditions;
- selected device IDs and derived count;
- one exact existing NAC route ID, its floor/kind and current route-membership digest;
- modules and end-of-line conditions;
- other circuit/topology information required by applicable assertions; and
- placement operation, Room/scale evidence and mounting context when placement is requested.

Its result distinguishes:

1. the exact resolved models and package digests;
2. the complete selected configuration and configuration identity;
3. applicable checked facts and exact source locators;
4. compatibility state and assertion identities;
5. mapped device/worksheet/route values;
6. coverage, mounting and tone evidence when applicable;
7. blocking findings versus optional unavailable values; and
8. a canonical digest suitable for candidate, intent, selection and placement binding.

No consumer may substitute a first/last matching fact, merge conditions from unrelated facts or infer a missing value.

### 5.2 Versioned catalog configuration records

The catalog model gains an additive optional `configurations` collection. Each immutable, versioned configuration record contains:

- a model-scoped configuration ID and positive configuration revision;
- a descriptive installed-metadata label;
- exactly six canonical compatibility settings: `waveform`, `candela`, `tone`, `mode`, `sync` and `voltage`;
- a strict supplemental-conditions record for documented dimensions outside the six-key compatibility schema, including `volume`, `selectorPosition`, `mounting` and physical switch positions where applicable;
- the exact fact IDs/revisions that establish the configuration and its ratings;
- source/revision/locator and verification references derived from those facts; and
- a canonical configuration digest over the record content, excluding only the digest field itself under the existing canonical contract.

The model/package revision pins the configuration collection; a configuration ID/revision and digest identify the exact record within it. Configuration records exist independently of compatibility assertions, so a real model with an Unknown panel pairing can still expose sourced configurations for inspection. A record is publishable as a **complete selectable configuration** only when all six settings and every required supplemental condition have exact documented values and all required facts meet the applicable source gate. Missing synchronization or another required dimension produces an explicitly incomplete evidence preview, not an invented token, default or acceptable configuration.

For matching facts, the resolver uses the combined context of the six settings plus the supplemental conditions. It never encodes volume or selector position ambiguously inside `tone` or `mode`. For compatibility evaluation, only the strict six-key settings object is passed to the existing assertion contract; applicable assertion conditions and the remaining configuration evidence are still validated rather than discarded.

Human labels can say “15 cd — Temporal 3, high volume,” but the stored value is the complete configuration record, not the label. The existing `settingChoices()` independently unions values from assertion settings and every model fact. That can create unsupported cross-products. The wizard replaces that behavior with complete documented configuration records. It never offers 15 cd horn facts combined with 30 cd strobe facts, 2400 Hz combined with mechanical Temporal 3, high volume combined with another volume, or P2RLED position 1 combined with another selector position.

### 5.3 Fact resolution and current semantics

Only facts whose complete conditions match the selected tuple are eligible. For every required fact/field, the resolver enforces exact package/model/revision, source/digest/locator, verification, units and mapping allowlists. Missing, duplicate, conflicting or unchecked applicable evidence returns an explicit finding. Explicit sourced zero remains valid; null or absent does not become zero.

For HS-24WR, the derived appliance comparison is exactly the Decimal sum of the resolved strobe and horn component maxima. Both component facts and the derivation are shown. For P2RLED, the published combined maximum is used directly and is not reconstructed from unrelated component rows. In M7, derived comparisons and Studio allowances are display/arithmetic evidence only: they are never written to `device.load` or `appliedFields`, and no component `factId` is misrepresented as a combined-fact ID. Successful persistence in the synthetic workflow uses a sourced synthetic combined appliance-current fact.

Per-appliance current, selected-device contribution and full-route load are three different values:

- **Per-appliance current** is the resolved rating for one exact configuration.
- **Selected-device contribution** is the sum over only the wizard’s selected IDs and is always labelled as a partial subtotal.
- **Full-route load** is the existing engine’s sum over **every** resolved device assigned to the route, selected or not. It is the only basis for route capacity and voltage-drop results.

If any route member lacks required current evidence, the full-route result is unresolved and the wizard Accept is blocked; Studio never omits that member to obtain a Pass. The IPA-4000 **3 A NAC** value is a circuit rating, not a per-appliance allowance or a substitute for full-route or voltage-drop evidence. The separate 10 A shared-supply evaluation follows §4.2 and cannot be replaced by summing per-NAC ratings.

Changing 15 cd to 30 cd creates a new resolved configuration and rebuilds all dependent facts, loads, compatibility, placement evidence and arithmetic. Values and Pass results from the previous configuration must not survive unless independently valid for and explicitly associated with the new tuple. Stale values are cleared or marked stale, never silently retained.

### 5.4 Model browsing versus final compatibility

The existing `shortlistModels()` only returns models with a same-package compatibility assertion. The wizard decouples model browsing from final compatibility:

- exact installed models can be searched and inspected with their evidence state;
- a visible model is not labelled “compatible” merely because it is selectable for inspection;
- missing exact assertions produce Unknown with an actionable explanation; and
- final Accept still requires complete compatible evidence and all existing gates.

Search and descriptions use installed metadata only. Studio never generates a plausible model, rating or pairing to fill an empty result.

## 6. Guided wizard user experience

### 6.1 Entry and shared state

**Place devices** and **Equipment** launch the same wizard. It is available in Simple and Advanced modes. Read-only users can inspect models, settings, evidence and findings but cannot Accept; the server independently denies writes.

Opening the wizard, searching, selecting models/configurations, previewing calculations or moving ghosts performs no project or interrupted-draft write. Candidate state remains local until the one final Accept.

Simple mode presents guided choices, a drawing preview and plain-language findings. It still shows every rating’s document/revision/page, published-versus-derived-versus-allowance labels, final arithmetic values and conspicuous synthetic status; none of those acceptance essentials is Advanced-only. Advanced mode additionally exposes complete configuration records, raw mappings, assertions, source digests and detailed derivation internals. Both modes use the same resolver and acceptance contract.

### 6.2 Step 1 — choose drawing scope and NAC route

The user chooses one of:

- **Selected appliances:** use explicitly selected existing drawing device IDs of an eligible symbol family; or
- **Generate in a Room:** use a confirmed Room, confirmed applicable scale, reviewed placement package and the existing family-specific placement prerequisites.

Both paths require one explicit existing NAC route on the same floor as the affected appliances. For existing appliances, every selected device must already be assigned to that same route in M7; missing, mixed, wrong-kind, cross-floor or stale route assignments block with an actionable explanation rather than being silently corrected. For generated appliances, the user selects the intended existing NAC route before preview. The candidate seals the route ID, floor, current route/membership digest and each generated device’s new `load.nac` assignment. This user design decision is separate from manufacturer `appliedFields`; it is validated as route membership, not disguised as a sourced rating.

Existing-device mode preserves every device ID, coordinate, floor, angle, label, locked state, route assignment and unrelated property. It creates no placement decision and does not claim that a prior manual location was generated or verified by this wizard. Server-side target eligibility, not just the client symbol filter, requires unique existing IDs and a device kind/symbol family appropriate for the exact model and intended use.

Equipment-only reconfiguration of a device linked to an existing placement decision is blocked in M7 when model, configuration, mounting or other placement-relevant input would change. The existing builder appends new devices and cannot supersede placement for an existing device without risking duplication. An equipment refresh that changes none of those inputs may proceed, while the old decision remains bound to its original configuration. Any mismatch introduced through another workflow must make the affected placement/current calculation stale or blocked; an old 15 cd decision cannot remain apparently current after a 30 cd selection. A future versioned placement-supersession workflow is required to reconfigure placement-linked devices without duplication.

Generated mode shows the existing non-persisted ghost preview and complete placement rationale. The selected model’s documented mounting and configuration-specific coverage/tone facts drive placement. Manual modifications use the existing conservative modification rules where supported. Missing geometry, coverage, mounting, tone, route or other required evidence blocks proposal/Accept without guessed positions.

### 6.3 Step 2 — choose exact equipment

The user selects the exact Potter IPA-4000 panel/package revision and an exact appliance model/package revision. Existing real models remain visible with their evidence status even when final pairing evidence is missing.

For generated placement, appliance family, mounting and Room constraints are consistent with the placement request. The wizard does not silently switch model families or mounting strategies.

### 6.4 Step 3 — choose a complete configuration

The wizard presents **15 cd** and **30 cd** configuration cards for the exact appliance. Each card identifies the complete documented Temporal 3 high-volume operating context and source availability. HS-24WR explicitly identifies **2400 Hz Temporal 3, high volume**; P2RLED identifies **Temporal 3 High, selector position 1**.

There are no independent setting dropdowns that can form an unsupported combination. If a real model lacks a required setting dimension, its 15/30 controls are explicitly labelled **evidence preview**, not a complete selectable configuration. Incomplete or blocked cards remain diagnosable but cannot be Accepted.

Changing configuration invalidates the preview and all dependent candidate/digest state. The user reviews the newly resolved facts and placement before Accept.

### 6.5 Step 4 — review evidence and calculations

Before Accept, the wizard shows:

- exact panel/appliance models, package and model revisions;
- the complete selected configuration;
- each rating’s document number, revision/date and page/table/position;
- published versus derived versus Studio-allowance values;
- compatibility state and missing/conflicting evidence in plain language;
- exact selected device count, per-appliance current and a separately labelled selected-device contribution;
- full-route load including selected and unselected route members, with unresolved members identified;
- applicable per-NAC rating, aggregate shared-supply state and separate capacity results;
- exact route ID/assignment, route length, resistance, supply/minimum voltage, voltage drop, end voltage and margin; and
- generated placement preview, gaps, unknowns and findings when applicable.

Missing required values are shown as unavailable with linked findings. A partial subtotal is labelled partial and cannot appear as a final passing design result. Unknown exact compatibility blocks affected design calculations and Accept even when isolated arithmetic can be displayed for source comparison.

### 6.6 Step 5 — one final Accept

The wizard has one final **Accept** action:

- **Existing appliances:** build one equipment-only candidate and one equipment intent. Save exact per-device selections, loads and calculation inputs in one revision. Do not add or modify a placement decision.
- **Generated appliances:** build one strict combined `placementEquipment` candidate/intent containing both the placement and equipment contracts and their digests. Save generated devices, one placement decision, per-device selections, route assignments, loads and calculation inputs in one revision.

There is no chained Accept-then-Apply. Cancel, Reject, close/Escape, read-only inspection, evidence blocks and pre-commit validation/authorization failures produce no stored change. A failed Accept retains the draft for inspection and explicit restaging; there is no automatic retry of an uncertain response. A lost response is **outcome unknown**, not proof of rollback: the user must reload/reconcile the stable acceptance identity before any restaging, and an already committed request is recovered without a duplicate revision.

While Accept is pending, project edits, Undo/Redo, competing atomic actions and dismissal that could release the edit lock are blocked. Current project/Undo state updates only after known server success or explicit uncertain-outcome reconciliation. A stale base requires explicit restaging, never silent rebasing.

## 7. Persistence and historical evidence

### 7.1 Selected configuration on selections

New sealed selection content persists the actual complete selected configuration and its canonical identity/digest directly. New code must not reconstruct that configuration by overlaying conditions from all model facts.

The existing `selectionSettings()` starts with the last compatibility assertion and then overlays every model fact’s conditions. With 15 cd and 30 cd facts coexisting, this can bleed one setting into another. For new selections, the persisted selected tuple is authoritative and is used by `settingsContext()`, current-run basis and staleness logic. Historical selections without that additive field retain their original parsing, digests and replay behavior; they are not rewritten or “repaired.”

Multi-group run context continues to associate each group with its model and complete settings. New setting-group records additionally bind the exact package pin, configuration ID/revision/digest and selection membership so identical model IDs/settings in different packages cannot merge. Server source-fact validation uses that exact identity, not `modelId` alone. Selection/fact array order does not change grouping.

No latest-selection or flattened-settings behavior may assign one group’s candela to another. `currentRunBasis()` and equivalent currentness logic start from the run’s referenced selections plus explicitly retained dependencies, rather than replacing them with every current project selection. Adding an unrelated selection does not stale an unrelated historical run.

### 7.2 Configuration-bound placement decisions

New placement decisions include the exact appliance package/model/revision and complete selected configuration in canonical input and digest calculations. Coverage, mounting and tone resolution use that exact configuration and its supplemental conditions.

The existing `coverageFact()` takes the first checked coverage fact without matching settings. New configuration-bound placement requires exactly one applicable checked fact for the selected configuration; zero, duplicate, conflicting or unchecked applicable facts block.

Replay dispatch is explicit. New configuration-bound placement uses **algorithm version 2** and a strict decision schema that requires the configuration and sealed resolved-configuration evidence. Version-1 decisions use the existing schema and exactly the legacy M6 canonicalization/replay path; absence of the new fields must never cause new fields to be injected into an old digest. Unsupported/mismatched versions fail rather than cross-dispatching. The fixed legacy smoke-input digest regression and a real M6 catalog-bound strobe-decision fixture are required compatibility tests.

A version-2 decision embeds a sealed resolved-configuration snapshot containing the exact configuration record, resolved model, relevant facts, source identities/locators, package/configuration digests, placement inputs/outputs and bound equipment selection IDs/digests. The server validates that snapshot against installed evidence before Accept. Offline version-2 replay verifies those sealed identities, relevant facts, configuration and placement outputs without a current catalog. It is stronger than the legacy version-1 accepted-output fallback and is labelled sealed-evidence replay, not fresh validation.

A configuration change creates a new candidate and invalidates prior placement/currentness evidence as applicable. It does not mutate immutable historical decisions. Placement staleness compares linked current equipment selection/configuration with the decision, including changes made outside the wizard; mismatch makes affected evidence stale/blocked rather than leaving old coverage apparently current.

### 7.3 Calculation evidence and reopen behavior

The existing `calculate()` and `radialNacDrop` operations remain authoritative. M7 supplies exact inputs and provenance; it does not introduce a second electrical engine for the wizard.

Wizard Accept does **not** append a new saved calculation run. The revision persists the exact selected configurations, device/route assignments, loads and other calculation inputs. Reopen/reload deterministically recalculates current results with the authoritative engine and applies existing currentness/staleness findings. This satisfies save/reopen reproduction without implying an immutable engineering run or professional approval. The existing separate calculation-run workflow remains available and unchanged in its storage authority.

When such a run is separately created from M7 selections, its context includes all affected selections, exact package/configuration/group associations, model/fact/source/assertion pins, generated-device assignments, route/calibration evidence and operation versions. Derived HS comparisons identify both component facts and the derivation but are not silently converted into applied manufacturer facts. Studio allowances are excluded from `sourceFacts` and separately identified if used elsewhere. Existing run-construction requirements, including exact rule definitions and snapshot replay, remain in force; M7 does not create a run without them or invent one run per route.

A real pairing with missing exact compatibility cannot acquire a passing saved design calculation or later saved run. Isolated source-arithmetic checks are labelled arithmetic verification only, not compatibility, design adequacy or engineering approval.

### 7.4 Offline and backup behavior

Project schema remains **1**. Additive optional records require no migration. Existing projects without the new records load normally.

Save, reopen, Undo/Redo, archive/restore and historical import preserve the exact selected configuration and results. Replay without installed catalogs or manufacturer originals uses sealed snapshots and is labelled **sealed-evidence replay**, not fresh catalog validation. Corrupted, unsupported or mismatched evidence yields findings and no numeric passing replay output.

## 8. Atomic server acceptance

### 8.1 Existing standalone commands

Standalone placement and Equipment intents retain their existing validation and storage behavior except for the new configuration/currentness safeguards that apply to all consumers of the shared resolver. The wizard uses equipment-only acceptance for eligible existing appliances. No placement decision is fabricated for those devices.

For wizard equipment-only acceptance, the strict Equipment intent adds the same required stable client-generated **acceptance ID** used by the combined path. The server records it in the acceptance ledger/audit under §8.2 and supports identical lost-response reconciliation. Legacy non-wizard Equipment intents remain under their existing contract; the wizard never omits the ID.

For wizard equipment-only acceptance, the server also verifies unique current target IDs, exact model/use device-kind eligibility, same-floor same-route membership under §6.2, unchanged coordinates/other design properties and the placement-linked reconfiguration block. Whole-project structural equality alone is not a substitute for target-family and route validation.

Ordinary project saves cannot add combined decisions/selections or bypass the exact intent path. Immutable histories, current package pins and previous-value evidence remain enforced.

### 8.2 Combined `placementEquipment` intent

For generated placement, one strict intent binds:

- a stable client-generated acceptance ID used for audit/reconciliation;
- positive clean base project revision;
- placement candidate/inputs and digest;
- equipment candidate and digest;
- exact configuration and resolved-evidence digest;
- exact NAC route ID/floor/kind, current route/membership digest and new generated-device assignments;
- expected generated device IDs, coordinates, kinds and count;
- expected placement decision and per-target selections; and
- exact route/load/calculation-input evidence.

The builders receive explicit client-generated device/decision/selection UUIDs and one candidate timestamp so retries of local preview construction do not change identities. Those values are caller-proposed opaque fields, not server-derived secrets. The server validates their format, uniqueness, authenticated attribution and every digest/seal, while independently deriving all semantic placement, membership, rating and calculation content. Device order is deterministic placement-output order; decision and selection order is the specified builder order. No new calculation run is created.

Both wizard intents use one project-scoped acceptance ledger keyed by acceptance ID. Before executing an acceptance, the server durably registers or finds the ID with its intent kind and complete intent digest and serializes work for that ID:

- the same ID with a different kind or intent digest is rejected as a conflict;
- a **pending** ID means the original outcome is not terminal and no restaging is permitted;
- a **committed** ID maps to exactly one project revision and returns that stored result on reconciliation without reapplying it;
- a **rejected** ID records a terminal pre-commit failure with no project revision;
- a **retryable** ID records interrupted execution proved not to have committed and permits explicit retry of the identical intent under the same ID; and
- an **absent** ID permits only an explicit retry of the identical intent under that same ID, so a late original request cannot create a duplicate.

On service restart, acceptance recovery reconciles every durable pending entry before accepting new wizard writes. A matching committed revision/audit becomes **committed**. With no live original executor after restart and no matching committed revision, the entry becomes **retryable** while retaining its original ID/digest/audit history. Any ambiguous or partially visible state remains blocked for diagnosis rather than automatic retry. The final project revision and pending→committed transition share one transaction, so recovery never treats a committed acceptance as retryable. Retryable/absent identical retries are serialized by the same ledger; late or duplicate execution cannot create another revision.

Ledger status/audit metadata is not a project revision and does not weaken the rule that rejected validation creates no partial design state or audit-success record. A changed candidate after a terminal rejection or proven-safe retryable recovery receives a new acceptance ID if the user discards the old draft; identical recovery retries keep the old ID. A new ID is never used to retry an uncertain, pending or committed request. This server-enforced identity/deduplication and interrupted-recovery contract applies equally to existing-device Equipment and generated combined acceptance.

The server performs one deterministic reconstruction:

1. authenticate and authorize the session, Origin/content type, visibility, Admin/Manager authority and active editor lease;
2. require an existing saved project with positive exact current base revision, no competing `placement`, `equipment`, `survey`, `upgrade` or combined intent, and no unsaved/replayed mutation;
3. independently resolve every installed package/model/configuration/fact/source/assertion and review gate;
4. validate and derive the placement intermediate from the stored base, including the exact intended NAC route assignment on every generated device;
5. require exact generated target IDs/count/coordinates/kinds and one matching version-2 placement decision;
6. validate and apply equipment against that **server-derived placed and route-assigned intermediate**, not against the unplaced base or caller-supplied loads;
7. independently recalculate full-route results from all route members and verify the candidate calculation inputs/findings, without appending a run;
8. validate changed-package/selection/decision transitions and immutable history through the existing engineering transition checks;
9. compare the entire final project using key-order-insensitive, array-order-sensitive strict structural project equality, allowing no unrelated diff or historical rewrite; and
10. insert one transactional revision and audit records carrying the acceptance ID only after every check passes.

A raw `contentDigest()` of an arbitrary project is not used: ordinary device coordinates can contain binary fractions that the canonical decimal contract rejects. Candidate/configuration digests cover their strict canonical inputs; the complete submitted project still undergoes full structural comparison. A digest never substitutes for that comparison.

A mismatch, missing/extra/reordered device or selection, stale route/revision, forged result, denied role, unavailable package, Unknown compatibility or any other pre-commit failure inserts no partial placement, selection or audit-success state. Role, visibility, lease and base revision are rechecked within the existing transaction boundary.

### 8.3 Client transaction

The client follows the success-only atomic pattern used by placement/Equipment:

- require a clean saved base, current lease and no active save/atomic action;
- synchronously block edits and competing actions before the request;
- issue exactly one save request with no automatic retry;
- update current project, stored base, revision and one Undo state only after a known success; and
- preserve exact stored bytes and the local draft after a known pre-commit rejection or conflict.

For timeout, disconnect or another lost response, the client marks the acceptance **outcome unknown**, retains the draft and makes no automatic second request. Reload/reconciliation queries the acceptance ledger by the stable acceptance ID. If committed, it adopts the single stored result and does not restage. If pending during live execution, it waits for a terminal result and does not restage. After an interrupted service restart, the recovery rule in §8.2 resolves pending to committed, retryable or a blocked integrity diagnosis before new wizard writes. If rejected or proven retryable, the user may retry the identical draft under the same ID or explicitly discard it and stage a changed candidate under a new ID. If absent, only an explicit retry of the **identical intent under the same acceptance ID** is allowed; the server ledger makes that safe even if the original arrives late.

Reusing an old base/configuration/route digest for a changed candidate is prohibited. A committed request with a lost response therefore produces exactly one revision, never duplicate devices, decisions or selections. The user can explicitly restage only after the applicable terminal/reconciliation rule is satisfied. Cancel/close after pending state clears discards only local candidate state; it does not erase the server’s acceptance ledger evidence.

## 9. Independent arithmetic fixture

The independent fixture uses four identical appliances lumped at the end of a **100 ft two-wire radial route**, conductor resistance **8 Ω/1000 ft**, **24 V** supply and **16 V** minimum end voltage. These are synthetic circuit inputs chosen for arithmetic verification, not cable or system design recommendations.

Independent formulas:

```text
Rloop = 2 × 100 ft × 8 Ω/1000 ft = 1.6 Ω
circuit current = 4 × appliance current
voltage drop = circuit current (A) × Rloop
end voltage = 24 V − voltage drop
margin above minimum = end voltage − 16 V
```

Expected literal results:

| Configuration and basis | Circuit current | Drop | End voltage | Margin |
|---|---:|---:|---:|---:|
| HS-24WR 15 cd, derived component comparison | 280 mA | 0.448 V | 23.552 V | 7.552 V |
| HS-24WR 30 cd, derived component comparison | 344 mA | 0.5504 V | 23.4496 V | 7.4496 V |
| P2RLED 15 cd, published combined appliance basis | 140 mA | 0.224 V | 23.776 V | 7.776 V |
| P2RLED 30 cd, published combined appliance basis | 152 mA | 0.2432 V | 23.7568 V | 7.7568 V |

Derivations:

```text
HS 15: 4 × (42 + 28) = 280 mA; 0.280 × 1.6 = 0.448 V
HS 30: 4 × (58 + 28) = 344 mA; 0.344 × 1.6 = 0.5504 V
P2RLED 15: 4 × 35 = 140 mA; 0.140 × 1.6 = 0.224 V
P2RLED 30: 4 × 38 = 152 mA; 0.152 × 1.6 = 0.2432 V
```

Tests compare the engine with these independently written expectations at exact Decimal boundaries. Additional cases cover missing resistance, missing current, explicit zero, over-limit load, negative margin and stale values after switching candela.

These checks verify arithmetic only. They do not prove exact cross-brand compatibility, code compliance, voltage suitability for any appliance or circuit, design adequacy or professional approval. The real blocked pairings must not use this table to obtain a saved Pass.

## 10. Synthetic end-to-end fixture

A clearly labelled synthetic installed catalog exercises successful workflows that the current real evidence cannot support. It includes:

- one exact synthetic panel with documented NAC/sync evidence and sourced limits;
- synthetic wall horn/strobe models with complete 15 cd and 30 cd tuples;
- configuration-specific current, mounting, tone and visible-coverage facts;
- exact compatible, prohibited and unknown compatibility examples;
- one model with an absent optional fact and one model missing a required fact; and
- reviewed synthetic placement content sufficient for Room generation.

The absent-optional-fact model may be Acceptable when no required gate fails: every fact actually present in its sealed model still has a valid source/locator and matches installed bytes, while the absent optional field remains unavailable with an Issue. A separate malformed/incomplete-fact fixture is inspection/blocking-only in M7; Studio neither strips it to make sealed model equality pass nor weakens selection schema requirements.

Every identifier/value is visibly synthetic before and after save/reopen and export/restore. Synthetic reviews and packages confer no real manufacturer approval and cannot enable a real pairing. Tests keep real-evidence inspection/blocking and synthetic successful persistence as separate scenarios so a green synthetic workflow cannot be mistaken for real-equipment acceptance.

## 11. Errors and edge cases

The design explicitly handles:

- no installed package, unavailable source/package, digest mismatch or model revision disappearance;
- model browsing with no compatibility assertion, no search result and no invented suggestion;
- incomplete six-key tuples, unsupported combinations, missing sync evidence and setting-conditioned duplicate facts;
- missing, conflicting, unchecked or unit-incompatible ratings and source pinpoints;
- HS component derivation versus published P2RLED combined current, with no cross-model substitution;
- 15/30 switching without stale current, load, placement, compatibility or Pass results;
- per-device current, selected-device subtotal, full-route total, per-NAC rating and aggregate shared supply;
- missing/mixed/wrong-floor/wrong-kind/deleted routes and unresolved unselected route members;
- unavailable required calculation inputs, partial subtotals, overload and negative voltage margin;
- unknown exact IPA pairings and non-transferable counts for HS-24W/P2RL/P2WL;
- HS one-light/square-room, non-square/four-light/sleeping-area restrictions and unresolved P2RLED coverage;
- existing manually selected devices preserving all design properties without placement fabrication, plus placement-linked reconfiguration blocks;
- wrong-family forged targets, duplicate device membership, deleted targets, changed counts and generated target/order mismatch;
- Cancel/Reject/Escape/read-only/no-write paths and pending Accept mutual exclusion;
- stale base, lost lease, wrong Origin/content type, forged output, server/client disagreement and uncertain network outcomes without retry;
- exactly one revision for success, exact stored-byte stability for known pre-commit rejection, and acceptance-ID reconciliation without duplication after a lost response;
- Undo/Redo/reload, configuration/currentness staleness and immutable historical records;
- legacy M6 decisions/runs, schema-1 projects and backup replay without installed catalogs; and
- sanitized errors that omit credentials, customer data, proprietary source text and local filesystem details.

## 12. Test strategy and acceptance demonstration

No implementation begins until the separate test-first implementation plan is explicitly approved. That plan must map every criterion to focused red-first tests and complete regression verification.

### 12.1 Contract and resolver tests

Cover:

1. exact real source identities, model/revision pins, page/table/row/column locators, verification states and immutable package digests;
2. versioned configuration IDs/revisions/digests and real configuration browsing without an assertion;
3. complete six-key settings plus supplemental volume/selector/switch conditions, rejecting every unsupported cross-product;
4. high versus non-high volume, P2RLED selector mismatch, 2400 Hz versus mechanical Temporal 3, and equal-candela facts with different conditions;
5. exact HS component resolution, 70/86 mA derived comparisons, 16–33 V/UL-max conditions and page-2 selector evidence;
6. exact P2RLED page-1 model identity and combined 35/38 mA RMS facts over 16–33 V DC;
7. no candela bleed in selected configurations, `selectionSettings()`, multi-group run context or staleness;
8. package/configuration-bound groups with identical model IDs in different packages, reversed selection/fact order and unrelated-selection currentness;
9. missing/duplicate/conflicting/unchecked facts, absent optional facts, malformed-fact blocking and explicit-zero behavior;
10. configuration-specific HS coverage/mounting/tone, one-light square limits, non-square/four-light/sleeping-area blocks and the P2RLED coverage block;
11. IPA per-NAC versus 10 A shared-supply limits and strobe-only synchronization wording;
12. non-transferable exact-model compatibility and count limits;
13. selected configuration persisted on new selections and algorithm-version-2 placement decisions;
14. fixed legacy smoke digest plus M6 catalog-bound strobe replay, with no historical rewrite or cross-version dispatch;
15. version-2 sealed resolved-configuration replay without catalogs, including corrupted/mismatched facts returning no passing numeric output; and
16. all four independent radial fixtures and missing/overload/negative-margin cases.

### 12.2 Candidate and server tests

Cover both wizard modes:

- existing selected devices: equipment-only atomic candidate; preserved IDs/floor/coordinates/angle/label/lock/route/unrelated loads; no placement decision or extra device; exact per-device selections and one revision;
- wrong-family, duplicate, deleted, missing-route, mixed-route, wrong-floor and wrong-kind existing targets rejected server-side even with a forged valid-looking intent;
- placement-linked model/configuration/mounting changes blocked without duplication, and externally introduced decision/selection mismatches become stale/blocked;
- generated devices: one combined intent, explicit NAC assignment on the server-derived placed intermediate, equipment applied to that intermediate, exact generated IDs/count/coordinates/order and one final revision;
- full-route calculations include selected and unselected members; any unresolved member blocks wizard Accept and a selected-only subtotal never becomes the design total;
- forged placement/equipment/configuration/route/membership digests, mappings, outputs, targets, timestamps, IDs or counts rejected;
- unknown real compatibility, missing placement evidence, stale base/route, read-only role, lost lease and wrong transport rejected before commit with zero stored changes;
- Manager success, User/read-only denial, revision-zero/staging denial, and mutual exclusion with `placement`, `equipment`, `survey` and `upgrade` intents;
- no partial device/decision/selection/audit success after pre-commit failure, and no wizard-created calculation run;
- both existing-device and generated commit-then-lost-response cases produce outcome-unknown locally, no automatic second request, and exactly one recoverable revision after acceptance-ID reconciliation;
- pending IDs cannot restage, absent IDs permit only explicit identical-intent retry under the same ID, committed IDs never reapply, and same-ID/different-digest reuse conflicts;
- interrupted recovery for both wizard paths covers pending-before-commit becoming retryable with same-ID deduplicated retry, pending-with-matching-commit becoming committed, and ambiguous integrity state remaining blocked; and
- ordinary saves and standalone intents cannot bypass the combined contract or mutate immutable history.

### 12.3 Real Chromium workflows

Use real Chromium and isolated synthetic profiles to demonstrate:

1. **Both entries:** **Place devices** and **Equipment** open the same wizard.
2. **Existing devices:** select manually placed drawing horn/strobes on one NAC route, choose exact panel/model, switch 15 ↔ 30 cd, inspect revised sources/arithmetic, Accept once and confirm every design property and route assignment is unchanged, with no placement decision.
3. **Generated devices:** choose a confirmed Room, an exact existing NAC route, equipment and configuration; review ghosts/evidence; Accept once; confirm generated route assignments, devices, version-2 placement decision, selections and calculation inputs persist together, with no new run.
4. **Simple-mode evidence:** without entering Advanced, every rating displays document revision/date and page/table/position; HS derived and P2RLED published bases are distinct; the 70 mA Studio allowance and synthetic status are conspicuous.
5. **Independent checks:** all four fixture results match current, load, drop, end voltage and margin; switching settings rebuilds results and coverage overlays without stale or first/latest-fact values.
6. **Full route:** selected and unselected appliances on the same route all contribute to capacity/drop; selected-only subtotal is separate; an unresolved route member blocks Accept.
7. **Route/eligibility blocks:** missing/mixed/wrong-floor/wrong-kind routes and wrong-family existing targets show actionable findings; forged wrong-family intents fail server-side.
8. **Real-evidence blocks:** HS-24WR and P2RLED exact IPA pairings show Unknown/missing exact evidence; no Accept or saved Pass; HS unsupported placement cases and P2RLED missing coverage are explained.
9. **Placement-linked protection:** a model/candela/mounting change cannot silently reconfigure an existing placement-linked device; any decision/selection mismatch is stale and blocks affected calculations.
10. **Failure behavior:** Cancel/Reject/Escape and read-only inspection write nothing; pending Accept blocks edits/Undo/competing actions/prohibited dismissal; known failure retains the draft and performs no automatic retry.
11. **Uncertain/interrupted response:** both existing-device and generated commit/dropped-response scenarios reconcile by acceptance ID after reload, recovering exactly one revision without duplication; pending blocks restaging, restart resolves pending before new writes, retryable/absent permits only identical same-ID retry, and changed stale candidates follow the terminal/new-ID rules.
12. **Persistence:** save, close/reopen and reload reproduce exact models, complete settings, sources and recalculated current results; Undo/Redo remains correct and synthetic badges remain visible.
13. **Legacy history:** open a schema-1 M6 project, preserve and replay its version-1 smoke/strobe decisions and digests without migration or historical rewrite.
14. **Offline history:** export/restore/re-import and replay a version-2 M7 decision without installed catalogs from its sealed resolved-configuration evidence; corruption returns no numeric Pass, and the result is labelled sealed-evidence replay.

The successful save/reopen scenarios use the clearly synthetic catalog. Real-package scenarios separately prove exact source display and actionable blocks. The owner checklist states this distinction beside each item.

### 12.4 Full verification and separate gates

For the implementation candidate, run TypeScript, production build/assets, all Node tests, all Chromium scenarios with zero skips, status/repository/diff checks, hosted Windows verification on the exact candidate, fresh-clone recovery, and separate interrupted/disconnected recovery exercises. Record actual totals, failures, warnings and environment limitations.

Owner interactive acceptance is required. Independent software/security review occurs once on the release candidate under ADR 006, not at this milestone merge. Qualified professional review, office/field acceptance, merge approval and release remain separate. A passing test is not engineering approval.

## 13. Acceptance criteria

M7 is implementation-complete only when all are observed:

1. The three exact real models are inspectable in installed immutable packages with the specified source identities, model/setting/unit conditions and exact revision/page evidence; facts labelled checked have completed the existing comparison/publication gates.
2. Both wizard entries support eligible existing selected appliances and generated Room appliances through the approved guided flow, with explicit valid NAC route membership.
3. The user can switch complete versioned 15 cd and 30 cd configurations without unsupported combinations, missing supplemental conditions or stale facts/results.
4. HS 15/30 derived comparisons are 70/86 mA; P2RLED 15/30 published maxima are 35/38 mA RMS; sources, voltage/selector conditions and derivation bases remain visible in Simple mode.
5. The independent four-appliance radial fixture matches every expected value; full-route results include unselected members, while missing inputs remain unavailable and never zero/Pass.
6. Manufacturer facts, derived comparisons and Studio allowances remain distinct; the 70 mA allowance stays within its 15 cd scope, outside applied manufacturer facts and outside `run.sourceFacts`.
7. Both exact real IPA pairings report Unknown/missing exact evidence, transfer no other-model counts and cannot Accept or save a passing design calculation/placement.
8. HS placement enforces the documented one-light/square-room, non-square/four-light/sleeping-area restrictions; generated P2RLED placement blocks for unresolved model-specific coverage.
9. Existing-device acceptance preserves every design property and creates no placement decision; placement-linked configuration changes block; generated placement+equipment saves exactly one atomic revision or nothing on pre-commit failure.
10. New selections and algorithm-version-2 placement decisions persist the exact complete configuration; the wizard adds no calculation run; legacy M6 decisions/runs and schema-1 projects remain replayable without migration.
11. Synthetic Simple-mode workflows complete selection, evidence review, one Accept, save/reopen and deterministic recalculation; read-only, cancellation and known pre-commit failures preserve stored bytes, while lost responses reconcile without duplication.
12. Complete local and hosted Windows verification passes with recorded evidence, fresh recovery succeeds, and the owner completes the separate synthetic acceptance checklist.

Approval of this written specification permits preparation of a separate implementation plan only. It does not approve that plan, authorize implementation or satisfy any criterion above.

## 14. Design-checkpoint baseline

The distinct `dev/0.10.0-incomplete` branch began at verified M6 merge `7c53e5302ee25f86a58c2dbc4f65f6aca00e61b0`. M6 PR #13 merged with tree `fe7faa0402d88bfc352123631e13bf9c37a24ceb`, exactly matching candidate `a473f4365eca492217c26b7ade1e413ff79b61ef`; exact-candidate Windows runs `50417273571` and `50417281363` passed and owner acceptance was 7/7.

The clean M7 baseline installed 83 packages with zero vulnerabilities. TypeScript, production build/assets and Chromium **79/79** passed with zero skips. Node passed **246/248**, with only the two recorded local `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs`. Logs are `artifacts/diagnostics/m7-baseline.log`, `m7-baseline-e2e.log` and `m7-version-checkpoint.log`.

Those results verify the inherited application, not the proposed M7 workflow. This checkpoint changes specification and continuity documentation only; no production or test implementation is included.
