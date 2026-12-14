# Milestone 3 Source-First Catalog, Rules and Electrical Design

**Date:** December 13, 2026\
**Application:** 0.4.0\
**Branch:** `dev/0.4.0-incomplete`\
**Specification:** 0.1.0\
**Project schema:** 1
**Status:** Written specification owner approved; implementation plan awaiting owner review

## 1. Purpose and approved direction

Build the first Milestone 3 vertical slice around authoritative sources, explicit uncertainty and reproducible project inputs. Studio must be able to say exactly which document, revision and location supports every enabled equipment fact, preserve the evidence used by a project, and calculate a bounded set of electrical checks without turning unknown information into a passing result.

The owner approved the **source-first** approach. This specification covers the first M3 vertical slice only. It does not declare all M3 requirements complete, does not reduce the production-release manufacturer coverage, and does not authorize implementation before the written specification and subsequent implementation plan are separately approved.

No SQLite migration of the existing project store is authorized. Application `0.4.0`, source specification `0.1.0`, project schema `1`, catalog-package revisions and rule-package revisions remain independent version streams.

## 2. Existing constraints and architecture

The current application already provides:

- strict Zod project-schema-1 validation in `shared/design.ts`;
- a manual worksheet, optional device loads and route circuit inputs;
- Decimal-based battery, capacity and limited radial-NAC calculations in `shared/electrical.ts`;
- manual calculation UI in `src/Calculations.tsx`;
- authenticated same-origin APIs, project grants, editor leases and audit history;
- immutable project revisions, retained original project-source bytes and encrypted whole-project archives; and
- standalone and private office deployments using the same project API.

There are no catalog or versioned rule-package modules yet. M3 will add them without replacing the manual worksheet or silently changing an existing project.

### Proposed module boundaries

- `shared/catalog.ts`: source, fact, equipment, compatibility, package, revision, pin and snapshot contracts.
- `shared/rules.ts`: rule-package contracts, applicability, five outcome values, evaluation findings and review attestations.
- `shared/electrical.ts`: pure typed electrical operations and worksheet orchestration; Decimal-boundary behavior remains deterministic.
- `server/catalog.ts`: transactional catalog storage, source attachments, package publication, corrections, impact comparison, rollback and audit.
- `server/api.ts`: authenticated versioned catalog/rule endpoints and authorized project-pin upgrades.
- `src/Catalog.tsx`: research, verification, correction and revision-comparison UI.
- `src/Calculations.tsx`: preserved manual worksheet plus explicit selection of catalog-derived inputs and traceable results.

A separate catalog store named `studio.catalog.sqlite` may sit beside the existing profile stores, with its own catalog storage schema and integrity checks. It must not add tables to or change `PRAGMA user_version` of the existing `studio.sqlite` project store. The implementation plan must specify transactional initialization, backup, corruption handling and interrupted-write recovery before this store is added.

## 3. Goals

1. Separate versioned equipment catalogs from versioned calculation/rule packages.
2. Retain fact-level provenance, verification status and source attachments.
3. Enable only exact, documented equipment compatibility; never infer it from brand, protocol or similar model names.
4. Provide administrator correction, review, audit and rollback workflows through immutable revisions.
5. Pin each project to exact package IDs, revisions and digests and retain selected evidence in schema-1 project archives.
6. Stage updates and show their project impact before an authorized user changes a project's pins.
7. Keep existing projects, manual calculations and cached derived facts usable offline.
8. Extract pure typed electrical functions with explicit missing values, units, formulas and independent expected results.
9. Implement the five rule outcomes without substantive unsupported NFPA claims.
10. Keep independent engineering, security, office-workstation and release approval gates open.

## 4. Non-goals and deferred scope

This vertical slice does not implement:

- automatic device placement, circuit assignment, topology generation or AI routing;
- distributed-load NAC voltage-drop analysis, conductor selection, cable classification, pathway-fill calculations or automatic wire takeoff;
- voice-evacuation, network, survivability, audibility, intelligibility or strobe-coverage claims;
- generalized mixed-vendor compatibility, protocol equivalence or compatibility inferred from a family name;
- substantive NFPA Pass/Fail rules before lawful source access, project-date applicability and professionally reviewed mappings exist;
- AHJ discovery, recall monitoring, unattended replacement of source revisions or automatic project upgrades;
- a complete production manufacturer library; or
- a merge, production release, engineering approval or owner-PC installation.

Other Potter IPA/AFC models, other Fire-Lite and Silent Knight families, and every other target in FAS-136 through FAS-154 remain visible coverage gaps. They are not removed from scope and must not be represented as verified, unavailable or incompatible merely because this slice does not enable them.

## 5. Source and evidence model

### 5.1 Source documents

A `SourceDocument` contains:

