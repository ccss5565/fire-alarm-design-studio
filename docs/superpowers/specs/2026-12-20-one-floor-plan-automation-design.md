# 0.11.0 one-floor automated plan generation — design specification

- **Date:** December 20, 2026
- **Target application:** `0.11.0`
- **Source specification:** `0.1.0`
- **Project schema:** `1` (additive optional generation evidence; no migration)
- **Branch:** `dev/0.11.0-incomplete`
- **Base:** `348e6ce85c4032b5e609ca55e2085b648e3c6538`
- **Draft PR:** `#15`
- **Status:** Written specification explicitly approved by the owner on December 20, 2026; separate implementation plan awaiting owner review

The owner approved the simplified upload-to-plan direction and its final workflow presentation on December 20, 2026, then explicitly approved this committed written specification with **“approved.”** This document is the binding design for the first implementation cycle. That approval authorizes preparation of a separate implementation plan only; it does not approve that plan or authorize production or test implementation.

## 1. Purpose and priority

Version 0.11.0 makes the primary workflow match the owner's actual job:

1. upload an architect's plan;
2. answer a small number of basic project and manufacturer questions;
3. review detected rooms one at a time;
4. generate the fire-alarm design and a professional drawing sheet; and
5. export, save, close and reopen the same result.

The first test converts the supplied one-page **E104 — Building Type 3 – Flats, First Floor Electrical Plan (North)** into one **FA-5-style, 30″ × 42″ vector fire-alarm sheet**. The longer-term goal remains a complete coordinated multi-floor package comparable to all 18 pages of the supplied **THE PRESERVE AT GRAY EAGLE FA** reference set.

This owner-directed priority reorders the earlier roadmap. M7 implementation remains on `dev/0.10.0-incomplete`, draft PR #14 remains unmerged, and all 14 M7 owner demonstrations remain Pending. This version neither closes nor rewrites M7 acceptance. The existing M8 release-audit entry is unchanged; this work is identified as **0.11.0 one-floor plan automation**, not silently assigned to M8.

The design advances the existing requirements for plan import and reconstruction (FAS-034–036), professional vector sheets (FAS-068–072), guided generation and deterministic design evidence. It preserves the MASTER_PROMPT requirement that scale be verified by the user and that unknown engineering evidence never become Pass.

## 2. Owner-approved outcome

For the E104 test, Studio must reproduce the corresponding reference target, **PDF page 5 / FA-5 — 1st Floor Area-N Fire Alarm System Plan**, as closely as the available evidence permits:

- the same actual device families, models, locations, candela/settings, IDs, addresses, circuits and routing;
- the same symbols, abbreviations, circuit line styles, labels, EOL markings, keyplan, scale presentation, border and 30″ × 42″ layout;
- an explicit comparison report listing every difference rather than hiding it; and
- OnGuard Security Solutions branding from the active company template, using the supplied OnGuard logo.

“Match the reference” is a comparison and presentation requirement, never permission to copy unsupported engineering values. A device or value visible in FA-5 is a target observation. It becomes generated Studio content only after the applicable geometry, rule, exact manufacturer, compatibility and calculation evidence resolves. Otherwise the affected result is blocked and the reference difference is explained.

The production generator must work from the uploaded plan and project inputs. It must not contain E104/FA-5 coordinates, device IDs, addresses, route vertices or a prerecorded FA-5 result. Reference observations belong only in test-only expectations and comparison reports.

## 3. Supplied evidence and reference analysis

### 3.1 Exact owner-supplied files

The inspected local copies are identified by content, not merely filename:

| Role | Local review copy | Observed content | SHA-256 |
|---|---|---|---|
| Source plan | `artifacts/owner-samples/source-electrical.pdf` | One-page E104; title-block scale **1/8″ = 1′-0″** | `ded6edbf49f1734a190767671f28c016a23b96eb5435e937127fe2f773668be8` |
| Target reference | `artifacts/owner-samples/target-fire-alarm.pdf` | 18-page THE PRESERVE AT GRAY EAGLE FA set; PDF page 5 is FA-5 | `50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa` |
| Company logo | `artifacts/owner-samples/onguard-logo.png` | Supplied 1024 × 1024 OnGuard shield logo | `0c8bc8dbc68cc1d9dd5163669071c38eca42fedceb7da9af6a7ec7e512012468` |

These owner-project originals and identifying customer data are not committed to Git. Test setup reads them from an ignored, owner-provided location. Public committed tests use synthetic or sanitized plans and separately authored expectations. Hashes identify the reviewed bytes; they do not establish design correctness or professional approval.

### 3.2 Relevant reference pages

The reference set was inspected beyond its target floor page:

