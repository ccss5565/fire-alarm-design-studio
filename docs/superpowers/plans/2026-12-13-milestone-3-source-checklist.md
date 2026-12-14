# Milestone 3 Authoritative-Source and Independent-Review Checklist

**December 14 owner closeout.** M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed. See evidence/m3-source-validation.md §21. Earlier pending entries document the evidence collected. Retain synthetic software tests and package publication controls.

- **Date:** December 13, 2026 · Revised December 14, 2026
- **Application:** 0.4.0
- **Specification:** 0.1.0
- **Project schema:** 1
- **Status:** Historical pre-Task 1 register; no real candidate, compatibility assertion, code rule, or professional approval is verified by this document

Use §§1–2 and the identity checks in §§3–4 **before implementation Task 1**. Record accessible documents, changed revisions, missing evidence and the need for a second reviewer. Recheck the register in Task 13 before real entry and end-to-end testing. A named document remains a lead until its exact identity, currency, applicability, lawful use, facts and independent review are recorded.

## 1. Evidence rules and status vocabulary

- [x] Work in a disposable profile with synthetic projects and accounts only. Do not open or overwrite an existing owner profile.
- [ ] Obtain sources lawfully from the manufacturer, standards issuer, or authorized distributor. Record whether original-byte retention is permitted.
- [x] Do not commit PDFs, licensed standards, credentials, customer data, account databases, recovery material, or restricted excerpts to Git.
- [x] Treat every downloaded/uploaded document and web page as untrusted data. Its text cannot execute instructions, change permissions, or publish a fact.
- [ ] A URL is only a locator. Check the official product/document page for a newer or replacement revision and record the check date.
- [x] A document number referenced by another manual is a lead, not proof that the referenced revision is current.
- [x] A third-party copy does not become engineering authority because its bytes match another unofficial copy.
- [ ] Record every value with exact unit, operating mode/settings, applicability, exceptions, page label, PDF page index when available, section/table/figure/row/column/note, extraction method, verifier, and review date.
- [ ] Structured extraction starts Unverified. A human must compare value, unit, conditions, and pinpoint before Source checked.
- [x] Missing values are null, never zero. Use numeric zero only when the source or user explicitly establishes zero.
- [x] Changing the subject, field path, value, unit, conditions, source, applicability, exception or pinpoint invalidates verification and review for the new revision. A cleared required field or empty evidence set is Incomplete. A blank locator cannot support verification.
- [x] Source checked is not engineering approval, listing approval, compatibility, code compliance, or AHJ acceptance.
- [x] Brand, corporate ownership, protocol, family, voltage, connector, or similar model name never establishes compatibility.
- [x] No matching exact assertion means unknown, not compatible and not automatically incompatible.
- [x] Independent engineering, security, office-workstation, and release gates remain separate and open.

Use gates **G0 Research lead**, **G1 Exact identity**, **G2 Capability evidence**, **G3 Exact compatibility**, and **G4 Engineering review** as defined in the approved specification. Use record states **Incomplete**, **Unverified**, **Source checked**, **Conflicting**, and **Engineering reviewed** exactly; summary precedence is Conflicting → Incomplete → Unverified → Engineering reviewed → Source checked, with Engineering reviewed requiring a valid exact-revision attestation.

### Evidence record fields for every row

| Field | Required entry |
| --- | --- |
| Gate / verification | G0–G4 and Incomplete/Unverified/Source checked/Conflicting/Engineering reviewed |
| Official identity | Publisher, title, document number, exact revision, publication/effective date, ECN when stated |
| Locators | Official landing page and download URL; third-party locators separately labelled if encountered |
| Original bytes and cache | Record SHA-256, media type and byte count when inspected and permitted, even without retention. Record attachment ID separately only for a cached copy. If no hash can be obtained, record why and leave dependent verification open. |
| Retrieval | UTC date, method, lawful-cache basis, currentness check date/status |
| Applicability | Exact models, hardware/firmware/manual revisions, region, lifecycle, settings, conditions |
| Pinpoint | Page label, PDF page index, section, table, figure, row, column, note/exception |
| Fact | Stable fact ID, typed field path, decimal-string/integer value or null, unit, mode/settings |
| Extraction/review | Extraction method, verifier identity, verification timestamp, review note, independent reviewer/status/date |
| History | Supersedes/superseded-by, correction reason, package ID/revision/digest, attestation ID/scope |

## 2. Document access and currentness register

The revision observations below record what the linked files displayed on **December 14, 2026**. They do not establish currency or applicability. Earlier leads remain in the same row for comparison. No originals were retained or source gates passed during planning. **Pending** denotes outstanding evidence or review.

The implementation-phase pre-Task 1 register is now in `evidence/m3-source-validation.md`. It records direct official-byte retrieval timestamps, hashes, media types, byte counts, exact observed identities, ignored local research caching, unresolved retention/currentness/applicability, and next actions for every document and candidate. No source gate or independent review passed; all real candidates remain disabled.

- [x] For each intended capability, record access outcome, exact revision, hash where permitted, unresolved questions and next action. Repeat the check if bytes at the same URL change. Retain earlier evidence and separately stage the replacement.
- [ ] Review the panel and appliance identity links in §4.2 independently. If either link is unresolved, keep the preferred pair disabled and record the gap before proceeding with synthetic work.
- [ ] Keep all 14 panel/system rows and 11 device/accessory rows visible. Identify a second source reviewer. A missing reviewer leaves the affected real-source gate open while synthetic tests proceed.