- stable source ID and owning catalog package ID;
- publisher/manufacturer, document title and exact document number;
- document revision, publication/effective dates when stated, and optional ECN;
- official landing-page and download URLs when known;
- region and product applicability when stated;
- original-byte SHA-256, media type, byte count and attachment ID when an attachment exists;
- retrieval date, retrieval method and lawful-cache basis;
- currentness check date and currentness status; and
- verification state and reviewer/audit references.

A URL is a locator, not proof of currentness. A document number mentioned by another manual is a research lead, not evidence that the referenced revision is current. A third-party copy cannot become engineering authority merely because its bytes match an unofficial mirror.

Original PDFs are cached only when lawful. Licensed standards, credentials, confidential customer documents and access-controlled content are never committed to Git. If original bytes cannot be retained, Studio may retain permissible derived facts, document metadata, digest and pinpoint locators, while clearly reporting that the original is unavailable offline.

Uploaded documents and downloaded pages are untrusted input. Their text cannot execute instructions, elevate permissions, bypass validation or directly publish facts.

### 5.2 Source locators and facts

Every engineering fact has its own `Fact` record rather than inheriting a blanket “verified” flag from its model. A fact contains:

- stable fact ID, subject ID and typed field path;
- decimal-string or integer value, explicit unit, mode and setting conditions;
- source document ID and immutable source revision/digest;
- pinpoint locator: page label and PDF page index when available, plus section, table, figure, row/column or note identifier as applicable;
- exact supporting excerpt only when retention is lawful;
- applicability limits, exceptions and unresolved questions;
- extraction method: manual transcription, structured extraction or user entry;
- verification state, verifier identity, verification timestamp and review note; and
- supersedes/superseded-by links for correction history.

Structured extraction creates an Unverified draft. A human must compare the value, unit, conditions and pinpoint with the source before Source checked. Editing any value, unit, condition or pinpoint invalidates prior verification and returns that fact to Unverified. A later professional attestation applies only to the exact immutable fact revision it names.

Required facts without a value are null, never zero. Numeric zero is accepted only when the source or user explicitly establishes zero. Unknown negative values, impossible units and non-finite numbers are rejected at the contract boundary.

### 5.3 Verification states

The only record/fact verification states are:

- **Incomplete:** required identity, value, unit, condition, source or pinpoint is missing.
- **Unverified:** a complete draft exists but has not passed the required human source comparison.
- **Source checked:** the required facts have been compared with exact identified sources; no professional approval is implied.
- **Conflicting:** applicable sources or fact revisions disagree, or applicability cannot be reconciled.
- **Engineering reviewed:** a qualified reviewer has attested to the exact immutable revision and scope. This is not a universal engineer stamp or AHJ approval.

For a model or package summary, derive display status with this precedence:

1. **Conflicting** if any required applicable conflict is unresolved.
2. **Incomplete** if any required fact or source pinpoint is absent.
3. **Unverified** if all required material exists but any required fact lacks source checking.
4. **Engineering reviewed** only when all required facts are Source checked or Engineering reviewed and a valid review covers this exact revision.
5. **Source checked** when every required fact is source checked and no engineering attestation covers the revision.

Conflicts and missing information are never hidden by a previous review. “Source checked” must never be relabelled “approved,” “listed,” “compatible” or “code compliant” unless the specific source and review actually support that narrower claim.

## 6. Equipment and compatibility contracts

### 6.1 Equipment records

A manufacturer-agnostic `EquipmentModel` supports panels, notification appliances, initiating devices, modules, power supplies and accessories without hard-coded vendor logic. It includes:

- exact manufacturer, family, model and device class;
- lifecycle/region status with source and last-checked date;
- applicable hardware, firmware and manual revisions;
- listing/approval facts with their exact scope;
- typed electrical facts by operating mode and setting;
- address, circuit, battery/charger and supply capacities where applicable;
- conductor, topology, resistance, capacitance, mounting and environmental constraints where documented;
- source/fact references and overall verification status; and
- custom-record origin and correction history.

Family membership is organizational only. It never supplies a missing fact to a model.

### 6.2 Compatibility assertions

A `CompatibilityAssertion` names the exact equipment model revisions and roles in the combination, such as panel/NAC appliance, panel/module or device/base. It records circuit type, allowed operating modes, required modules or end-of-line components, setting conditions, explicit count/current limits, document facts and verification status.

Only a source that expressly covers the exact combination and conditions can support an enabled compatibility assertion. The following are insufficient:

- shared manufacturer or corporate ownership;
- shared protocol name, voltage or connector;
- similar model names or membership in the same family;
- an entry for a different panel, appliance, base or firmware revision; or
- silence in a compatibility document.

No matching assertion means **unknown**, not compatible and not automatically incompatible. A documented prohibition produces a Fail only for the exact covered combination and conditions. Conflicting assertions block a compatible conclusion and require professional review.