- **FA-1:** project notes, legend, input/output matrix and mounting details;
- **FA-2:** overall floor plan;
- **FA-5:** the first-floor Area-N target for E104; and
- **FA-18:** system riser.

The first cycle generates only the FA-5-style floor sheet. FA-1, FA-2 and FA-18 inform symbols, equipment identity, topology and comparison, but are not additional generated deliverables in this cycle.

### 3.3 Reference equipment is not the M7 fixture set

FA-1 identifies reference equipment including Potter **AFC-1000**, **PSN-1000(E)**, **PAD300-PD/HD** with **PAD300-6DB**, **PAD100-PSDA**, **PAD100-RM**, **PAD100-SIM**, **PE-4XHS-FR**, **PE-HSW**, **PE-STW** and **PE-LFHNW**.

The design must support the actual models needed for the FA-5 result through installed, exact, source-backed catalog records. It must not silently substitute M7's IPA-4000, HS-24WR or P2RLED test fixtures. If an exact model, configuration, rating, placement rule or compatibility assertion is absent or unresolved, Studio identifies that limitation before the affected placement, calculation or generation result.

The reference designer's name, NICET credential, certification number and personal status are not copied. No generated sheet may imply that person designed, checked or approved the new output.

## 4. Simple owner workflow

### 4.1 Step 1 — upload and answer basic questions

A new guided **Generate from plan** workflow is available from the New Project/start workflow and the main workspace. It uses Simple mode language without hiding safety-relevant findings.

The first page contains:

- the architectural PDF upload and selected page;
- **New Construction** for this test; existing-system choices remain in the software but are not developed here;
- **Residential**, **Commercial** or **Mixed Use**;
- panel manufacturer and notification-device manufacturer;
- exact installed model/configuration selection only where needed to resolve an eligible choice;
- the active company template, with **OnGuard Security Solutions** and its logo for this test; and
- the automatically detected exterior dimension and proposed drawing scale, with one clear confirmation control.

Project name, address, jurisdiction, code profile and other existing project facts are retained from project setup. The wizard asks an additional question only when an applicable rule or selected equipment genuinely requires it. It does not ask ceiling height or ceiling slope in this first test. This is not a global deletion of those future requirements: if a selected rule needs either input, that affected requirement remains unresolved and is explained rather than defaulted.

Selecting a manufacturer never silently replaces the user's choice with another make or model. Where the reference-observed exact model is installed and eligible, it may be the default visible selection; its model and evidence remain reviewable.

### 4.2 Step 2 — review each room without tracing

Studio detects room geometry and suggests each room type. The wizard presents **one room per page**, in a stable deterministic order. Each page shows:

- a cropped preview of the exact room from the uploaded plan;
- the room boundary highlighted in that crop;
- its plan label and supporting evidence;
- the suggested room type in an editable control; and
- **Back**, **Next** and **Skip**.

**Next** confirms the displayed type and advances. **Back** returns without losing earlier choices. **Skip** leaves that room visibly unresolved. A skipped room receives no invented occupancy, requirements, placement, address or calculated load. Other independent rooms may proceed, but the generated result is marked incomplete for the skipped scope and cannot be represented as a complete design.

No room tracing is required in this workflow. Existing manual tracing/correction remains available as a fallback outside the simple path; it is not a hidden prerequisite.

### 4.3 Step 3 — one Generate action

One **Generate** action runs the deterministic pipeline:

1. validate confirmed source, page, scale, project and company inputs;
2. resolve room requirements and exact rule citations;
3. resolve exact equipment, configurations and compatibility;
4. place and configure devices;
5. assign device IDs and addresses;
6. route NAC, SLC and other applicable circuits;
7. calculate current, circuit loading, voltage drop and other applicable results; and
8. build the sheet and reference-comparison result.

The interface shows the current stage and only actionable issues. It does not expose a chain of specialist accept screens. A successful eligible generation commits one project revision and opens the resulting sheet. A pre-commit blocking failure writes no generated design. An explicitly incomplete resolved-scope result may be saved only with its unresolved rooms/findings conspicuous and without a complete/Pass claim.

### 4.4 Step 4 — generate and compare

The generated sheet is displayed beside or switchable with FA-5 for owner comparison. Studio lists differences in understandable groups:

- devices, models and settings;
- device IDs, addresses and circuit assignments;
- positions and route geometry;
- symbols, labels, EOLs, keyplan and scale presentation;
- title block and branding; and
- unresolved evidence or source-plan ambiguity.

Every observed difference remains listed. A visual tolerance may help describe distance, but no difference is silently suppressed. Intentional OnGuard branding differences are identified as intentional, not reported as generator errors.

### 4.5 Step 5 — export and reopen