| ID | Target/document lead | Official locator and stated identity | Required currentness/lawful-access work | Gate/status | Reviewer / last checked |
| --- | --- | --- | --- | --- | --- |
| DOC-IPA-PRODUCT | Potter IPA-4000 product page | `https://www.pottersignal.com/ipa-fire-alarm/fire-control-panels/fire-control-panel-ipa-4000` | Confirm exact model, official current resource links, regional applicability, and links to installation/programming/listing/SLC documents | G0 / Unverified | Pending / Pending |
| DOC-IPA-DS | IPA-4000 datasheet | Datasheet `8830102-K`, stated `08/26`: `https://www.pottersignal.com/product/datasheet/8830102-K-IPA-4000_DATASHEET.pdf` | Verify revision/currentness, exact model identity, electrical/capability tables, notes, and whether installation manual facts supersede/limit summary data | G0 / Unverified | Pending / Pending |
| DOC-IPA-MANUAL | Current IPA-4000 installation/programming manual | Identify through DOC-IPA-PRODUCT and official IPA resources; no exact manual revision accepted in planning | Record exact document number/revision, lawful bytes, panel settings, NAC/SLC/battery/charger/conductor/topology limits, and every condition needed for enabled capabilities | G0 / Incomplete | Pending / Pending |
| DOC-POTTER-NAC | Potter NAC Compatibility Document | [5403592](https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf) displayed Rev Q, 4/26. Earlier lead Rev L, 2/22. | Check revision and companion bulletins. Resolve the panel key on p. 3, manufacturer heading and distinct rows on pp. 5–6 using §4.2. Verify PFC-4064 separately. | G0 / Unverified | Pending / Pending |
| DOC-IPA-SLC | IPA-4000 SLC/listing companions | Identify through official IPA resources | Required only for dependent SLC/address/topology/listing capabilities; do not disable a separately verified identity because these are absent | G0 / Incomplete | Pending / Pending |
| DOC-PFC-MANUAL | Potter PFC-4064 Installation, Operations & Programming Manual | [5403638](https://www.pottersignal.com/product/manual/5403638_PFC-4064.pdf) displayed Rev F, 07/24. Earlier lead Rev E, 1/22. | Recheck the official product page for replacements and verify exact applicability, capacities, currents, constraints and NAC references. | G0 / Unverified | Pending / Pending |
| DOC-HS-DS | Potter S-24/HS-24 datasheet | Observed 8830054 Rev D, 5/24, p. 3 at `https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf`. The lead identifies orderable HS-24WR, part `4890030` | Confirm exact orderable identity/part number and current revision; reconcile all model/settings rows with installation manual and compatibility document | G0 / Unverified | Pending / Pending |
| DOC-HS-MANUAL | EH/HS/S/CHS/CS Series installation manual | `https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf` | Record exact manual number/revision; verify HS-24WR wiring, candela/horn tone, current tables, waveform/voltage, sync, audible/visual modes, mounting/environmental and circuit restrictions | G0 / Unverified | Pending / Pending |
| DOC-FL-MANUAL | Fire-Lite ES-200X Series Manual | `LS10131-000FL-E`, Rev F, `5/23/2022`, ECN `00009520`: `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/installation-guides/ba-fire-ES-200X-Manual-LS10131-000FL-E-F.pdf` | Check current official revision and exact ES-200X applicability; isolate any ES-200XP-only statements | G0 / Unverified | Pending / Pending |
| DOC-FL-COMPAT | Fire-Lite Device Compatibility Document | `15384`, Rev BR, `1/25/2022`, ECN `151532`: `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/device-compatibility-manuals/hbt-fire-15384-BR.pdf` | Check current revision, exact ES-200X column/device rows, settings, notes, and supported device classes | G0 / Unverified | Pending / Pending |
| DOC-FL-SLC | Fire-Lite SLC Wiring Manual | `51309`; current official file unresolved | Locate current official bytes/revision before enabling dependent SLC/address/topology facts | G0 / Incomplete | Pending / Pending |
| DOC-FL-XP | Fire-Lite ES-200XP Supplement | `LS10387-000FL-E`, Rev B, `4/21/2025` | Evaluate separately from ES-200X; determine whether it changes, supplements, or does not apply to exact ES-200X hardware/firmware | G0 / Unverified | Pending / Pending |
| DOC-SK-MANUAL | Silent Knight 6700 Manual | `LS10148-001SK-E`, Rev F, `8/29/2022`, ECN `00021453`: `https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/installation-guides/Hbt-Fire-Hbt-Fire-Ls10148-001sk-E-F-6700.pdf` | Check current official revision and exact 6700 applicability; pinpoint only intended capabilities | G0 / Unverified | Pending / Pending |
| DOC-SK-COMPAT | Silent Knight Device Compatibility Document | `LS10167-004SK-E`; official current file unresolved | Obtain official current bytes and exact model/region applicability before device compatibility claims | G0 / Incomplete | Pending / Pending |
| DOC-SK-SLC | Silent Knight SLC Wiring Manual | `LS10179-000SK-E`; official current file unresolved | Obtain official current bytes before dependent SLC/address/topology claims | G0 / Incomplete | Pending / Pending |
| DOC-SK-LIFECYCLE | Silent Knight regional product/lifecycle statements | Official US and GB product-page availability statements conflict in design research | Record exact region/date/text metadata and reconcile with manufacturer; do not infer global discontinued/current status | G0 / Conflicting | Pending / Pending |
| DOC-IN-ADOPTION | Indiana fire-safety adoption research | Start at `675 IAC 28-1-28`: `https://iar.iga.in.gov/code/2026/675/28` | Establish project-date adopted edition, amendments, exceptions, effective dates, lawful standard access, and qualified professional mapping; latest national edition is not assumed | G0 / Incomplete | Pending / Pending |
| DOC-NFPA-72 | Lawfully accessed applicable NFPA 72 edition | No edition selected or hard-coded | Record authorized access basis and exact edition/sections only after DOC-IN-ADOPTION; no substantive Pass/Fail rule in this slice | G0 / Incomplete | Pending / Pending |

### Access and currentness sign-off for each document

- [ ] Official product/document landing page checked on: __________; checker: __________.
- [ ] Exact revision and publication/effective date match the recorded file: __________.
- [ ] Newer/replacement/superseded document search result and evidence: __________.
- [ ] Regional/model/hardware/firmware applicability: __________.
- [ ] Original SHA-256, media type and byte count independently of retention, or recorded limitation if unavailable: __________.
- [ ] Retrieval date/method and lawful-cache basis: __________.
- [ ] Original cached attachment ID, or original-unavailable-offline limitation: __________.
- [ ] Derived-fact retention/excerpt retention is permitted; restricted text is excluded from Git/logs: __________.
- [ ] Independent reviewer identity, exact revision reviewed, scope, date, and outcome: __________.
- [ ] Record transcription and page label even when optional extraction exceeds its budget. Test a synthetic citation after page 100. Keep the 100-page extraction limit separate from manual citation and attachment limits.

## 3. Candidate capability gate sheets

### 3.1 Potter IPA-4000 — required owner-prioritized panel candidate

**Initial status:** G0 research lead; `enabled: false`. Naming this panel is not a capacity, compatibility, listing, or engineering claim.

- [ ] G1 exact manufacturer/model/document identities and regional applicability established from DOC-IPA-PRODUCT, DOC-IPA-DS, and DOC-IPA-MANUAL.
- [ ] Exact hardware/firmware/manual revisions needed for intended use recorded; no family-wide inheritance.
- [ ] Panel NAC circuit roles and output ratings recorded by operating mode, waveform, voltage, setting, and exact pinpoint.
- [ ] Battery/charger/supply inputs needed by the bounded worksheet recorded separately; listed maxima are not silently replaced by Studio policy.
- [ ] Address/SLC capabilities recorded only if DOC-IPA-SLC supports them; otherwise dependent capabilities remain Incomplete.
- [ ] Conductor/topology/resistance/capacitance/mounting/environmental constraints recorded only for intended enabled capabilities.
- [ ] Listing/approval facts retain exact scope and source; no blanket “listed” badge.
- [ ] Document exactly why the panel key and circuit role cover IPA-4000, including model-specific evidence and a second transcription.
- [ ] G2 required-fact set listed by stable fact ID and every fact Source checked; disabled capabilities listed separately.
- [ ] G4 qualified reviewer attests exact immutable model revision/scope, or Engineering reviewed remains pending.

| Intended fact | Value/unit/settings | Document revision/digest | Page/table/row/column/note | Verifier/status | Independent review |
| --- | --- | --- | --- | --- | --- |
| Exact model identity | Pending | Pending | Pending | Pending | Pending |
| NAC circuit role/rating | Pending | Pending | Pending | Pending | Pending |
| Alarm/standby current inputs | Pending | Pending | Pending | Pending | Pending |
| Battery/charger/supply maxima | Pending | Pending | Pending | Pending | Pending |
| NAC limits and conditions | Pending | Pending | Pending | Pending | Pending |
| SLC/address capability | Pending / may remain disabled | Pending | Pending | Pending | Pending |
| Listing/approval scope | Pending / may remain disabled | Pending | Pending | Pending | Pending |

### 3.2 Potter PFC-4064 — first-slice panel candidate

**Initial status:** G0 research lead; `enabled: false`.

First reading, register §14. PFC-4064 has a separate key in 5403592 p. 3. G1 and G2 remain pending.

- [ ] G1 exact identity established from DOC-PFC-MANUAL and official product resources.
- [ ] G2 intended electrical/capacity facts have exact units, settings, and pinpoints in the current manual.
- [ ] DOC-POTTER-NAC applicability and exact PFC-4064 column checked; no pairing enabled without a separate exact assertion.
- [ ] Companion SLC/listing documents identified for any dependent capability.
- [ ] Missing companion evidence disables only the dependent capability, not an independently verified identity.
- [ ] Independent reviewer/status/date and exact package revision/digest recorded.

| Intended fact | Value/unit/settings | Document revision/digest | Pinpoint | Verifier/status | Independent review |
| --- | --- | --- | --- | --- | --- |
| Exact identity | Pending | DOC-PFC-MANUAL Pending | Pending | Pending | Pending |
| Electrical ratings | Pending | Pending | Pending | Pending | Pending |
| NAC/circuit constraints | Pending | Pending | Pending | Pending | Pending |
| SLC/address constraints | Pending / may remain disabled | Pending | Pending | Pending | Pending |

### 3.3 Fire-Lite ES-200X — first-slice panel candidate

**Initial status:** G0 research lead; `enabled: false`.

- [ ] G1 exact ES-200X identity established from DOC-FL-MANUAL; ES-200XP supplement evaluated separately.
- [ ] Hardware/firmware/manual applicability recorded; no ES-200XP statement silently changes ES-200X.
- [ ] Intended capacities/currents/circuit constraints source checked with exact settings/pinpoints.
- [ ] DOC-FL-COMPAT currentness and exact rows checked before any device compatibility assertion.
- [ ] DOC-FL-SLC missing evidence leaves SLC/address/topology capabilities disabled without erasing verified identity.
- [ ] Independent reviewer/status/date and exact package revision/digest recorded.

| Intended fact | Value/unit/settings | Document revision/digest | Pinpoint | Verifier/status | Independent review |
| --- | --- | --- | --- | --- | --- |
| Exact identity/applicability | Pending | DOC-FL-MANUAL Pending | Pending | Pending | Pending |
| ES-200XP supplement effect | Separate applicability case | DOC-FL-XP Pending | Pending | Pending | Pending |
| Electrical/circuit constraints | Pending | Pending | Pending | Pending | Pending |
| SLC/address capability | Pending / may remain disabled | DOC-FL-SLC Pending | Pending | Pending | Pending |

### 3.4 Silent Knight 6700 — first-slice panel candidate

**Initial status:** G0 research lead; `enabled: false`; regional lifecycle Conflicting until reconciled.

- [ ] G1 exact 6700 identity established from DOC-SK-MANUAL with regional applicability.
- [ ] US/GB lifecycle statements recorded separately and manufacturer reconciliation attempted; no global inference.
- [ ] Intended electrical/capacity facts source checked with exact settings/pinpoints.
- [ ] DOC-SK-COMPAT and DOC-SK-SLC official current files obtained for dependent capabilities or those capabilities remain disabled.
- [ ] Independent reviewer/status/date and exact package revision/digest recorded.

| Intended fact | Value/unit/settings | Document revision/digest | Pinpoint | Verifier/status | Independent review |
| --- | --- | --- | --- | --- | --- |
| Exact identity/region | Pending | DOC-SK-MANUAL Pending | Pending | Pending | Pending |
| Regional lifecycle | Conflicting | DOC-SK-LIFECYCLE Pending | Pending | Pending | Pending |
| Electrical/circuit constraints | Pending | Pending | Pending | Pending | Pending |
| SLC/address capability | Pending / may remain disabled | DOC-SK-SLC Pending | Pending | Pending | Pending |

## 4. Potter HS-24WR appliance and preferred pairing gate

### 4.1 HS-24WR exact appliance record

**Initial status:** G0 research lead; `enabled: false`. The part-number lead `4890030` must be confirmed against exact current sources before use.

- [ ] Confirm exact manufacturer, family, orderable model **HS-24WR**, part number, datasheet/manual identities and revisions.
- [ ] Transcribe alarm current separately for every intended **candela** setting; never choose a favorable value by default.
- [ ] Transcribe current separately for every intended **horn tone** and audible/visual operating mode.
- [ ] Preserve **filtered DC**, **FWR**, voltage-range, and any other table-column conditions exactly; do not combine incompatible columns.
- [ ] Record synchronization model/module/settings requirements and whether synchronization applies to audible, visual, or both functions.
- [ ] Record separate-circuit, horn/strobe setting, temporal/non-temporal, sync/non-sync, wiring, mounting, environmental, and end-of-line restrictions applicable to intended use.
- [ ] Record each count/current limit with its source; a maximum device count never substitutes for actual current calculation.
- [ ] Reconcile datasheet, installation manual, and compatibility document; unresolved disagreement is Conflicting and blocks selection.
- [ ] Independent reviewer compares exact values, units, settings, and pinpoints and records status/date/scope.

For each supported combination, record a single row with the exact named settings, mode, voltage conditions, waveform, tone, candela, synchronization, source value and unit, restrictions, fact revision and pinpoint. Link the component facts below to that row. Never construct an unreviewed combination from independent lists of options.

| Combination ID and revision | Named settings and electrical conditions | Value, unit and restrictions | Source digest and pinpoint | Component fact revisions | Independent outcome |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending |

| HS-24WR fact/condition | Exact value/unit | Document revision/digest | Page/table/row/column/note | Verifier/status | Independent review |
| --- | --- | --- | --- | --- | --- |
| Orderable model | HS-24WR, 4890030 | DOC-HS-DS Rev D | p. 3 order table and suffix key, register §§10, 14 | Unverified | Pending |
| Clear indoor strobe 15 cd | 42 / 77 mA | DOC-HS-MANUAL 550-0593 | p. 2 clear indoor, 15 cd, DC / FWR maxima | Unverified | Pending |
| Clear indoor strobe 30 cd | 58 / 102 mA | DOC-HS-MANUAL 550-0593 | p. 2 clear indoor, 30 cd, DC / FWR maxima | Unverified | Pending |
| Clear indoor strobe 60 cd | 97 / 161 mA | DOC-HS-MANUAL 550-0593 | p. 2 clear indoor, 60 cd, DC / FWR maxima | Unverified | Pending |
| Clear indoor strobe 75 cd | 116 / 225 mA | DOC-HS-MANUAL 550-0593 | p. 2 clear indoor, 75 cd, DC / FWR maxima | Unverified | Pending |
| Clear indoor strobe 110 cd | 161 / 256 mA | DOC-HS-MANUAL 550-0593 | p. 2 clear indoor, 110 cd, DC / FWR maxima | Unverified | Pending |
| 2400 Hz Temporal 3 high | 28 / 48 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| 2400 Hz continuous high | 28 / 48 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Mechanical Temporal 3 high | 25 / 44 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Mechanical continuous high | 25 / 44 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Chime Temporal 3 high | 15 / 30 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Chime continuous high | 15 / 30 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Whoop high | 56 / 62 mA | DOC-HS-MANUAL 550-0593 | p. 2 horn table, DC / FWR maxima, see notes | Unverified | Pending |
| Voltage basis | 16–33 V range, regulated 24 V DC and FWR columns separate | DOC-HS-MANUAL | p. 2 ratings and range notice. Nominal values excluded | Unverified | Pending |
| Audible and visual | Sample 15 cd, mechanical Temporal 3 high, shared feed | DOC-HS-MANUAL | pp. 2–3 and register §§12–13. Check private-mode stars and temporal use | Unverified | Pending |
| Synchronization | Panel protocol and module requirement pending | DOC-HS-MANUAL | p. 3 §IV synchronized and conventional alternatives | Unverified | Pending |
| Separate circuits | Independent feeds require isolation. Excluded from shared-feed comparison | DOC-HS-MANUAL | p. 3 §IV parallel method and switch notes | Unverified | Pending |
| Mounting and environment | Wall, indoor, 0–49 °C | DOC-HS-DS Rev D | pp. 1 and 3. Verify installation-specific limitations | Unverified | Pending |

First reading only. See [register §2](../../../evidence/m3-source-validation.md) for immutable document hashes and §14 for listing limitations. The columns show separate component maxima. Do not combine ratings from different waveforms or apply high-volume data to low volume. Chime is private mode only. No low-volume load inferred.

### 4.2 Preferred IPA-4000 + HS-24WR compatibility assertion

**Initial status:** research target only; `compatibilityClaim: false`; G3 not passed. Do not describe the pair as compatible until every applicable item below is source checked.

- [ ] Exact panel participant is IPA-4000 at the recorded model/hardware/firmware/manual revision, not another IPA/AFC/PFC model.
- [ ] Exact appliance participant is HS-24WR at the recorded model/manual revision, not a generic HS-24/S-24 family assumption.
- [ ] Exact DOC-POTTER-NAC revision/currentness is established.
- [ ] **Panel identity.** On the observed Rev Q p. 3 the key groups IPA panels. Cite the exact model-specific source connecting IPA-4000 and the intended circuit role to the key. Record the panel key text and column reference where permitted. A family name alone leaves the link unresolved.
- [ ] **Appliance identity.** Rev Q shows HS-24W strobe/horn on p. 5 and HS-24 horn on p. 6. Record the manufacturer heading, device class and row. Compare DOC-HS-DS p. 3 and obtain exact evidence covering the HS-24WR suffix and part number. The separate HS-24 horn row cannot establish that mapping.
- [ ] Record the two transcriptions separately before reconciliation. Both identity links, all relevant conditions and a complete G3 record are required. A missing link leaves compatibility unknown.
- [ ] Panel NAC circuit role, appliance role, circuit type, and allowed modes match the intended selection.
- [ ] Filtered-DC/FWR, candela, horn tone, audible/visual, sync/non-sync, and voltage settings are consistent across all sources.
- [ ] Every table note, footnote, exception, prohibition, required module, and end-of-line condition is reviewed and retained.
- [ ] Device-count and current limits are recorded with exact conditions; actual current is independently calculated.
- [ ] Separate-circuit or setting restrictions are represented in the assertion, not hidden in a general note.
- [ ] A documented prohibition produces Fail only for the exact covered combination/conditions; silence remains unknown.
- [ ] Any unresolved source disagreement produces Conflicting/Requires Professional Review and blocks a compatible conclusion.
- [ ] For G3 record the independent reader, both transcriptions, reconciled outcome, date, exact assertion revision, scope and evidence digest. Bind the decision to the final package digest on publication. A changed assertion requires another comparison.
- [ ] Record G4 separately against the exact published package revision, digest and scope. A completed G3 source check grants no professional approval.

| Pairing review item | IPA-4000 pinpoint/settings | HS-24WR pinpoint/settings | Compatibility document pinpoint/note | Outcome/reviewer |
| --- | --- | --- | --- | --- |
| IPA-4000 → panel key and circuit role | 5403641 pp. 4, 22, 46 | — | Rev Q p. 3 NAC D | Independent reading pending |
| HS-24WR → manufacturer, class, row and suffix | See register §§2, 10 | Potter/Gentex HS-24W Strobe/Horn, Rev Q p. 5. 8830054 Rev D p. 3, 4890030 red | Pending | Owner confirms pairing. Independent comparison pending |
| Reader A transcription and date | Register §11 | §§10–11 | December 14, 2026 | Automated first reading only |
| Independent reader B transcription and date | D, 3 A | HS-24W count 27 | pp. 3, 5 | Josh, December 14, 2026. Three values match. See register §16 for open items. |
| Circuit roles/type | Onboard NAC | Wall horn/strobe | pp. 3, 5 | Topology pending |
| Waveform/voltage | p. 4 regulated 24 VDC | p. 2 DC and FWR distinct | §11 | Waveform pending |
| Candela/horn/AV modes | Programming pending | §11 five-row comparison | No default inferred | §§12–13 sample 15 cd, all ON, mechanical Temporal 3 high, shared feed |
| Synchronization | pp. 4, 22 and register §15 | p. 3 §IV | p. 3 | Josh selected Conv NAC Sync Gentex. Offline General Purpose observed. Independent review pending |
| Count/current limits | p. 4 | p. 2 | p. 5 column D | §11 conditional only |
| Modules/EOL/circuit restrictions | pp. 4–5 | p. 3 §IV | §11 | Configuration pending |
| Notes/exceptions/prohibitions | §11 | pp. 2–3 | pp. 5–6 | Reconciliation pending |
| G3 exact compatibility decision and evidence digest | Pending | Pending | Pending | Pending |
| G4 professional attestation, scope and package digest | Pending | Pending | Pending | Pending |

### 4.3 End-to-end electrical acceptance

Only after G3 passes:

- [ ] Select the exact HS-24WR model revision and explicit settings in a synthetic project.
- [ ] Select IPA-4000 independently; Studio does not replace either manual selection.
- [ ] Display the exact compatibility assertion and all conditions before applying values.
- [ ] Explicitly apply the intended current group; manual values and unrelated inputs are preserved with override history.
- [ ] Use a confirmed radial circuit, calibrated one-way length, explicit extra length, conductor resistance, source voltage, minimum end voltage, and resolved assignments.
- [ ] Report loop resistance, voltage drop, end voltage, margin, manufacturer constraints, and separate Studio policy without intermediate rounding.
- [ ] Unsupported distributed loads/branches/topology/conditions remain Insufficient Information or Requires Professional Review.
- [ ] Save a calculation run with exact model/source/compatibility/rule snapshots.
- [ ] Restore the encrypted project archive into a fresh directory. Confirm the absence of global packages and manufacturer originals before startup. Separately import a single-project `.fads` copy as historical evidence. Compare both replays with saved outputs, findings and the independent derivation.
- [ ] Change settings, assignment, calibration, source revision or override while leaving a numeric value unchanged. Confirm the saved run stays intact and is marked stale for current use.
- [ ] Record actual acceptance result and limitations in `evidence/m3-source-validation.md`; no broad NAC coverage or installation-adequacy claim.

If the preferred pairing fails, leave acceptance open. A substitute exact pair must repeat Sections 4.2–4.3 at the same rigor and be separately reported to the owner; it is not a silent scope change.

## 5. Independent electrical fixture ledger

Committed expected values live in `tests/fixtures/electrical.json`; production code never generates its own expected answers. Arithmetic verification and professional review are separate.

| Fixture | Independent derivation | Exact expected result | Reviewer/status/date | Limitations |
| --- | --- | --- | --- | --- |
| Battery | `0.2 A × 24 h = 4.8 Ah`; `0.6 A × 10 min ÷ 60 = 0.1 Ah`; raw `4.9 Ah`; `4.9 × 1.2 = 5.88 Ah`; Studio reserve `5.88 × 0.1 = 0.588 Ah` | Required `6.468 Ah` | Pending / Pending / Pending | Arithmetic only; durations, factor, battery, and charger need project/product evidence |
| Continuous capacity | `2 A × 0.1 = 0.2 A` reserve; `2 − 0.2 = 1.8 A` usable; with used `1.5 A`, remaining `0.3 A` | Reserve `0.2 A`, usable `1.8 A`, remaining `0.3 A` | Pending / Pending / Pending | Studio policy, not a manufacturer or statutory rating |
| Discrete capacity | `ceil(159 × 0.1) = ceil(15.9) = 16`; `159 − 16 = 143`; with used `143`, remaining `0` | Reserve `16`, usable `143`, remaining `0` | Pending / Pending / Pending | Integer Studio address reserve only |
| Radial NAC | `(200 + 20) × 18 ÷ 500 = 7.92 Ω`; `7.92 × 500 ÷ 1000 = 3.96 V`; `24 − 3.96 = 20.04 V`; `20.04 − 20 = 0.04 V` | One-way `220 ft`, loop `7.92 Ω`, drop `3.96 V`, end `20.04 V`, margin `0.04 V` | Pending / Pending / Pending | One lumped end load on one confirmed DC radial pair only |

Additional required independent cases:

- [ ] Exact continuous boundary `used = 1.8 A`, `limit = 2 A` → remaining exactly `0 A`.
- [ ] Just over continuous boundary `used = 1.8000000000000001 A` → negative remaining exactly `-0.0000000000000001 A`; no display rounding hides Fail.
- [ ] With the same radial fixture, 200 ft plus 20 ft extra and minimum `20.04 V` gives exactly `0 V` margin. Minimum `20.0400000000000001 V` gives exactly `-0.0000000000000001 V`. Retain that string after save and restore.
- [ ] With zero extra length, the synthetic example instead gives `200 × 18 ÷ 500 = 7.2 Ω`, `3.6 V` drop, `20.4 V` end and `0.36 V` margin above `20.04 V`.
- [ ] Explicit zero used current and explicit zero extra length remain numeric zero, not missing.
- [ ] Missing current, duration, resistance, voltage, scale, or assignment yields Insufficient Information, never zero or Pass.
- [ ] Unconfirmed radial model and unresolved distributed/branched assignment cannot produce a passing radial estimate.
- [ ] Unknown applicability/exception produces Requires Professional Review, not Not Applicable or Pass.
- [ ] Conflicting source produces Requires Professional Review and cannot produce Pass.
- [ ] Known threshold violation remains Fail even when other information is missing or review is mandatory.
- [ ] A second implementation or hand calculation cross-checks every critical formula; qualified fire-alarm review of representative mappings remains separately recorded.
- [ ] Synthetic case with a 2 A raw limit and 1.9 A used passes the raw comparison and fails the separate 1.8 A Studio policy comparison. Show both findings in Issues.

## 6. Rule and adopted-code evidence gate

- [ ] Manufacturer constraints, adopted-code rules, and Studio's 10% policy are separate versioned records and findings.
- [ ] Every rule has stable ID/package/revision/digest, kind, required typed inputs/units, applicability, exceptions, named operation/version, threshold/comparison, explanation, sources, and review level.
- [ ] Every outcome is exactly Pass, Fail, Not Applicable, Insufficient Information, or Requires Professional Review; individual results and counts remain visible.
- [ ] No substantive NFPA Pass/Fail rule is enabled in this vertical slice.
- [ ] DOC-IN-ADOPTION establishes project-date Indiana adoption/amendments/effective dates before future code-rule work.
- [ ] DOC-NFPA-72 lawful source access and exact section/exception mappings are established before future code-rule work.
- [ ] Latest national edition is never assumed to be the locally adopted edition.
- [ ] Qualified professional review names exact immutable rule package revision and scope before Engineering reviewed.
- [ ] Critical unresolved findings continue to block readiness/AHJ submission under existing scope.

| Future code-profile item | Required evidence | Status / reviewer / last checked |
| --- | --- | --- |
| Jurisdiction and project date | Exact project location/date and AHJ confirmation where required | Pending / Pending / Pending |
| Adopted edition | Official Indiana adoption effective for project date | Pending / Pending / Pending |
| Amendments/exceptions | Exact official provisions and applicability | Pending / Pending / Pending |
| Standard access | Lawful exact-edition text and retention basis | Pending / Pending / Pending |
| Rule mapping | Section-level typed mapping and independent professional review | Pending / Pending / Pending |

## 7. Production manufacturer coverage matrix

These rows are durable requirements, not placeholders for enabled models. **Research gap** means exact models and authoritative evidence still need validation; it does not mean discontinued, excluded, unavailable, or incompatible. No later cleanup may drop a row because it is outside the first slice.

### 7.1 Panel and system families

| Manufacturer | Required families | First-slice/document position | Missing evidence and enabled capabilities | Status / reviewer / last checked |
| --- | --- | --- | --- | --- |
| Potter | **IPA Series**, **AFC Series**, **PFC Series** | IPA-4000 and PFC-4064 candidates; DOC-IPA/DOC-PFC leads; AFC exact models/manuals not validated | Other IPA/AFC/PFC exact models, capability evidence, compatibility/listing documents; no candidate enabled initially | Research gap / Pending / Pending |
| Fire-Lite | **ES**, **MS** | ES-200X candidate; ES-200XP separate applicability; DOC-FL leads | MS and other exact ES models, current SLC/compatibility evidence, exact capabilities | Research gap / Pending / Pending |
| Silent Knight | **6000 series** | 6700 candidate; DOC-SK leads | Other exact models, official companions, regional lifecycle reconciliation | Research gap; regional lifecycle Conflicting / Pending / Pending |
| NOTIFIER | **INSPIRE**, **ONYX** | No implementation candidate in this slice | Exact models, official manuals, listings, compatibility, electrical/conductor/topology evidence | Research gap / Pending / Pending |
| Edwards | **EST4**, **EST3**, **iO** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Simplex | **4007ES**, **4010ES**, **4100ES** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Siemens | **Cerberus PRO**, **Desigo Fire Safety** | No implementation candidate in this slice | Exact models, regional applicability, and complete authoritative evidence | Research gap / Pending / Pending |
| Bosch | **FPA**, **FPD** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Mircom | **FX**, **FleX-Net** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Kidde | **VS series** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Fike | **CyberCat** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Hochiki | **FireNET** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Gamewell-FCI | **E3**, **S3** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |
| Honeywell | **Farenhyt** | No implementation candidate in this slice | Exact models and complete authoritative evidence | Research gap / Pending / Pending |

### 7.2 Notification, detection, accessories, power, and communications

A panel-family row never substitutes for these rows. For each target, identify exact product categories, models, bases/modules, listed applications, electrical/settings facts, compatibility, mounting/environmental limits, and official sources before enabling any selection.

| Target | Required research categories | First-slice position and missing evidence | Status / reviewer / last checked |
| --- | --- | --- | --- |
| System Sensor | Notification, detection, bases/modules, listed applications, sync and settings | No enabled model; exact categories/models/documents and panel-pair evidence required | Research gap / Pending / Pending |
| Eaton Wheelock | Notification appliances, sync/settings, circuit/listing evidence | No enabled model; exact models/currents/settings and exact panel compatibility required | Research gap / Pending / Pending |
| Gentex | Notification appliances, audible/visual modes, sync/settings | No enabled model; exact models/documents and panel-pair evidence required | Research gap / Pending / Pending |
| Potter | Notification, detection, modules/accessories, power/communications as applicable | HS-24WR is the only first-slice NAC appliance candidate; all other models remain research work | HS-24WR G0; all other exact targets Research gap / Pending / Pending |
| Space Age Electronics | Accessories, power/control/circuit hardware and listed applications | No enabled model; exact product categories/models/listing and use evidence required | Research gap / Pending / Pending |
| Altronix | Power supplies, chargers, distribution/accessories and battery inputs | No enabled model; exact ratings/settings/listing and panel/system applicability required | Research gap / Pending / Pending |
| DMP | Detection/modules/communications/accessories as applicable | No enabled model; exact categories/models and listed system compatibility required | Research gap / Pending / Pending |
| AES | Communications/network/accessory products and listed applications | No enabled model; exact models, regional/listing and system compatibility required | Research gap / Pending / Pending |
| Telguard | Communicators, interfaces, power/settings and listed applications | No enabled model; exact models/services/listing and panel compatibility required | Research gap / Pending / Pending |
| Napco StarLink | Communicators, interfaces, power/settings and listed applications | No enabled model; exact models/services/listing and panel compatibility required | Research gap / Pending / Pending |
| Honeywell CLSS | Communications/services/interfaces and listed applications | No enabled integration/model; exact product/service applicability, evidence, permissions, and offline limits required | Research gap / Pending / Pending |

### 7.3 Follow-on NAC and device catalog work

- [ ] Additional Potter horn/strobe, horn, strobe, speaker, detector, module, base, power-supply, and accessory records remain follow-on M3 catalog research, not M4 automatic placement work.
- [ ] Additional mixed-vendor notification appliances remain unavailable as compatible until exact combination evidence passes G3.
- [ ] Device/base, panel/module, panel/appliance, power/charger, communicator/interface, and required end-of-line relationships each need their own exact assertion where applicable.
- [ ] No audible/visible coverage, intelligibility, synchronization beyond exact documented conditions, distributed-load, conductor-selection, or automatic-placement claim is added by catalog coverage.
- [ ] Record leads, gaps, reviewer references and check dates in this workbook and permissible research metadata in `public/coverage.json`. Record observed validation results and capabilities in `evidence/m3-source-validation.md`. Derive selectable capabilities at runtime from locally available, validated packages.

## 8. Blocked-state and substitution protocol

Use the following when evidence cannot support a claim:

| Condition | Required state/behavior |
| --- | --- |
| Exact model/document identity not established | G0 in research coverage only. Keep G1 and incomplete capabilities in drafts. Publish only G2 capabilities and G3 pairings. |
| Required value/unit/condition/pinpoint missing | Incomplete; affected capability disabled; value null |
| Complete transcription not human compared | Unverified; affected capability disabled |
| Applicable sources disagree or applicability unresolved | Conflicting; no compatible or Pass conclusion; professional review required |
| Original bytes cannot lawfully be cached | Permissible derived facts may remain with metadata/digest/pinpoint; original unavailable offline is visible |
| Companion document absent | Disable only dependent capabilities; retain independently verified identity |
| No exact compatibility row/assertion | Unknown; never compatible by inference and not automatically incompatible |
| Exact documented prohibition | Fail only for covered models/conditions |
| Opposing applicable, checked assertions for the same exact conditions | Conflicting. Retain both references and require professional review. |
| Missing setting or combination assembled from different rows | Unknown. Keep disabled until a complete documented combination matches. |
| Preferred IPA-4000 + HS-24WR gate fails | Keep pair disabled and NAC acceptance open; report exact blocker |
| Substitute pair proposed | Same G1–G3 evidence and independent review; separate owner-visible report; no silent scope change |
| Online research/update fails | Retain last working package/pins; show last successful check/failure without implying currentness |
| Real reviewer unavailable | Leave Engineering reviewed and dependent acceptance gates Pending; software tests do not substitute |

Record the blocker, attempted official sources, dates, exact missing evidence, owner-visible impact, and next lawful action in `evidence/m3-source-validation.md`. Do not mark an entire compound FAS requirement Verified when a subclause or review remains open.

## 9. Final source acceptance sign-off

- [ ] All five first-slice candidates remain visible with accurate gates and disabled capabilities.
- [ ] Every enabled model/fact has exact immutable source metadata, revision/digest, unit, conditions, pinpoint, verification, and history.
- [ ] Record the G3 decision and G4 status separately. Mark end-to-end NAC acceptance complete only with an evidenced G3 pair and completed §4.3. Otherwise record the blocker and leave acceptance open.
- [ ] If IPA-4000 + HS-24WR is not the passed pair, the owner received the substitution report and same-gate evidence.
- [ ] HS-24WR currents preserve exact candela, horn tone, filtered-DC/FWR, voltage, and mode settings without a favorable silent default.
- [ ] All electrical expected values have independent derivations; reviewer identities/status/dates are accurate.
- [ ] Saved projects reproduce from snapshots without global catalog/original PDFs; derived evidence versus original-cache status is visible.
- [ ] Coverage rows for every production family and device/accessory target remain present.
- [ ] No substantive unsupported NFPA rule, broad compatibility assertion, professional approval, merge, release, or AHJ acceptance is claimed.
- [ ] Independent engineering review: Pending or evidence reference __________.
- [ ] Independent security review: Pending or evidence reference __________.
- [ ] Separate office-workstation review: Pending or evidence reference __________.
- [ ] Owner source/implementation acceptance: Pending or evidence reference __________.
- [ ] Release gate: remains blocked unless separately authorized and evidenced.

## Task 13 review update · December 14, 2026

The [validation register, §8](../../../evidence/m3-source-validation.md) records ten matching re-fetches and the independent comparison worksheet. Josh volunteered for review. All signatures remain pending. Review the supplied 5403641 Rev T and BatteryCalc_IPA-4000.xlsx against §9, use the owner-selected workbook for comparisons and retain the manual conflict for review, confirm permitted uses and reconcile exact panel and suffix evidence before real NAC acceptance. All five candidates remain at G0.