Manual model selection is respected. Studio may validate and explain the selection but cannot silently replace it. Mixed-vendor selection remains unavailable as compatible until its exact evidence passes the same gate.

## 7. Candidate source gates and initial coverage

The first implementation includes four owner-prioritized panel candidates—**Potter IPA-4000**, Potter PFC-4064, Fire-Lite ES-200X and Silent Knight 6700—and one exact notification-appliance candidate, **Potter HS-24WR**. It also includes one exact source-checked panel/NAC-appliance compatibility assertion, with **IPA-4000 + HS-24WR** as the preferred candidate pairing. Every model and the pairing may become selectable only after their applicable source gates pass. Research leads and source-matrix entries are not selectable equipment records, and naming the pairing here is not a compatibility claim.

### 7.1 Gates

- **G0 — Research lead:** a model or document identifier is recorded, with no engineering claim.
- **G1 — Exact identity:** an authoritative exact-model source establishes manufacturer, model, document identity/revision and applicability. Before G1, no catalog record is published.
- **G2 — Capability evidence:** every fact required for the intended selectable capability has a value, unit/conditions, exact source pinpoint and human Source checked state. Before G2, the record may exist only as an Incomplete/Unverified administrative draft, not as a verified selection.
- **G3 — Compatibility:** each offered device/panel combination has its own exact source-checked assertion. Panel verification never implies device compatibility.
- **G4 — Engineering review:** optional for marking an immutable revision Engineering reviewed; mandatory wherever the applicable rule or release gate requires it. Software tests cannot satisfy it.

Missing companion documents limit only the capabilities they support. For example, a verified panel identity need not disappear because an SLC wiring manual is missing, but address/topology capabilities remain incomplete and cannot produce a passing result.

### 7.2 Design-research source matrix

The following are document leads found during design research, not validated catalog entries. Implementation must recheck exact revision, currentness, applicability and lawful access before recording verified facts.

**December 14 research note.** The [source checklist, §§2 and 4.2](../plans/2026-12-13-milestone-3-source-checklist.md) records later observations of 5403592 Rev Q and 5403638 Rev F. The original leads below preserve the design history. Use the checklist to reconcile revisions and resolve both exact model references before G3.

| Target | Primary document lead | Companion/evidence lead | Current design status |
| --- | --- | --- | --- |
| Potter IPA-4000 | Official product page `https://www.pottersignal.com/ipa-fire-alarm/fire-control-panels/fire-control-panel-ipa-4000`; datasheet `8830102-K`, `08/26`, `https://www.pottersignal.com/product/datasheet/8830102-K-IPA-4000_DATASHEET.pdf`; current installation/programming manual linked from the official IPA resources must be identified and lawfully obtained | NAC Compatibility Document `5403592`, Rev L, `2/22`, `https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf`; verify currentness, exact IPA panel column and each intended capability; SLC and listing companions remain required for those capabilities | **Owner-requested first-slice candidate**; document leads only, with no capacity, current or compatibility fact enabled |
| Potter AFC Series | No exact-model authoritative document set has been validated in this design | Identify exact AFC models and applicable official manuals and compatibility/listing documents | Explicit production-coverage research target; no AFC model or engineering fact is enabled |
| Potter PFC-4064 | Installation, Operations & Programming Manual `5403638`, Rev E, `1/22`, `https://www.pottersignal.com/product/manual/5403638_PFC-4064.pdf` | NAC Compatibility Document `5403592`, Rev L, `2/22`, official URL recorded in the IPA-4000 row; currentness and exact applicability still require verification | First-slice candidate; no capacity or compatibility fact enabled |
| Potter HS-24WR | S-24/HS-24 datasheet `8830054`, `https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf`, identifying exact orderable model HS-24WR and part number `4890030`; official installation manual `https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf` | NAC Compatibility Document `5403592`, Rev L, `2/22`; verify exact appliance row, IPA panel column, candela/horn settings, synchronization conditions, current table and other applicable notes | **Owner-approved first-slice NAC candidate and preferred IPA-4000 pairing**; no electrical or compatibility fact enabled |
| Fire-Lite ES-200X | Series Manual `LS10131-000FL-E`, Rev F, `5/23/2022`, ECN `00009520`, `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/installation-guides/ba-fire-ES-200X-Manual-LS10131-000FL-E-F.pdf` | Device Compatibility Document `15384`, Rev BR, `1/25/2022`, ECN `151532`, `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/device-compatibility-manuals/hbt-fire-15384-BR.pdf`; current official SLC Wiring Manual `51309` unresolved | Manual leads identified; each intended capability remains gated |
| Fire-Lite ES-200XP | Supplement `LS10387-000FL-E`, Rev B, `4/21/2025` | Must be evaluated separately from ES-200X | Separate applicability case; must not silently alter ES-200X facts |
| Silent Knight 6700 | Manual `LS10148-001SK-E`, Rev F, `8/29/2022`, ECN `00021453`, `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/installation-guides/Hbt-Fire-Hbt-Fire-Ls10148-001sk-E-F-6700.pdf` | Device Compatibility Document `LS10167-004SK-E` and SLC Wiring Manual `LS10179-000SK-E`; official current files unresolved | Companion evidence and region-specific lifecycle remain unresolved |