The owner can export the branded vector PDF, save, close and reopen the project. Reopening restores the original import, confirmed scale, room decisions, exact equipment/settings and citations, device IDs/addresses, routes, calculations, generated sheet and comparison record. Deterministic recalculation must reproduce current results without duplicating devices or creating another generation revision merely because the project opened.

Owner acceptance is these five understandable steps. Engineering review, software verification and release approval remain separate gates.

## 5. Deterministic vector-plan intake

### 5.1 Selected approach

The owner selected a deterministic vector-PDF drawing engine. The first automated-generation input is a readable vector PDF page. Existing image, scanned-PDF, OCR and DXF capabilities remain available under their current contracts, but this cycle does not claim automatic room geometry generation from those formats.

No external AI service is required. AI vision may be considered later as a separately approved fallback for scanned or ambiguous plans. It is not part of this implementation and cannot silently change geometry or engineering decisions.

### 5.2 Preserve originals and coordinates

Studio preserves the original uploaded bytes, SHA-256, filename, page number, PDF page dimensions and coordinate transform. Imported content is untrusted. Existing file/page/dimension limits and parser defenses remain enforced; new vector extraction must bound work, memory, path counts, text counts and malformed numeric values.

The extraction layer retains, with source coordinates and provenance:

- vector paths, line segments, rectangles, polygons, fills and strokes;
- text, font transform, orientation and position;
- line width, dash pattern, layer/optional-content information where available; and
- the mapping between PDF coordinates, Studio plan coordinates and output-sheet coordinates.

The architectural background is reconstructed from the imported plan rather than pasted from FA-5. Deterministic rules distinguish architectural content from source electrical annotations. Every excluded source annotation is recorded in the comparison evidence; unknown linework is not erased merely to make the output cleaner.

### 5.3 Geometry and room detection

The geometry engine combines nearby/collinear vector segments, detects wall pairs and openings, and forms closed room regions. It identifies available doors, windows, closets, corridors, stairs, exterior walls and dimensions from a combination of linework, labels and repeated symbol geometry.

Detection results are evidence-bearing records, not bare shapes. Each includes:

- stable detection ID and algorithm version;
- source/page and source-coordinate references;
- geometry in plan coordinates;
- confidence and supporting observations;
- ambiguous alternatives or unresolved openings;
- confirmation/skip/edit state; and
- a canonical digest used by downstream generation.

Closed-region detection must tolerate ordinary drafting gaps only through explicit, bounded, recorded geometric rules. It must not join distant walls or create rooms by arbitrary flood filling over text and symbols. Duplicate/overlapping regions, unbounded exteriors and ambiguous partitions produce review findings rather than invented rooms.

### 5.4 Automatic exterior scale with user verification

Studio locates an exterior dimension by associating dimension text, extension lines, arrow/tick endpoints and the measured vector distance. It derives a proposed plan scale from that dimension and cross-checks it against other dimensions and the title-block scale hint.

For E104, the title-block hint **1/8″ = 1′-0″** is evidence, not an automatic calibration. The basic project page shows the selected exterior dimension, its measured plan length and the resulting scale. The owner confirms that proposal as part of Step 1; there is no separate manual calibration exercise.

If no reliable exterior dimension exists, scaled placement, routing lengths and calculations for that floor remain blocked with a plain explanation. If other dimensions or the title hint disagree, Studio shows each measured value and computed scale on the basic page; the user must explicitly select or correct a specific dimension and confirm the result. Studio never resolves disagreement with a hidden tolerance, arbitrary default scale or hard-coded E104 dimension. Existing manual scale correction remains available when automatic detection fails.

## 6. Room-type inference and requirement resolution

### 6.1 Evidence-assisted suggestions

Room-type inference combines:

- normalized room labels and notes;
- project use selection;
- room adjacency and connectivity;
- door, window and closet evidence;
- plumbing, appliance, stair, elevator and other recognized plan features; and
- area/shape only as supporting evidence, never as a sole code conclusion.

For example, a dwelling room with a window and closet may produce **Likely bedroom**, with those observations shown. The suggestion remains editable and requires Next/confirmation. Low-confidence or conflicting suggestions are presented as such.

Room types are stable catalogued values with labels suitable for non-specialists. The editable control offers those types plus **Unresolved / other**. A custom label remains unresolved until the user maps it to a supported type; custom text never silently behaves as a known code occupancy.

### 6.2 Requirements with citations

A confirmed room type, project code profile and applicable project facts feed the existing traceable rule engine. The generation record identifies, for each proposed requirement:

- room and confirmed type;
- exact rule definition/package/revision/digest;
- adopted-code/profile applicability;
- required inputs and their evidence;
- result state and plain-language rationale;
- section-level source revision and locator; and
- resulting device family, mounting or configuration constraints.

The purpose is to answer “what must be in this room?” before placing symbols. A generated device must trace back to one or more requirements and placement decisions. Reference-only observations that lack a resolved rule or an explicitly labelled owner design instruction remain comparison differences, not silently code-approved requirements.

No adopted code, edition or rule is inferred from the reference set's notes. Unknown remains Insufficient Information, Requires Professional Review or another applicable non-Pass state under the existing rule contract.

## 7. Equipment, placement, addressing, routing and calculations

### 7.1 Exact catalog and compatibility

The generator uses the M7 exact-configuration resolver and immutable installed catalog evidence. For every selected panel/appliance it resolves the exact model/revision, complete configuration, source manual revision/date and page/table/position, conditions, verification state and exact compatibility for the actual circuit context.

Manufacturer ratings, derived values and owner/Studio allowances remain separate. An allowance cannot become a manufacturer fact, resolve missing compatibility or turn an overload into Pass. Missing current, resistance, length or other required input remains unavailable rather than zero.

Changing manufacturer, model or configuration invalidates every dependent placement, route and calculation preview. Stale results cannot survive under a new selection.

### 7.2 Requirements-driven placement

Placement uses confirmed room geometry and the existing/versioned placement engines where their evidence and algorithms apply. New algorithms receive new explicit operation/decision versions; historical decisions retain their original replay contracts.

Each generated position records:

- requirement and room references;
- exact model/configuration and mounting;
- wall/ceiling/door/other geometry anchors;
- algorithm version, inputs, assumptions and rationale;
- coverage or spacing evidence applicable to that exact configuration; and
- unresolved obstacles or missing evidence.

The reference target guides comparison, not production coordinates. Wall horn/strobes, ceiling horn/strobes, low-frequency sleeping-area appliances, pull stations, smoke/heat detectors, modules and other FA-5 device families must use their own documented constraints. One family's rating or rule cannot be reused for another.

### 7.3 IDs and addresses

Studio assigns deterministic, unique IDs and addresses using the selected panel's documented capacity/protocol and the project's template conventions. The FA-5 target index separately records expected IDs such as the observed `L1-…`, `RPS…`, `FACP…`, NAC/SLC and EOL relationships.

Production allocation cannot contain a literal FA-5 ID list. It derives IDs from floor/area/device order and configured conventions, checks duplicates and capacity, and seals the allocation inputs. If exact address capacity or protocol evidence is unavailable, affected addresses and generation remain unresolved rather than receiving plausible numbers.

### 7.4 Deterministic circuit routing

Routing uses real imported walls, doors, rooms and permitted pathway evidence. The algorithm is deterministic and local; no external AI routing service is introduced. Route generation records source/target devices, circuit kind, ordered vertices, crossed geometry, length derivation, conductor inputs, EOL and assumptions.

NAC, SLC and P-Link/other applicable circuits use the reference's distinct visual styles and labels. Topology and load calculations include every route member, not just newly changed devices. Manually locked routes and unrelated existing design remain unchanged. A route that cannot resolve required geometry, capacity, compatibility or conductor/length inputs is shown as unresolved and cannot produce a passing calculation.

Reference route geometry is a test expectation only. Production code must not replay FA-5 polylines or route around hard-coded E104 obstacles.

### 7.5 Authoritative calculations and independent checks

Current, full-route load, capacity and radial voltage drop use the existing authoritative Decimal-backed engineering engine. Generated worksheet values and sheet annotations come from the same resolved inputs. Separate per-appliance, route subtotal, full-route, per-NAC and shared-supply meanings remain distinct.

Tests include independently hand-derived fixtures for the exact real configurations used by the generated FA-5 result. Expected current, loop resistance, load, drop, end voltage and margin are written independently of generator output. Arithmetic success does not prove compatibility, code compliance or professional adequacy.

Reopen deterministically recalculates from persisted exact inputs and identifies stale or missing evidence. No zero, Pass or old numeric result is substituted for unavailable evidence.

## 8. Exact symbols and company templates

### 8.1 Reference symbol registry

A versioned vector-symbol registry maps internal device semantics to the actual FA-5/FA-1 symbol geometry. Each entry contains:

- semantic device family and mounting;
- reference page/region and extraction/review provenance;
- vector paths, strokes/fills, text and orientation behavior;
- insertion anchor, bounds, scale and label clearances;
- circuit connection points and EOL treatment; and
- a content digest and visual-regression identity.

Studio uses these registry entries for the corresponding generated devices. Generic circles, letters or existing substitute icons are not acceptable where the reference has an exact symbol. Symbols are derived from the reference vector content where available; any manual reconstruction is explicitly recorded and visually compared rather than presented as byte-identical extraction.