Official Potter and Honeywell product/document pages are preferred for currentness checks. An earlier guessed `5403592` PDF URL returned 404; subsequent research located the official Rev L document URL recorded above. Availability of that official file does not by itself prove that L is current, and another manual's reference to `5403592-C` remains an unverified historical reference rather than a currentness claim. US and GB Silent Knight product-page availability statements conflict; region-specific lifecycle must remain unresolved rather than inferred.

### 7.3 Coverage matrix

The catalog UI must show all prioritized and deferred research targets, their exact enabled models, verified capabilities, missing documents, conflicts and validation status. Empty coverage is an explicit gap, not a deleted requirement or a made-up placeholder model.

The specification and eventual in-app coverage view must include at least the following rows. “Research gap” means that exact models and authoritative evidence still need validation; it does not mean the family is discontinued, excluded or incompatible.

| Manufacturer | Required panel/system families | First-slice position | Production-coverage status |
| --- | --- | --- | --- |
| Potter | **IPA Series**, **AFC Series**, **PFC Series** | **IPA-4000** and PFC-4064 are source-gated panel candidates; HS-24WR is the source-gated NAC candidate and preferred IPA pairing; AFC remains an explicit research target | Other IPA/AFC models remain research gaps; no candidate is enabled until its gates pass |
| Fire-Lite | ES, MS | ES-200X is a source-gated candidate; ES-200XP is a separate applicability case | MS and other exact models remain research gaps |
| Silent Knight | 6000 series | 6700 is a source-gated candidate | Other exact models and unresolved regional lifecycle remain research gaps |
| NOTIFIER | INSPIRE, ONYX | No implementation candidate in this slice | Research gaps; not removed from scope |
| Edwards | EST4, EST3, iO | No implementation candidate in this slice | Research gaps; not removed from scope |
| Simplex | 4007ES, 4010ES, 4100ES | No implementation candidate in this slice | Research gaps; not removed from scope |
| Siemens | Cerberus PRO, Desigo Fire Safety | No implementation candidate in this slice | Research gaps; not removed from scope |
| Bosch | FPA, FPD | No implementation candidate in this slice | Research gaps; not removed from scope |
| Mircom | FX, FleX-Net | No implementation candidate in this slice | Research gaps; not removed from scope |
| Kidde | VS series | No implementation candidate in this slice | Research gaps; not removed from scope |
| Fike | CyberCat | No implementation candidate in this slice | Research gaps; not removed from scope |
| Hochiki | FireNET | No implementation candidate in this slice | Research gaps; not removed from scope |
| Gamewell-FCI | E3, S3 | No implementation candidate in this slice | Research gaps; not removed from scope |
| Honeywell | Farenhyt | No implementation candidate in this slice | Research gaps; not removed from scope |

Notification, detection, accessories, power and communications coverage must separately list **System Sensor, Eaton Wheelock, Gentex, Potter, Space Age Electronics, Altronix, DMP, AES, Telguard, Napco StarLink and Honeywell CLSS**. Their exact product categories, models, listed applications and evidence remain research gaps until validated. A panel-family row never substitutes for these device and accessory rows.

The implementation plan's source checklist must carry these rows forward with owner-visible status, exact document leads, missing evidence, reviewer and last-checked date. No later cleanup may drop a row merely because it is not part of the first vertical slice.

### 7.4 First-slice NAC appliance and pairing

The first slice includes **Potter HS-24WR** so the source → exact appliance → exact panel compatibility → electrical calculation path can be exercised with a real, independently checked candidate rather than only synthetic fixtures. The preferred compatibility pair is **IPA-4000 + HS-24WR**. This is a research and acceptance target, not a declaration that the pair is compatible.

Before either the appliance or pair is enabled, the source checklist must verify:

- exact HS-24WR identity, orderable part number, manual and datasheet revisions;
- alarm current by candela, horn tone and applicable filtered-DC/FWR and voltage conditions, without silently choosing a favorable setting;
- synchronization, audible/visual operating modes and any separate-circuit or setting restrictions;
- the exact IPA-4000 panel/circuit role, compatibility-document column, manufacturer heading and appliance row with explicit evidence covering the HS-24WR suffix and device class;
- device-count/current limits and all table notes, exceptions and required modules or end-of-line conditions; and
- an independent reviewer's source pinpoints and approval status for the recorded facts.