The registry also defines the reference abbreviations, candela labels, ID/address placement, circuit dash/pattern styles, EOL marks, north/keyplan treatment and graphic scale. Monochrome legibility and print scaling remain mandatory.

### 8.2 Active company template

The active reusable company template supplies:

- company name and logo;
- title-block fields and authorized company contact/branding content;
- border, sheet size, revision area and layout;
- default notes and symbol/legend presentation; and
- project/sheet identifiers and status wording.

The acceptance template is **OnGuard Security Solutions** with the supplied logo. First Response branding must not appear. Logo aspect ratio is preserved, and the original logo bytes/digest are retained with the template evidence.

The template may reproduce the reference layout, but never the reference designer's personal identity, NICET credential or certification. Studio status wording must not falsely imply design review, AHJ approval or professional certification. No oversized PRELIMINARY watermark is introduced; unresolved status appears appropriately in metadata/title block and the separate issue/comparison views.

## 9. Vector-sheet generation and reference comparison

### 9.1 One shared sheet scene

Preview and PDF export use one deterministic sheet scene graph. The scene contains ordered vector layers for:

1. light-gray architectural background;
2. rooms, labels and required architectural identifiers;
3. NAC/SLC/other circuit paths and continuation labels;
4. exact fire-alarm symbols, IDs, addresses, settings and EOLs;
5. keyplan, north arrow and graphic scale;
6. border, title block, company branding and revisions; and
7. only those notes/legend elements applicable to this one-sheet output.

The output is a real scalable vector PDF at **30″ × 42″**, not a full-page raster screenshot. Text remains legible and searchable where source/font licensing and the PDF library permit. Curves, line widths, dashes and symbol anchors survive zoom and print. The sheet scale displayed in the title block must agree with the confirmed plan transform and output viewport.

The first test uses sheet identifier/title **FA-5 — 1st Floor Area-N Fire Alarm System Plan** through the test project/template configuration. Those strings are configurable template/project data, not hidden production defaults for unrelated uploads.

### 9.2 Reference target index

A test-only FA-5 target index is authored from the supplied reference independently of the generator. It records, where observable:

- device semantic/model, normalized plan location, mounting and candela/settings;
- ID, address and circuit membership;
- route topology, vertices and EOL/continuation relationships;
- symbol identity, rotation and associated label text;
- keyplan, scale, border, title and sheet geometry; and
- source region/provenance for each observation.

The target index is not imported into production catalog facts or used as generator input. Owner-project originals and identifying customer data remain ignored/uncommitted. Automated generalization tests use synthetic/sanitized fixtures; the exact owner-sample comparison runs only where the owner-supplied files are explicitly provided.

### 9.3 Difference report

The comparison aligns the imported E104 plan and FA-5 through recorded architectural landmarks and coordinate transforms. It reports both semantic and visual differences, including normalized location distances and route deviations. It distinguishes:

- exact match;
- intentional company/template difference;
- explainable source-plan/background difference;
- unresolved engineering or manufacturer evidence;
- reference observation not reproducible from available evidence; and
- implementation mismatch requiring correction.

There is no single cosmetic “looks close” score that can conceal missing devices or routes. Owner visual review remains required in addition to automated comparisons.

## 10. Persistence, atomic generation and recovery

### 10.1 Additive schema-1 records

Project schema remains **1**. New optional records preserve:

- original source identity/page and vector extraction/algorithm versions;
- detected geometry, evidence and confirmed/skipped room decisions;
- proposed and confirmed scale evidence;
- project/manufacturer/company-template choices;
- requirement and exact catalog citations;
- generated placement decisions, IDs/addresses and routes;
- calculation inputs, outputs, findings and currentness identities;
- sheet-scene/template/symbol versions and generated output identity; and
- the reference-comparison record where applicable.

Historical schema-1 projects load without migration or invented generation records. Existing M6/M7 decisions, selections, runs, archives and digests retain their original contracts. Exported backups carry the sealed evidence needed for later inspection and deterministic replay; a sealed replay is labelled as such, not fresh manufacturer/code validation.

### 10.2 Preview does not write

Upload analysis, scale proposals, room navigation, equipment browsing, ghost placement, calculations and sheet previews create no generated-design project revision. Existing explicit New Project/Save behavior remains unchanged. Before Generate, the original source and clean base must be saved through the existing project path so the server can independently reconstruct from durable input.

Cancel, Back, Skip and closing a preview do not write generated devices, decisions, routes or output. Skip records its state only if the resulting generation is explicitly saved; merely visiting Skip in a cancelled preview writes nothing.

### 10.3 One recoverable project commit