If the preferred pairing cannot be source checked, it remains Conflicting, Incomplete or Unverified as appropriate and cannot be offered as compatible. The implementation plan may propose another exact pairing only through the same evidence gate and must report the substitution to the owner rather than silently changing scope. Failure to establish any exact pairing leaves the end-to-end NAC compatibility acceptance gate open.

Additional horn/strobe and other notification-appliance models are follow-on M3 catalog work, not M4 device-placement work. The first slice does not claim broad NAC-device coverage, audible/visible coverage, synchronization validation beyond the exact documented conditions, distributed-load analysis or automatic appliance placement. The manual NAC worksheet remains available with explicit unknowns.

## 8. Immutable packages, corrections and rollback

### 8.1 Package identity and digests

`CatalogPackage` and `RulePackage` have independent IDs and monotonically increasing immutable revisions. A published package includes a SHA-256 digest of its canonical content. The implementation will use RFC 8785 JSON Canonicalization Scheme, UTF-8 bytes and a digest field excluded from its own hash. Decimal values are strings, so digest and calculation behavior do not depend on JavaScript floating-point serialization.

Package IDs, revision numbers, content digests, source-original digests and application versions are different identifiers. A package import with the same ID/revision but a different digest is rejected as conflicting, not overwritten.

A draft is mutable only through the administrator editor workflow. Publication freezes its content. Corrections create a new revision with an audit reason and source references; no published fact is edited in place.

### 8.2 Administrator workflow

Only an administrator may create, import, correct, publish, review or rollback global catalog/rule packages. The workflow provides:

1. source attachment or lawful source reference;
2. draft facts and validation findings;
3. human source comparison and per-fact verification;
4. staged package comparison against the prior revision;
5. publication with immutable digest and audit entry; and
6. optional qualified-review attestation naming exact revision and scope.

Rollback creates a new revision whose content is copied from an identified earlier revision, with `rollbackOf` and an audit reason. It never deletes later history or repoints an existing project. Projects using affected revisions appear in the impact report and retain their pins until separately upgraded.

Custom equipment follows the same gates. Copying a source-checked record does not copy its verification attestation if any identifying or engineering field changes. A custom record without exact evidence remains Unverified and cannot be treated as listed or compatible.

## 9. Project pinning, snapshots and staged upgrades

### 9.1 Optional schema-1 project extension

Add one optional strict `engineering` object to project schema 1. Existing projects remain valid without it, and no existing project-store migration is required.

The object contains:

- `catalogPackages`: exact package ID, immutable revision and content digest pins;
- `rulePackages`: exact package ID, immutable revision and content digest pins;
- `selections`: user-selected equipment snapshots and their source/compatibility snapshots; and
- `calculationRuns`: immutable calculation inputs, formula/rule snapshots, outputs, findings and review references.

A selected-model snapshot includes the exact model revision and all facts needed for the selected use, plus source metadata and pinpoints. A calculation run includes the exact rule definitions needed to reproduce its result. It does not depend on whichever catalog revision happens to be installed later.

Project JSON therefore carries the selected evidence into the existing encrypted whole-project archive/restore path. Original manufacturer PDFs need not be duplicated into every project; their metadata, digests, fact snapshots and lawful supporting evidence are retained. The UI must distinguish “derived evidence available” from “original document cached.”

### 9.2 Restore without the global catalog

A restored project must open and reproduce its saved calculations from its snapshots even when the corresponding global package or original PDF is absent. The snapshots are read-only historical inputs. Upgrading or adding different catalog selections requires the relevant package to be present or explicitly imported and validated.

Snapshot parse/digest failure produces a visible integrity finding and prevents affected calculations from passing. It does not silently fall back to current catalog values.

### 9.3 Impact comparison and upgrade

An available newer package never modifies a project automatically. Studio stages a comparison showing:

- old/new package IDs, revisions and digests;
- added, removed and changed models, facts, sources and compatibility assertions;
- selected equipment and calculations affected in the current project;
- new, resolved and changed findings;
- invalidated professional-review attestations; and
- unavailable originals or unresolved conflicts that limit comparison.

An authorized project Manager or administrator with the active editor lease must explicitly accept the upgrade. The operation transactionally changes the pins, snapshots and affected saved calculations as a new project revision with Undo/history and audit evidence. Cancel leaves every byte of the prior project revision unchanged. A failed comparison or validation blocks the upgrade rather than partially applying it.

Global rollback and project upgrade are separate decisions. Restoring an older application or catalog cannot silently downgrade an incompatible project.

## 10. Rule-package model and outcomes

### 10.1 Rule definitions

A versioned rule definition contains:

- stable rule ID, package ID/revision/digest and title;
- rule kind: manufacturer constraint, adopted-code rule or Studio design policy;
- jurisdiction, adopted edition, amendments and effective-date applicability where relevant;
- typed required inputs with units and source/fact references;
- applicability expression, exceptions and unresolved-review conditions;
- deterministic calculation expression or named typed operation;
- pass/fail threshold and comparison direction;
- explanation, source pinpoints and formula/policy basis; and
- required professional-review level and verification status.

Manufacturer limits, adopted-code requirements and Studio's 10% expansion-reserve policy are separate rules and separate findings. Studio policy is never described as a statutory or manufacturer requirement. Stricter applicable constraints are evaluated independently; one reserve cannot silently satisfy another.

### 10.2 Five outcomes

Every evaluated rule resolves to exactly one of:

- **Pass:** applicability is resolved, every required input is sufficient and source checked as required, no exception is unresolved, the deterministic predicate passes, and no mandatory review remains.
- **Fail:** the rule applies and sufficient evidence establishes a violated predicate or documented prohibition.
- **Not Applicable:** resolved applicability proves the rule does not apply, with the basis retained.
- **Insufficient Information:** the rule applies but required values, units, sources, assignments or geometry are missing.
- **Requires Professional Review:** applicability, exceptions, source conflicts or mandated professional judgment remain unresolved, or the otherwise-complete design requires review before a passing readiness claim.

Unknown never becomes Pass. Missing numeric input is not zero. Unresolved applicability or exceptions produce Requires Professional Review rather than Not Applicable or Pass. A known failure remains Fail even if other information is missing. Conflicting evidence cannot produce Pass.

Results also retain individual rule outcomes and counts; an overall badge must not hide Fail, Insufficient Information or Requires Professional Review findings behind a single summary. Readiness/AHJ submission remains blocked by critical unresolved findings under the existing scope.

### 10.3 Initial packages

The first rule package may contain deterministic electrical operations and Studio's explicitly labelled 10% policy. It may evaluate source-checked manufacturer constraints when exact facts are available.

No substantive NFPA Pass/Fail rule is enabled in this slice. The code-profile contract may record jurisdiction, project date, adopted edition, amendments, effective dates and evidence, but an unresolved Indiana edition or lawful standard access produces an explicit gap/review finding, not a fabricated code rule.

Indiana research starts with `675 IAC 28-1-28` at `https://iar.iga.in.gov/code/2026/675/28`. The project-date adopted edition, amendments, exceptions, lawful standard text and professional mapping must all be established before any such rule is enabled. The latest national edition is not assumed to apply.

## 11. Bounded electrical engine

### 11.1 Typed Decimal boundary

Extract pure functions that accept validated decimal strings and integer counts, use `Decimal` for arithmetic and return canonical decimal strings plus structured missing/invalid findings. Presentation rounding is separate and never feeds a later calculation or threshold comparison. No intermediate rounding is permitted.

Functions must not coerce null/undefined/empty input to zero, silently substitute a default rating, or mix manual and catalog values. Explicit numeric zero remains valid where physically meaningful. The existing saved project numbers may be converted once at the validated adapter boundary to canonical decimal strings; the pure engine itself does not use binary floating-point arithmetic for thresholds.

Each result retains input values, units, formula ID, package revision, source facts, manual overrides and assumptions. Identical versioned inputs produce identical outputs in standalone and office modes.

### 11.2 Initial calculations

The slice retains and formalizes only:

1. **Battery capacity:** standby current × standby hours, alarm current × alarm minutes/60, sum, manufacturer adjustment factor when entered, then Studio's separate 10% reserve. Current units and mA-to-A conversion are explicit. Selected battery and listed charger/battery maxima are checked separately.
2. **Continuous capacity:** usable capacity is 90% of the otherwise permissible limit; used, limit, reserve, usable and remaining are reported with units.
3. **Discrete capacity:** reserve is `ceil(10% × limit)` units and usable is `limit − reserve`; address counts remain integers.
4. **Limited radial NAC voltage drop:** confirmed one-way route length plus entered one-way extra length, two-conductor loop resistance from entered ohms/1000 ft, lumped end-of-line current, voltage drop, end voltage and margin to the entered minimum. The existing formula `loopOhms = installedFeet × ohmsPer1000Ft / 500` represents the two-conductor loop; `dropV = loopOhms × loadmA / 1000`.

The radial-NAC model requires a user-confirmed radial circuit, one calibrated continuous length, explicit extra length, conductor resistance, source voltage, minimum end voltage and resolved device assignments. It does not model distributed appliance loads, branches, Class A/SLC topology, conductor temperature, capacitance, sync behavior or wire selection. Unsupported conditions produce Insufficient Information or Requires Professional Review, not an approximate passing value.

### 11.3 Manual and catalog-derived inputs

The existing manual worksheet remains available without a catalog. Manual entries retain their own source/revision field and are not presented as manufacturer verified merely because a catalog is installed.