Generate uses a strict typed generation intent and the established M7 transaction/recovery pattern:

- stable client-generated acceptance ID and complete canonical intent digest;
- positive clean saved base revision and active edit authority;
- exact source/page/extraction and room/scale decision digests;
- exact code/catalog/configuration/company-template/symbol-registry pins;
- deterministic expected generated project and sheet-output identities; and
- one transactional project revision and audit result or no generated project change.

The server independently validates authorization, lease, base revision, source bytes, evidence and every deterministic derivation. It compares the complete candidate with its own reconstruction, allowing no unrelated edit, historical rewrite, missing/extra device or forged calculation/output. Preview-only candidate construction is never treated as committed state.

While Generate is pending, competing edits, Undo/Redo and other atomic actions are locked. A known pre-commit rejection preserves stored bytes and the local draft. A timeout/disconnect is **outcome unknown**, triggers no automatic second generation and requires acceptance-ID reconciliation. Committed work is recovered once without duplicate devices/routes/revisions; pending, retryable, absent and ambiguous states follow the existing same-identity rules.

The generated PDF bytes are stored with their SHA-256, committed scene/output digest, and generator/library versions. Reopen retains that exact output and can regenerate a comparison PDF from the committed scene. Regeneration must reproduce equivalent design content; any library-induced byte difference is explicitly distinguished from design drift, and no regeneration creates another project revision by itself.

## 11. Failure behavior, security and responsiveness

### 11.1 Scoped blocking and plain explanations

Missing or conflicting evidence blocks only the affected result where independence is real:

- missing scale blocks scaled placement/route lengths/calculations on that floor;
- a skipped or unknown room blocks that room's requirements and dependent devices/routes;
- a missing manufacturer rating blocks the affected configuration/load/calculation;
- missing exact compatibility blocks the affected pairing/placement/design acceptance; and
- an unresolved route member prevents a full-route Pass.

A whole-sheet “complete” or “ready” claim is blocked whenever unresolved scope affects that sheet. Studio may show independent arithmetic or a partial preview for diagnosis, clearly labelled, but unknown never becomes Pass and a partial subtotal never becomes a full-route result.

Errors identify the room/device/circuit and next action in ordinary language. Sanitized logs and rejection records omit credentials, original customer content, local paths and proprietary manual text.

### 11.2 Untrusted documents

PDF parsing, path extraction, logo handling and reference comparison treat all inputs as untrusted. Embedded instructions or text in a drawing never become application commands. External links, scripts, network retrieval and embedded file execution are not required and remain disabled for ordinary generation. Resource limits and cancellation prevent a malformed plan from indefinitely blocking the workspace.

### 11.3 Simple and fast implementation behavior

The wizard remembers the current room and basic choices while open, avoids repeated confirmations and does not require tracing or specialist setup. Vector parsing and generation run without blocking pointer/keyboard responsiveness, with visible stage/progress and safe cancellation.

Parsed vector data is cached by original-source/page digest and algorithm version. Back/Next reuses existing crops and geometry rather than reparsing the PDF. The implementation plan must set measured sample/synthetic performance budgets and test them on the actual application runtime; no unmeasured speed claim is acceptance evidence.

## 12. Errors and edge cases

The design explicitly covers:

- unreadable, encrypted, malformed, oversized, multi-page or non-vector PDF input;
- wrong page, changed source bytes, rotated/mirrored pages and inconsistent coordinate transforms;
- absent/conflicting exterior dimensions and title-scale disagreement;
- open/duplicate/overlapping rooms, unclear walls/openings and unbounded exterior regions;
- missing labels, multiple plausible room types, edited suggestions, Back/Next ordering and Skip;
- skipped rooms with independent routes/devices elsewhere versus dependent shared circuits;
- required ceiling/obstruction inputs absent without inventing defaults;
- absent exact reference models, unsupported configurations and no silent M7-equipment substitution;
- missing/conflicting/unchecked rating, coverage, mounting, protocol or compatibility evidence;
- duplicate IDs/addresses, exhausted capacity, duplicate devices and repeated Generate clicks;
- crossing unresolved rooms, unavailable route length/conductor inputs and unresolved unselected route members;
- missing logo/template, wrong aspect ratio, forbidden personal credentials and First Response residue;
- symbol/label collisions, clipping, wrong sheet size/scale and raster-only output;
- reference mismatches, alignment ambiguity and all differences remaining visible;
- Cancel/read-only/no-write paths, stale base, lost lease, denied role and malformed/forged intent;
- commit-then-lost-response, restart, identical retry and recovery without duplicate revision;
- save/reopen/Undo/Redo/archive/restore and sealed replay without current catalogs; and
- unchanged historical projects, decisions, runs and schema/version contracts.