Catalog-derived values enter a worksheet only through an explicit per-value or per-group action showing model revision, source, settings and affected inputs. Studio records the selection snapshot and manual override separately. Later catalog updates never change those entries until the staged project-upgrade workflow is accepted. Missing catalog facts remain blank findings; they never overwrite a manual value or silently combine two models' values.

The UI must show when a calculation is manual, catalog-derived, mixed by explicit user action, stale after an input edit, or blocked by a conflict. No automatic “best” panel or appliance selection is included.

## 12. Offline, failure and security behavior

- Core project editing, manual calculations and saved snapshot calculations work with networking disabled and no AI provider.
- Cached derived facts remain available when original source documents are absent, with an explicit evidence limitation.
- Missing or stale catalog data limits affected selections and checks; it does not make the application unavailable.
- Online research/update failure never deletes a working package or changes a project pin. The last successful check and failure reason are visible without implying the cached revision is current.
- Catalog writes are transactional. Interrupted initialization, attachment writes and publication leave either the prior valid state or a recoverable draft, never a partially published package.
- Existing same-origin, content-type, session, CSRF/origin, rate-limit and authorization controls apply to every new endpoint.
- Administrators alone mutate global packages. Project Managers/administrators with an editor lease change project selections and pins; read-only Users cannot do so through UI or direct API calls.
- Source attachments have type/size validation, bounded extraction, safe filenames and digest checks. PDF text and URLs are untrusted data.
- Audit entries identify actor, time, action, package/project revision, reason and outcome without retaining credentials or licensed source text in logs.
- Office and standalone use the same shared contracts and rule engine. Neither environment may bypass verification, lease or authorization checks.

Planned API errors distinguish unauthenticated, forbidden, lease required, not found, digest/revision conflict, validation failure, source unavailable and storage failure. A stale client cannot overwrite a newer package or project pin through blind last-write-wins behavior.

## 13. Independent verification strategy

### 13.1 Contract and source tests

Write failing tests before implementation for:

- strict source/fact/model/compatibility/package schemas and unknown-field rejection;
- decimal-string units, missing-versus-zero behavior and invalid numeric input;
- verification-state precedence and invalidation after fact edits;
- exact-model compatibility acceptance and rejection of brand/protocol/family inference;
- immutable publication, same-ID/different-digest rejection, correction audit and rollback-as-new-revision;
- custom records losing inherited verification when engineering identity/content changes;
- package digest stability across process/platform serialization; and
- source gates preventing unverified selectable records and compatibility.

Use synthetic documents and synthetic product identities in committed tests. Do not commit proprietary standards, customer drawings, account databases or real credentials. Authoritative manufacturer PDFs are verified in a separate lawful source-validation checklist and are not test fixtures generated by production code.

### 13.2 Independent electrical fixtures

Each committed electrical fixture contains:

- fixture ID and targeted formula/rule ID;
- source document/requirement pinpoint and revision;
- exact decimal inputs, units, operating modes and assumptions;
- a hand-derived calculation shown independently of production code;
- exact expected result and threshold outcome;
- independent reviewer identity/status and review date; and
- explicit limitations and expected missing/professional-review findings.

Production code must never generate its own expected values. At least one independent implementation or hand calculation must cross-check every critical formula, and qualified fire-alarm professionals must review representative rule mappings before engineering acceptance.

The initial independent examples include:

- battery: 0.2 A standby for 24 h = 4.8 Ah; 0.6 A alarm for 10 min = 0.1 Ah; raw 4.9 Ah; factor 1.2 gives 5.88 Ah; separate 10% policy gives exactly 6.468 Ah required;
- continuous capacity: 2 A limit gives 0.2 A Studio reserve and 1.8 A usable;
- discrete capacity: 159-address limit gives `ceil(15.9) = 16` reserved and 143 usable;
- radial NAC: 200 ft calibrated + 20 ft extra one-way, 18 ohms/1000 ft and 500 mA gives 7.92 loop ohms, 3.96 V drop, 20.04 V end from 24 V and 0.04 V margin above a 20 V minimum; and
- exact-boundary, just-over/under, explicit-zero, missing-input, unknown-applicability and conflicting-source cases.

These fixtures validate arithmetic, not product selection, code compliance, installation adequacy or professional approval.

### 13.3 Project, archive and API tests

Verify:

- old schema-1 projects open unchanged without `engineering`;
- selected snapshots and calculation-rule snapshots survive save/reload and encrypted archive/restore;
- restore reproduces results with the global catalog and original PDFs unavailable;
- snapshot digest corruption blocks affected passing results;
- staged comparison is read-only and cancel preserves the original project revision;
- authorized upgrade is atomic, audited and undoable through existing project history;
- global rollback does not repoint projects;
- stale revisions/digests and direct unauthorized API writes are rejected;
- standalone and office return the same findings for identical pinned inputs; and
- offline operation, interrupted writes, corrupt catalog recovery and pre-change backup restoration are exercised separately.