## 13. Test strategy

No implementation begins until a separate test-first implementation plan is explicitly owner-approved. That plan must map each requirement to focused red-first tests and full regression verification.

### 13.1 Geometry, scale and room tests

Use small independently drawn synthetic vector PDFs plus the ignored owner sample to cover:

- path/text extraction, coordinate transforms and deterministic digests;
- closed rooms with doors/windows/closets, corridors/stairs and multiple room shapes;
- drafting variations, gaps, duplicates, overlaps and ambiguous regions;
- exterior dimension association, independent scale arithmetic, cross-checks and conflict blocks;
- label/feature-based room suggestions and their supporting evidence;
- one-room-per-page crop/highlight, editable type, Back/Next/Skip and no writes before Generate; and
- generalization on translated, scaled, rotated and differently labelled plans so E104-specific constants cannot pass.

### 13.2 Engineering and generation tests

Cover exact real catalog fixtures and separately labelled synthetic success fixtures for:

- reference-required models and no IPA/HS/P2RLED substitution;
- source revision/page evidence, complete configurations and exact compatibility;
- requirements-to-placement traceability for every generated device;
- deterministic positions, IDs/addresses, route topology and EOLs;
- independent current/load/drop/end/margin calculations and missing-input blocks;
- full-route membership and owner-allowance separation;
- stale-result invalidation after manufacturer/model/configuration/room/scale changes; and
- historical M6/M7 replay and schema-1 compatibility.

At least one synthetic plan must have known coordinates, room types, device expectations and routes authored independently before implementation. Another must differ sufficiently to prove that no E104/FA-5 coordinate, ID or polyline table is embedded in production code.

### 13.3 Sheet and comparison tests

Verify:

- exact registry symbol geometry/anchors/rotations and no generic substitutions;
- NAC/SLC/other line styles, labels, EOLs, keyplan, north and graphic scale;
- actual 30″ × 42″ vector PDF output, searchable text where supported and zoom/print fidelity;
- OnGuard name/logo and no First Response or copied reference-designer credential;
- configurable FA-5 title/identifier without leaking them to unrelated projects;
- independently authored FA-5 target comparisons with every semantic/location/route/visual difference listed; and
- preview/export agreement and deterministic regeneration/reopen behavior.

Pixel or vector comparison cannot be the sole engineering assertion. Device semantics, evidence, locations, routes and calculations are checked independently.

### 13.4 Real Chromium and server workflows

Use real Chromium and isolated synthetic profiles to demonstrate:

1. upload/basic questions/scale confirmation with no separate tracing or calibration exercise;
2. one-room-per-page review with exact crop/highlight and Back/Next/Skip behavior;
3. one Generate action, actionable findings and no specialist accept chain;
4. exact real-evidence blocks and synthetic successful end-to-end generation kept distinct;
5. generated sheet/FA-5 comparison and complete difference report when owner samples are supplied;
6. branded vector PDF export;
7. save/close/reopen with identical settings/results and no duplicate generation;
8. Cancel/read-only/pre-commit failure byte stability and no preview writes;
9. pending locks, commit/dropped-response reconciliation and restart recovery without duplication; and
10. archive/restore/offline sealed replay and historical-project compatibility.

### 13.5 Complete verification and separate approval

For the implementation candidate, run TypeScript, production build/assets, all Node tests, all Chromium scenarios with zero skips, status/repository/diff checks, hosted Windows verification on the exact candidate, fresh-clone recovery, and separate interrupted/disconnected recovery exercises. Record actual totals, failures, warnings and environment limits.

Owner interactive acceptance is required. Independent software/security review occurs once on the release candidate under ADR 006, not at this milestone merge. Qualified professional review, office/field acceptance, merge approval, release and installation remain separate. A passing software test is not engineering approval.

## 14. Owner acceptance demonstration

The owner checklist contains exactly five primary steps:

1. **Upload/answer:** select E104, choose New Construction and building use, choose panel/notification manufacturers, confirm OnGuard branding, and confirm the automatically detected exterior dimension/scale on the same basic page.
2. **Room review:** see each detected room on its own cropped/highlighted page; confirm or edit its type with Next, move with Back, and demonstrate that Skip leaves the room unresolved without invented requirements.
3. **Generate/compare:** click Generate once; inspect the resulting devices, settings, IDs, circuits, routes and actionable issues; compare with PDF page 5 / FA-5 and review every listed difference.
4. **Export:** open the generated 30″ × 42″ vector PDF and verify the reference symbols/layout, OnGuard Security Solutions logo/name, and absence of First Response or copied personal credentials.
5. **Save/reopen:** save, close and reopen; verify original plan, scale, room decisions, equipment/settings/citations, IDs/addresses/routes, calculations, generated sheet and comparison results persist without duplication.

A checklist item is accepted only from the owner's observed result. Automated tests support but do not mark owner acceptance complete.

## 15. Implementation-complete criteria

Version 0.11.0 is implementation-complete for this first cycle only when all are observed:

1. E104 produces one FA-5-style sheet through the approved five-step workflow without room tracing or a separate manual scale-calibration exercise.
2. Geometry, exterior scale, room suggestions and requirement decisions are deterministic, evidence-bearing and user-confirmed where required; skipped/unknown inputs never gain invented results.
3. Actual reference-needed equipment is represented by exact installed source-backed models or actionable blocks; no M7 model substitution, copied reference rating or unsupported pairing occurs.
4. Generation derives requirements, placement, IDs/addresses, routes and authoritative calculations from the uploaded plan, not production E104/FA-5 fixtures.
5. Output uses the reference vector symbols, labels, circuit styles, EOLs, keyplan, scale presentation, border and 30″ × 42″ layout, with all FA-5 differences reported.
6. OnGuard branding comes from the active company template; First Response and the reference designer's personal credentials are absent.
7. Preview writes no generated design; eligible Generate commits atomically; rejection, cancellation, interruption and lost responses preserve/recover exactly one correct result without duplication.
8. Save/reopen/export/archive reproduce the persisted geometry, decisions, settings, citations, routes, calculations and sheet without historical migration or stale Pass results.
9. Synthetic generalization tests, independent engineering arithmetic, exact owner-sample comparison, real Chromium workflows, complete local/hosted verification and recovery evidence pass or have every remaining limitation explicitly unresolved.
10. The owner completes the five-step acceptance checklist. Merge, release, installation, professional approval and the single release-candidate software/security review remain separate decisions.

The owner explicitly approved this written specification on December 20, 2026 with **“approved.”** That approval permits preparation of a separate implementation plan only. It does not approve that plan, authorize implementation or satisfy any criterion above.

## 16. Later expansion to the complete package

The architecture must not prevent the final whole-project workflow, but the first implementation does not generate all 18 pages. A later separately specified cycle can reuse the same source/evidence/design/scene contracts to add:

- all floors and areas, with cross-floor identity and coordination;
- cover/code basis, legend/notes and overall plan;
- riser, wiring diagrams, sequence and input/output matrix;
- device schedules, calculations, material takeoff and revision records;
- coordinated sheet numbering and cross-references; and
- package-level validation, comparison and export.

No first-cycle function may assume that E104 is the only possible input or that FA-5 coordinates/IDs/routes are universal. Conversely, the first-cycle acceptance must not be delayed by building unrequested remaining pages.

## 17. Explicit non-goals for this first cycle

This cycle does not include:

- hard-coded or prerecorded E104/FA-5 production output;
- generic replacement symbols or silent equipment substitution;
- copying the reference designer's name, credential or certification;
- external AI vision/AI routing, scanned-plan automatic geometry or live web research during generation;
- ceiling-height/slope questions in the E104 wizard, or deletion of future requirements that need them;
- generation of the complete 18-page package, multi-floor riser/package coordination or server/API roadmap work;
- existing-system/remodel workflow expansion, photo capture or post-release wish-list work;
- a project database migration, real customer data committed to Git, or production catalog publication without existing evidence gates;
- engineering/AHJ approval, real-equipment enablement beyond checked evidence, release, merge, local installation or professional attestation; and
- closure of M7 owner acceptance or any release gate merely because this design is approved.

## 18. Design-checkpoint baseline

The distinct `dev/0.11.0-incomplete` branch and isolated `artifacts/worktrees/plan-intake-0.11.0` worktree were created at verified M7 head `348e6ce85c4032b5e609ca55e2085b648e3c6538`, tree `3451e8a2bc1ffce261ccf5bb89eafb59fca3cec8`. No preexisting local or remote 0.11.0 branch was found. M7 draft PR #14 remains separate, open and unmerged; final hosted push/PR verification was green on that exact head, while owner acceptance remains Pending.

Clean dependency installation added 83 packages with zero vulnerabilities. The required pre-edit `npm run verify` passed TypeScript and production build/assets, then its Node stage stopped making progress after two account-test failures and was stopped after several minutes; Chromium did not start. The baseline is therefore **incomplete, not green**, and no final Node totals are inferred from the partial output. The preserved partial log is `artifacts/diagnostics/plan-automation-0.11.0-baseline-incomplete.log`.

Those observations do not invalidate the previously recorded green hosted M7 head, but they are not replaced by it. This checkpoint changes the specification, application version metadata and continuity documentation only. No production or test implementation is included.