### 13.4 Browser and Windows acceptance

Exercise source import, fact verification, conflict display, exact compatibility, manual worksheet preservation, explicit catalog-value application, missing originals, staged upgrade/cancel, archive/restore and offline recalculation in Chromium. Verify no unintended external requests during offline use.

Run the complete existing verification suite, packaged startup/persistence and disposable installer checks on local and hosted Windows when an implementation checkpoint is ready. Retain separate interactive source-verification, office-workstation, security and qualified-engineering checklists. No passing software test closes those gates.

## 14. Requirement traceability

| Slice ID | Acceptance focus | Source requirements |
| --- | --- | --- |
| M3-001 | Separate typed, versioned catalog and rule packages | FAS-048, FAS-115, FAS-156 |
| M3-002 | Fact-level provenance, attachments, verification states and conflicts | FAS-050, FAS-051, FAS-156, FAS-276 |
| M3-003 | Exact documented compatibility and one source-checked IPA-4000/HS-24WR candidate pairing | FAS-049, FAS-108 |
| M3-004 | Four gated panel candidates, one gated NAC candidate and visible coverage gaps | FAS-047, FAS-136, FAS-139–141, FAS-154–156 |
| M3-005 | Immutable corrections, review, audit and rollback | FAS-277, FAS-279 |
| M3-006 | Schema-1 project pins, snapshots and explicit impact upgrades | FAS-050, FAS-276–277 |
| M3-007 | Offline derived facts and graceful missing-source behavior | FAS-050, FAS-115, FAS-125, FAS-283 |
| M3-008 | Manual worksheet preservation and explicit derived-value use | FAS-056–057 |
| M3-009 | Decimal battery, capacity, reserve and bounded radial-NAC calculations | FAS-056–057, FAS-263 |
| M3-010 | Five outcomes, separated constraint kinds and unknown handling | FAS-042, FAS-044 |
| M3-011 | Versioned code-profile contract without unsupported NFPA rules | FAS-040–044 |
| M3-012 | Independent hand-derived fixtures and professional review gates | FAS-106–108 |
| M3-013 | Authorized APIs, standalone/office parity, archive and interruption recovery | FAS-018, FAS-022, FAS-224–230, FAS-282–283 |
| M3-014 | Local/hosted Windows evidence and independent release gates | FAS-106–110, FAS-120, FAS-186–187, FAS-201–217 |
| M3-015 | Remaining manufacturer and advanced-engineering scope stays open | FAS-136–154, FAS-264–266, FAS-278 |

A slice ID passing its focused tests does not mark an entire compound FAS row Verified. `REQUIREMENTS.md` must continue to show incomplete subclauses and pending review accurately.

## 15. Acceptance gates for this vertical slice

The implementation is ready for owner testing only when all applicable items below have evidence:

1. Approved written specification and separately approved implementation plan exist.
2. No existing profile, installation, project revision or published package was overwritten during testing.
3. All typed contracts, state precedence, compatibility and immutability tests pass.
4. IPA-4000, PFC-4064, ES-200X, 6700 and HS-24WR remain visible candidates; every enabled seed model and fact passes its source gate, and unresolved source leads remain visibly disabled.
5. At least one exact panel/NAC compatibility assertion passes G3, with IPA-4000 + HS-24WR as the preferred candidate, and catalog-derived HS-24WR currents retain their exact settings and source conditions; otherwise end-to-end NAC acceptance remains blocked.
6. Every electrical expected value has an independent derivation and reviewer status; no self-generated golden answer is used.
7. Existing manual worksheets and old schema-1 projects survive unchanged unless the user explicitly applies catalog values.
8. Offline archive/restore reproduces pinned calculations without the global catalog or original PDFs.
9. Staged upgrade cancellation is non-mutating; authorized upgrade and global rollback are atomic and audited.
10. Direct API authorization, stale-digest, lease and malformed-input tests pass in standalone and office modes.
11. Complete local verification, private checkpoint push and hosted Windows verification pass with actual totals recorded.
12. Interactive offline, source-review, upgrade and archive checks pass with synthetic data.
13. Independent engineering, security and office-workstation reviews are either completed with evidence or remain explicitly open. Software verification never substitutes for them.
14. No substantive unsupported code rule, broad compatibility assertion, professional approval, merge or release is claimed.

## 16. Documentation and next gate

Implementation planning must produce:

- `docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md`: exact files, red/green steps, APIs, storage initialization, UI, fixtures, recovery and full verification; and
- `docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md`: an actionable authoritative-source matrix, lawful-access checks, pinpoint/fact review, independent fixture review and blocked states.

The owner must approve the written specification before planning begins and approve the finished plan before implementation begins. All prior independent-review and release gates remain separate and open.
