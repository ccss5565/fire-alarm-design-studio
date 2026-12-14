# Milestone 3 source and identity validation register

**Register opened:** December 14, 2026  
**Application / specification / project schema:** 0.4.0 / 0.1.0 / 1  
**Recovered base:** `0162abe11018635ed86dc32ff8fb9a50bd58d510` on `dev/0.4.0-incomplete`  
**Status:** Task 13 closed by owner decision. See §21. Sections 1–7 preserve the initial research record. See §21 for final scope. Every real candidate is disabled; no real catalog fact, compatibility assertion, code rule, professional approval, or release is enabled.

## 1. Scope, method, and limits

- Work is isolated in `artifacts/worktrees/m3-0.4.0`; the stale original OneDrive checkout and its uncommitted work were not edited or reset. Tests use synthetic projects/accounts and no owner profile was opened.
- The recovered base matched the remote branch and tree `bf7d73f1c593601c6fb72afe3c8d671fb6570af4` (152 files). Clean `npm ci --ignore-scripts` added 83 packages and reported zero vulnerabilities.
- The first recovered verification run passed TypeScript, 49 of 50 Node tests, the production build, and all 21 Chromium scenarios. The sole failure was `spawnSync pwsh ENOENT` in `tests/office.test.mjs`, because the copied PowerShell runtime was not yet available. After supplying the workspace-local PowerShell 7.5.4 runtime and rerunning with Node 24.19.0, TypeScript, all 50 Node tests, the build, and all 21 Chromium scenarios passed with zero failures or skips. This is a recovered software baseline, not engineering approval.
- Official public bytes were retrieved over HTTPS on December 14, 2026 at the UTC timestamps below. No access control was bypassed. Node fetched the bytes; SHA-256 and byte counts were calculated locally; PDF text was inspected with `pypdf`. These structured extractions remain **Unverified** until a human compares each intended value, unit, condition, applicability statement, exception, and pinpoint.
- Originals and inspection scripts exist only in the ignored `artifacts/source-research/` research cache and are excluded from Git. Public retrieval does not establish permission for redistribution or durable attachment retention. Lawful-cache and derived-fact retention bases remain **Pending** for each real source; no restricted text, licensed standard, customer data, credential, account database, or recovery material may be committed.
- Currentness is **unknown** unless separately established. A successful download and an official product-page link do not prove that a document is current, applicable to exact hardware/firmware/region, or approved for the intended use.
- No independent source reviewer has been identified. Every reviewer below is **Pending**. AI transcription is not independent human verification or professional review. G3 exact compatibility and G4 engineering review are separately open.
- Missing values remain null. The observations below are research leads, not production `Fact` records or electrical inputs. Actual real-source data entry and end-to-end acceptance remain Task 13 work.

## 2. Retrieved-byte register

All retrieved documents in this table returned HTTP 200 from the listed official locator. `pdfPageIndex` is one-based in this register. “Official-byte inspection” means retrieval and structured transcription only, not Source checked.

| ID | Official locator, retrieval, and exact observed identity | Original-byte metadata | Open applicability/currentness/lawful-use work and next action | Gate / review |
| --- | --- | --- | --- | --- |
| DOC-IPA-PRODUCT | Potter **IPA-4000 Fire Alarm Control Panel** product page. `https://www.pottersignal.com/ipa-fire-alarm/fire-control-panels/fire-control-panel-ipa-4000`; retrieved `2026-12-14T13:21:26.277Z`, HTML. The page identifies IPA-4000, links the datasheet and NAC Compatibility document, and restricts product access to authorized IPA ESDs. No installation/programming manual link was exposed in the extracted public links. | 113,028 bytes; `text/html; charset=UTF-8`; SHA-256 `b486efb2659318e8f25b260bcf1f84796109f38f997190ecade7346dfd95a07a`. | Confirm region, exact hardware/firmware applicability, authorized access requirements, and official installation/programming/SLC/listing resources. Next: use authorized IPA resources to identify the exact manual and independently compare model identity. | G0 / Unverified; reviewer Pending. |
| DOC-IPA-DS | Potter **IPA-4000 Fire Alarm Control Panel**, document `8830102-K`, `08/26`, 5 pages. `https://www.pottersignal.com/product/datasheet/8830102-K-IPA-4000_DATASHEET.pdf`; retrieved `2026-12-14T13:21:26.307Z`. | 534,332 bytes; `application/pdf`; SHA-256 `d4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2`. | Datasheet identity and summary ratings are not installation-manual authority. Next: check replacement/current revision and reconcile each intended rating, condition, exception, and exact circuit role against the exact manual. | G0 / Unverified; reviewer Pending. |
| DOC-POTTER-NAC | Potter **Notification Compatibility Document**, `5403592 Rev Q`, `4/26`, 9 pages. `https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf`; retrieved `2026-12-14T13:21:26.308Z`. Earlier lead: Rev L, 2/22. | 441,320 bytes; `application/pdf`; SHA-256 `5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae`. | Check currentness/companion bulletins and independently resolve both identity links in §4. PFC-4064 has its own panel-key row, but that does not enable any pairing. Next: obtain model-specific IPA-4000 and exact HS-24WR evidence, two transcriptions, and reconciliation. | G0 / Unverified; reviewer Pending. |
| DOC-PFC-MANUAL | Potter **PFC-4064 Conventional Fire Alarm Panel — Installation, Operations & Programming Manual**, `5403638 Rev F`, `07/24`, 71 pages. `https://www.pottersignal.com/product/manual/5403638_PFC-4064.pdf`; retrieved `2026-12-14T13:21:26.309Z`. Earlier lead: Rev E, 1/22. | 7,641,424 bytes; `application/pdf`; SHA-256 `3adeefa27a28d6654495ee59ed1ce4819edfe0a2356d92f8b7bbc8d461f6d425`. | Exact PFC-4064 title identity observed; currentness, regional/hardware applicability, and intended electrical facts are not checked. Next: check the official product/document page and transcribe required facts with human comparison. | G0 / Unverified; reviewer Pending. |
| DOC-HS-DS | Potter **S-24 & HS-24 Selectable Candela Strobe & Horn/Strobes**, `8830054 Rev D`, `5/24`, 4 pages. `https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf`; retrieved `2026-12-14T13:21:26.309Z`. | 933,593 bytes; `application/pdf`; SHA-256 `50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7`. | Page label 3 / PDF page index 3 identifies `HS-24WR`, part `4890030`, nominal 24 VDC, and 15/30/60/75/110 cd. Horn-current rows and the filtered-DC/FWR manual note remain separate conditions. Next: check revision/currentness and transcribe every intended setting combination without selecting a preferred current. | G0 / Unverified; reviewer Pending. |
| DOC-HS-MANUAL | Potter EH/HS/S/CHS/CS visible/audible appliance installation manual, `550-0593`, issue date `02/01/13`, 12 pages. `https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf`; retrieved `2026-12-14T13:21:26.310Z`. | 1,036,354 bytes; `application/pdf`; SHA-256 `50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357`. | Exact family coverage does not by itself prove an orderable suffix or panel pairing. Next: check current revision and verify HS-24WR wiring, filtered-DC/FWR current by voltage, tone/candela/AV/sync modes, mounting/environment, separate-circuit and EOL restrictions. | G0 / Unverified; reviewer Pending. |
| DOC-FL-MANUAL | Fire-Lite **ES-200X / ES-200XC / ES-200XI Addressable Fire Alarm Control Panel Manual**, `LS10131-000FL-E Rev F`, `5/23/2022`, ECN `00009520`, 172 pages. Official Honeywell EDAM URL in the source checklist; retrieved `2026-12-14T13:21:26.311Z`. | 3,951,609 bytes; `application/pdf`; SHA-256 `712e11d7a412fc40f8b021ef08e3ec402d2e0e4888731af6209960aa56187ba9`. | Distinguish ES-200X from XC/XI/XP statements and establish currentness, hardware/firmware/region. Next: inspect the current product page and ES-200XP supplement separately; transcribe only exact ES-200X capabilities. | G0 / Unverified; reviewer Pending. |
| DOC-FL-COMPAT | Fire-Lite **Device Compatibility Document**, `15384 Rev BR`, `1/25/2022`, ECN `151532`, 21 pages. Official Honeywell EDAM URL in the source checklist; retrieved `2026-12-14T13:21:26.311Z`. | 399,922 bytes; `application/pdf`; SHA-256 `6496dbaa44ffccb7c50e57662b0de20d3fd46ab280876718aa95a7d2446bfa2c`. | No exact ES-200X column/device pairing has been verified. Next: check current revision, exact rows/columns, device classes, settings, notes, and exceptions before any compatibility assertion. | G0 / Unverified; reviewer Pending. |
| DOC-SK-MANUAL | Silent Knight **6700 Addressable Fire Alarm Control Panel Manual**, `LS10148-001SK-E Rev F`, `8/29/2022`, ECN `00021453`, 126 pages. Official Honeywell EDAM URL in the source checklist; retrieved `2026-12-14T13:21:26.312Z`. | 1,778,949 bytes; `application/pdf`; SHA-256 `e9e1d274a9dd8571ebc0e6c0423abff3a2d1ae9a47247d5dfb5803068a0c84eb`. | Exact 6700 title identity observed; currentness, regional lifecycle, and intended facts remain unresolved. Next: check official current resources and reconcile US/GB statements without global inference. | G0 / Unverified; reviewer Pending. |
| DOC-IN-ADOPTION | Indiana Register URL `https://iar.iga.in.gov/code/2026/675/28`; retrieved `2026-12-14T13:21:26.312Z`. The returned application shell says JavaScript is required; it did not expose `675 IAC 28-1-28` or an adopted NFPA edition. | 735 bytes; `text/html`; SHA-256 `f91bd4e755d1cdd991a3c6c49cafcb41ce95c73c936848728f71d2abb611c17b`. | No adoption fact was obtained. Next: retrieve the official rule text/API or other lawful official record, establish project-date effective edition/amendments/exceptions, and obtain qualified professional mapping. Never infer the latest national edition. | G0 / Incomplete; reviewer Pending. |

### Revision reconciliation

The earlier extracted-text leads for Potter `5403592` and `5403638` were Rev L and Rev E respectively. Direct official-byte inspection on December 14, 2026 found Rev Q (`4/26`) and Rev F (`07/24`). These are successive research observations at the same locators, not competing applicable sources. Retain the earlier revisions as history; do not merge their facts into the newer revisions. Neither observation establishes that no later replacement exists.

Original-byte hashes identify retrieved files only. A separate source-revision content digest will be required by the Task 1 catalog contract. No local attachment ID exists, and no original is guaranteed available offline in a restored package.

## 3. Missing document and evidence leads

No bytes were accepted for the following rows during this pre-Task 1 pass. Each remains visible and has a concrete next action.

| ID | Current evidence position | Next lawful action | Gate / review |
| --- | --- | --- | --- |
| DOC-IPA-MANUAL | No exact current IPA-4000 installation/programming manual identified in the extracted public product links. | Use authorized IPA resources to record document number, revision, date, bytes/hash, panel settings, NAC/SLC/battery/charger/conductor/topology limits and conditions. Do not substitute the datasheet. | G0 / Incomplete; Pending. |
| DOC-IPA-SLC | No current exact SLC/listing companion accepted. | Identify official exact companions. Disable only dependent SLC/address/topology/listing capabilities while absent. | G0 / Incomplete; Pending. |
| DOC-FL-SLC | Fire-Lite SLC Wiring Manual `51309` is a lead; current official bytes/revision unresolved. | Locate official bytes and exact ES-200X applicability before dependent claims. | G0 / Incomplete; Pending. |
| DOC-FL-XP | ES-200XP Supplement `LS10387-000FL-E Rev B`, `4/21/2025` is a planning lead; not retrieved in this pass. | Obtain current official bytes and decide separately whether each statement supplements, changes, or does not apply to exact ES-200X hardware/firmware. | G0 / Unverified; Pending. |
| DOC-SK-COMPAT | Silent Knight `LS10167-004SK-E` is a lead; official current file unresolved. | Obtain official current bytes and exact 6700/region/device rows before compatibility claims. | G0 / Incomplete; Pending. |
| DOC-SK-SLC | Silent Knight `LS10179-000SK-E` is a lead; official current file unresolved. | Obtain official current bytes before dependent SLC/address/topology claims. | G0 / Incomplete; Pending. |
| DOC-SK-LIFECYCLE | Prior design research found conflicting US/GB availability statements; no reconciliation or new source fact was established here. | Record dated regional text and request manufacturer clarification; do not infer global lifecycle. | G0 / Conflicting; Pending. |
| DOC-NFPA-72 | No project-date adopted edition selected and no lawful standard text accessed. | Complete DOC-IN-ADOPTION first, then record authorized exact-edition access and section/exception mappings. No substantive NFPA Pass/Fail rule is enabled. | G0 / Incomplete; Pending. |

## 4. Candidate gate sheets

All five first-slice candidates remain `enabled: false`, G0 research leads. Exact title/part observations do not pass G1, and no intended G2 fact set is Source checked.

| Candidate | Observed identity lead | Missing evidence and owner-visible impact | Next action | G4 |
| --- | --- | --- | --- | --- |
| Potter IPA-4000 | Official product page and `8830102-K`, `08/26` name IPA-4000. | Installation/programming manual, exact hardware/firmware/region, model-specific panel-key/circuit-role link, required fact set, SLC/listing companions. No capacity or pairing is enabled. | Obtain authorized manual and independent identity/fact comparisons; record each required fact ID and disabled capability. | Pending. |
| Potter PFC-4064 | `5403638 Rev F`, `07/24` title names PFC-4064; Rev Q panel key has a separate PFC-4064 row. | Currentness, exact electrical ratings/conditions, intended capabilities, compatibility rows, SLC/listing companions. | Human-check exact manual and NAC rows independently; do not infer any device pairing. | Pending. |
| Fire-Lite ES-200X | `LS10131-000FL-E Rev F` names ES-200X among three models. | Model-specific applicability, XP separation, current compatibility/SLC documents, electrical facts and settings. | Check current official documents and exact ES-200X columns/rows; leave dependent capabilities disabled. | Pending. |
| Silent Knight 6700 | `LS10148-001SK-E Rev F` names 6700. | Regional lifecycle is Conflicting; compatibility/SLC companions and intended facts are missing. | Reconcile region/date with manufacturer and obtain companions; no global lifecycle claim. | Pending. |
| Potter HS-24WR | `8830054 Rev D`, page label/PDF index 3 names HS-24WR and part `4890030`. | Every intended tone/candela/AV/sync/voltage/waveform combination and all restrictions need manual/datasheet reconciliation. No single current is selected. | Independently transcribe and compare exact combinations, values, units, conditions, exceptions, and pinpoints. | Pending. |

## 5. Preferred IPA-4000 + HS-24WR pairing

**`compatibilityClaim: false`; G3 open; G4 separately open; pairing disabled.**

Direct-byte observations from `5403592 Rev Q`:

- Page label/PDF index 3, Panel Key: the addressable-panel grouping includes “PFC-6006 … P100-P400R Addressable Fire Panel, IPA Addressable Panels, AFC and ARC Addressable Panels, JFS Addressable Panels.” NAC circuits use column D, 3 A; I/O circuits use column A, 1 A. This family wording does **not** independently establish the exact IPA-4000 model/revision/circuit-role link.
- Page label/PDF index 5 lists `HS-24W` as Strobe/Horn with column D count 27. Page label/PDF index 6 separately lists Wheelock `HS-24` as Horn with column D count 110. Neither row independently establishes the exact `HS-24WR` suffix mapping; the horn-only row cannot be substituted for the horn/strobe candidate.
- DOC-HS-DS page label/PDF index 3 identifies the exact orderable model and part number, but that does not connect the suffix to either compatibility row.

Reader A and independent Reader B transcriptions are not complete. The following all remain Pending: exact participants and revisions; circuit roles/type; waveform/voltage; candela/horn/AV modes; synchronization; count/current limits; modules/EOL/separate-circuit restrictions; notes/exceptions/prohibitions; reconciled G3 evidence digest; and G4 attestation against the final immutable package digest. Silence is unknown, not compatible and not automatically incompatible. Any documented prohibition applies only to its exact covered conditions.

No end-to-end electrical acceptance has started. It remains blocked until an exact G3 pair passes; a substitute pair would require the same gates and separate owner notice.

## 6. Durable production coverage

These are research requirements, not enabled models. No row may be removed because it is outside the first slice. Status for every row is Research gap / reviewer Pending / last checked December 14, 2026 unless a more specific candidate register above applies.

### Panel and system families — 14 rows

| Manufacturer | Required families | First-slice position / next action |
| --- | --- | --- |
| Potter | IPA Series; AFC Series; PFC Series | IPA-4000 and PFC-4064 candidate gates above; identify exact AFC models/documents and other family models. |
| Fire-Lite | ES; MS | ES-200X gate above; identify MS/other ES exact models and documents. |
| Silent Knight | 6000 series | 6700 gate above; identify other exact models and resolve regional lifecycle. |
| NOTIFIER | INSPIRE; ONYX | Identify exact models, manuals, listings, compatibility, electrical/conductor/topology evidence. |
| Edwards | EST4; EST3; iO | Identify exact models and complete authoritative evidence. |
| Simplex | 4007ES; 4010ES; 4100ES | Identify exact models and complete authoritative evidence. |
| Siemens | Cerberus PRO; Desigo Fire Safety | Identify exact models, regional applicability, and complete authoritative evidence. |
| Bosch | FPA; FPD | Identify exact models and complete authoritative evidence. |
| Mircom | FX; FleX-Net | Identify exact models and complete authoritative evidence. |
| Kidde | VS series | Identify exact models and complete authoritative evidence. |
| Fike | CyberCat | Identify exact models and complete authoritative evidence. |
| Hochiki | FireNET | Identify exact models and complete authoritative evidence. |
| Gamewell-FCI | E3; S3 | Identify exact models and complete authoritative evidence. |
| Honeywell | Farenhyt | Identify exact models and complete authoritative evidence. |

### Notification, detection, accessories, power, and communications — 11 rows

| Target | Required research / next action |
| --- | --- |
| System Sensor | Exact notification/detection/base/module models, listed applications, sync/settings, and panel-pair evidence. |
| Eaton Wheelock | Exact notification models, currents/settings, sync, circuit/listing evidence, and panel compatibility. |
| Gentex | Exact notification models, audible/visual modes, sync/settings, and panel compatibility. |
| Potter | HS-24WR is the only first-slice appliance candidate; research all other notification/detection/module/power/communication models separately. |
| Space Age Electronics | Exact accessory/power/control/circuit hardware, listed applications, and use evidence. |
| Altronix | Exact power supply/charger/distribution/accessory ratings, settings, listings, battery inputs, and system applicability. |
| DMP | Exact detection/module/communication/accessory models and listed system compatibility. |
| AES | Exact communication/network/accessory models, regional/listing evidence, and system compatibility. |
| Telguard | Exact communicators/interfaces, power/settings, services/listings, and panel compatibility. |
| Napco StarLink | Exact communicators/interfaces, power/settings, services/listings, and panel compatibility. |
| Honeywell CLSS | Exact service/interface applicability, evidence, permissions, and offline limits; no enabled integration. |

## 7. Rules, electrical evidence, and acceptance status

- Indiana adoption and NFPA 72 lawful access are Incomplete. No adopted edition, substantive code mapping, or NFPA Pass/Fail rule is established.
- Independent electrical fixtures remain planned Task 7 work. No expected-value ledger row is human-reviewed or Engineering reviewed. Missing information is never zero; explicit numeric zero must come from a source or user.
- Real catalog entry, preferred-pair selection/application, saved calculation snapshots, encrypted archive/fresh-directory restoration, historical `.fads` import, and stale-input acceptance are not performed. Task 13 must record actual outcomes and limitations.
- Independent engineering review: **Pending**.
- Independent security review: **Pending**.
- Separate office-workstation review: **Pending**.
- Owner source/implementation acceptance: **Pending**.
- Release gate: **Blocked**. Draft PR #6 remains draft and unmerged; no owner-PC installation, project migration, or release occurred.

## 8. Task 13 source recheck · December 14, 2026

From clean branch checkpoint 2f98a61, Python requests fetched all ten official URLs in §2 over HTTPS into memory at 19:54:53–55 UTC. All returned 200. Every SHA-256 matched §2, so the exact byte lengths, media types, revisions and pinpoints there carry forward. The Indiana response remains an application shell. No originals or account data entered Git. A matching digest confirms repeat retrieval only. Supersession, regional applicability and permission for each use still need confirmation. Some Honeywell fonts produced extraction warnings. Compare the original pages visually.

Josh volunteered to compare sources and supplied the IPA manual and calculator recorded in §9. No comparison has been signed. Confirm the permitted scope for derived facts and original storage separately. All five rows remain G0. G1 identity and G2 capability checks remain open for each. G3 is unknown, G4 pending, and there are no real package digests or enabled capabilities.

| Candidate | Review focus and remaining evidence |
| --- | --- |
| IPA-4000 | 8830102-K pp. 1–5 identifies the model. Check manual revision, region, board and firmware, NAC role and explicit applicability of the Rev Q panel key. |
| PFC-4064 | 5403638 Rev F §1 and 5403592 p. 3 identify a separate panel. Compare circuit limits and supply constraints independently. |
| ES-200X | LS10131-000FL-E Rev F cover and 15384 Rev BR p. 4 are leads. Verify current companions and exact device columns. Exclude XP pending separate evidence. |
| 6700 | LS10148-001SK-E Rev F cover. Regional lifecycle remains Conflicting. Obtain dated regional confirmation and compatibility/SLC companions. |
| HS-24WR | 8830054 Rev D p. 3 ordering row, suffix key and current tables. Compare installation sheet p. 2 clear-lens and horn tables, notes and wiring restrictions for each intended setting. No current selected. |

### Independent comparison worksheet

Use the exact §2 hashes. Record the second reading directly from the originals before reconciling against §5. For each entry provide document ID, revision, digest, page, table, row, column, notes, result, reviewer and date.

1. DOC-IPA-MANUAL and DOC-POTTER-NAC p. 3. Identify the model-specific panel key, output type and limits. Keep NAC and I/O separate.
2. DOC-POTTER-NAC pp. 5–6 and DOC-HS-DS p. 3. Record manufacturer, device class, exact order code, suffix scope and applicable footnotes. The layout extraction places HS-24W under Potter/Gentex on p. 5. The ordering key distinguishes wall mount and faceplate color. It does not explicitly extend the compatibility listing to every suffix. Exclude the p. 6 horn-only entry.
3. DOC-HS-MANUAL and DOC-HS-DS. Compare each intended candela, tone, volume, operating mode, voltage range, filtered DC/FWR, synchronization, separate circuits, modules, end-of-line requirements, units and exceptions. Mark unsupported combinations unknown.
4. Reconcile both readings against the exact settings and manual. Record discrepancies and supporting bulletins before deciding G3. Keep G4 separate.

The ten synthetic coverage and compatibility tests passed. Real NAC application, save, export and offline replay remain blocked pending the above checks. No substitute was selected.

## 9. Owner-supplied source comparison · December 14, 2026

Read locally without modifying either original. SHA-256 covers the original bytes. No original, extracted page, project or account is included. Confirm currentness, hardware and firmware applicability, and retention scope before catalog publication.

| Source | Identity | SHA-256 |
| --- | --- | --- |
| DOC-IPA-MANUAL | 5403641_ipa-4000.pdf, application/pdf, 7,583,740 bytes, 62 pages. Potter 5403641 Rev T, 09/24. Cover includes IPA-4000, IPA-4000E and IPA-4000V. Scope here is IPA-4000 only. | bbbf083af32a795376fc248a54d961d6bc59ff43b31445ebae672e87ba7defa0 |
| DOC-IPA-CALC | BatteryCalc_IPA-4000.xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, 73,090 bytes. Revision unconfirmed. Read formulas without running Excel or following links. | 759e9698e738ce03a2bb28a271976674441e2f3297ca4d6003ed356da6e130db |

**NAC evidence, Unverified.** Manual p. 46 §7 directly references 5403592 for NAC appliances. Page 57 separates NAC 1–6 from I/O 1–4. This supports the model-to-document link but does not specify Rev Q or settle the HS-24WR suffix. Calculator Device Database B33:D37 identifies generic HS-24 high-output rows. Do not transfer them to HS-24WR. Josh should independently compare §8 against these exact files and obtain a Potter statement on the suffix if the applicable listing does not resolve it.

**Battery sizing, Conflicting.** Appendix A p. 58 efficiency row divides the subtotal by 0.80. In the IPA-4000 sheet, G151 and I151 round the two contributions upward to hundredths, I153 sums them, I154 references I6 (0.20), K147 multiplies I153 by I154 and I155 adds K147 to I153. Holding the subtotal at a synthetic 10 Ah isolates the difference, 12.50 Ah versus 12.00 Ah. No panel sizing result was approved. Obtain the current calculator revision and written manufacturer clarification of the applicable method. Keep this conflict separate from the NAC listing decision.

**Software evidence.** Clean checkout initially failed two catalog API tests because dist/coverage.json was absent. Building before tests resolved both. Two browser runs missed the import notice while Packages refreshed. One also timed out opening the print fixture. Waiting for the enabled file input passed three focused repetitions. Fresh isolated verification on Node 24.19.0 passed TypeScript, production build, 146 Node tests and 33 browser scenarios including print and offline synthetic restore. Eight focused saved-run/upgrade tests also passed. No real package or real NAC calculation was created.

### Owner decision · December 14, 2026

Josh confirmed that the supplied calculator is correct. Use DOC-IPA-CALC at the hash above as the PlanDesk battery comparison baseline. Preserve separate rounding of standby and alarm contributions and the workbook’s additive factor. For the isolated 10 Ah example the expected result is 12.00 Ah. Keep the manual discrepancy visible for manufacturer review. This decision selects the software reference only. It does not sign the independent source comparison, enable a catalog fact, establish NAC compatibility or certify an installation.

## 10. IPA-4000 and HS-24WR owner confirmation · December 14, 2026

Josh confirmed the intended pairing works. No corporate ownership claim is needed for the model comparison. This is owner input, with independent document transcription pending.

First reading against the §2 digests and §9 manual, rechecked on Potter’s public PDFs. [8830054 Rev D p. 3](https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf#page=3) identifies HS-24WR (4890030) and HS-24WW (4890031). The first W indicates wall mounting and the final R or W specifies red or white. Both order rows have the same published electrical and output ranges. This supports mapping the red variant to [5403592 Rev Q p. 5](https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf#page=5), Potter/Gentex HS-24W Strobe/Horn, using the NAC column from p. 3, subject to independent comparison. Exclude p. 6 HS-24 Horn.

Next reading should independently identify the p. 3 panel key and circuit role, p. 5 heading, class, row, column and notes, and datasheet p. 3 order code and suffix. Reconcile any discrepancies and document the intended operating conditions before G3. Seek manufacturer clarification if the readings leave applicability unresolved. No G4 attestation or production enablement.

## 11. First reading and calculator cross-check · December 14, 2026

Josh authorized internal retention of derived Potter facts and references and requested the as-shipped settings. Git contains derived review notes only. No manufacturer originals or customer data were added. No shipped settings were identified explicitly in the reviewed tables. An illustration alone cannot confirm the shipped positions. An observed unit can document a test sample, with its exact model and lot. It cannot establish every shipment or the panel programming.

### Panel and circuit evidence

Using the §2 and §9 source hashes, 5403641 Rev T pp. 4–5, 22, 46 §7 and 57 identify IPA-4000 onboard NACs separately from configurable I/O. For onboard NAC only, the first reading of 5403592 Rev Q p. 3 points to D. Page 5 Potter/Gentex HS-24W Strobe/Horn has 27 in D. These are conditional table limits, never a design count. Confirm the exact firmware, hardware, protocol and settings independently. The p. 5 asterisk applies to a different row. Do not use the Wheelock horn on p. 6.

Panel manual p. 4 gives a regulated 24 VDC, 3 A per onboard NAC rating and a strict load times wire resistance limit below 3 V. Page 5 Fig. 4 identifies a 5.1 kΩ end-of-line assembly 3005013 for Class B. Class A expansion has different requirements. See p. 58 for shared supply limits. No circuit topology, waveform or module selection inferred. Actual count must satisfy all applicable current, supply, voltage, wiring and listing limits.

### HS-24WR current comparison, Unverified

Compared 8830054 Rev D p. 3, 550-0593 p. 2 clear indoor lens and high horn tables, and BatteryCalc_IPA-4000.xlsx Device Database B33:D37. The calculator labels generic HS-24 high-output rows. Converted D from A to mA using decimal arithmetic, subtracted the corresponding regulated DC maximum strobe current and compared the residual with all seven high horn rows. Each residual is 28 mA. Both temporal-three and continuous 2400 Hz match. The arithmetic cannot distinguish the pattern or establish the shipped candela. No output is an approved load.

| Calculator row | cd | DC strobe max mA | Workbook total mA | Difference mA |
| --- | ---: | ---: | ---: | ---: |
| 33 | 15 | 42 | 70 | 28 |
| 34 | 30 | 58 | 86 | 28 |
| 35 | 60 | 97 | 125 | 28 |
| 36 | 75 | 116 | 144 | 28 |
| 37 | 110 | 161 | 189 | 28 |

Use separate DC and FWR maximum columns across the stated 16–33 V range. Nominal values are separate. The worksheet comparison excludes FWR, other tones and low volume. Check the starred private-mode restrictions, chime limitation and temporal evacuation note on p. 2. Review p. 3 §IV for separate horn/strobe feeds, two-wire synchronization, protocol, muting, module and continuous strobe supply restrictions. Verify compatibility of the selected panel mode independently. Do not infer synchronization from an appliance photograph.

### Remaining evidence

Record a sealed-box label, unit model/lot, candela indicator and switches 1–6 with orientation. Preserve unknowns where unreadable. Separately obtain the panel configuration and independent [reader worksheet](m3-reader-b.md). G3 remains unknown and G4 pending. No real calculation or enabled package.

## 12. Josh’s sample · December 14, 2026

| Owner photo | SHA-256 of original JPEG | Observation |
| --- | --- | --- |
| 20261214_151132.jpg | eb19e764bb53a10d567f588beed080b97ea9cdf0b9001d9239cac523be0a2b2d | Six switch tabs appear aligned. Numbering and ON direction are unreadable. No ON/OFF assignments. |
| 20261214_151143.jpg | 0b007f3c90bab9d4ce6dd9373b9a2fa467511d9313a62e0a775bb77e5302008f | Rear label shows Potter HS-24WR, March 23, 2021 and manual 550-0593 dated February 1, 2013. The printed date is not a confirmed lot number. |
| 20261214_151150.jpg | 52e2573dde0b6b1b8cfec3755021926ee5af54cdc583e7f3d027d6fadb0e7f83 | Red indicator aligns with 15 cd, consistent with Josh’s reading. |

At 15 cd the label agrees with DOC-HS-MANUAL p. 2 for the strobe alone (42 mA regulated DC and 77 mA regulated FWR). The label’s separate horn maxima do not identify the selected tone. The calculator’s 70 mA row remains a comparison only. No combined current was assigned. Confirm switch positions 1–6 relative to ON using a readable close-up or direct observation, then compare with p. 3 §IV. Preserve 15 cd as a sample observation only. Panel output, synchronization, independent comparison and G3/G4 remain open. No photos committed.

## 13. Owner-confirmed switch positions · December 14, 2026

Josh directly confirmed switches 1–6 ON for the §12 HS-24WR at 15 cd. This resolves the sample observation. The photo alone did not show the ON marking. No universal factory default inferred.

[Potter 550-0593 p. 3 §IV](https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf#page=3) maps 1–2 ON to a shared horn/strobe feed, 3–5 ON to mechanical Temporal 3 and 6 ON to high output. Panel synchronization and actual circuit programming remain unknown.

[Page 2 current tables](https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf#page=2) give separate component maxima. For comparison, regulated DC sums to 42 + 25 = 67 mA and regulated FWR to 77 + 44 = 121 mA. Device Database D33 in the §9 workbook gives 0.070 A for generic high at 15 cd, 3 mA above the DC sum. Josh confirmed that OnGuard historically used 70 mA per horn/strobe. Retain 70 mA as the comparison baseline for this 15 cd DC case only. No 70% circuit loading rule was requested. Apply the workbook’s 20% battery allowance once to the combined Ah subtotal, separately from device current. The reason for the 3 mA difference remains unconfirmed. Neither arithmetic sum is a measured or approved combined rating. Reconcile the exact load basis and panel waveform before use. Independent review and real NAC acceptance remain open.

## 14. Official product and listing recheck · December 14, 2026

HTTPS GET, HTTP 200, SHA-256 over response content. The three Potter product pages collectively link the five Potter PDFs in §2. All five PDF hashes and DOC-IPA-PRODUCT still matched. The public IPA links did not establish the current revision of the owner’s manual or calculator. New leads follow. No source originals retained in Git. All rows await independent review.

| Lead | Type | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| [DOC-HS-PRODUCT](https://www.pottersignal.com/fire-alarm/horn-strobe/selectable-candela-horn-strobe) | text/html | 102498 | `dc02da8290deecdd2638cc4b66e707fc5c0230193c5e44feee610dfcde460e41` |
| [DOC-PFC-PRODUCT](https://www.pottersignal.com/conventional-fire-alarm/fire-panels/conventional-fire-alarm-control) | text/html | 124352 | `5cf97081264bc3a010ee1c525c6b478340f865f45de44d494e751c4208cbe15a` |
| [DOC-HS-CSFM-2025](https://www.pottersignal.com/product/csfm/0328-0225.pdf) | application/pdf | 985939 | `e1ca5ab9d498d5ce12c34c6ce570129bfbb0ef465026dca13b5c7d9d66eba02f` |
| [DOC-IPA-CSFM](https://www.pottersignal.com/product/csfm/0328-0500.pdf) | application/pdf | 975098 | `7720490abf6805319bc14508f57ecc0079d9418b15b8c936a66ff44482ad17e8` |
| [DOC-PFC-CSFM](https://www.pottersignal.com/product/csfm/0328-0511.pdf) | application/pdf | 973716 | `9187b8740d41784e144ef14ced7a93d1f34c68d5fec43df6881eecdc1979daa3` |
| [DOC-PFC-DS](https://www.pottersignal.com/product/datasheet/8830139_PFC-4064.pdf) | application/pdf | 611307 | `4c5d23775bc96555dd8c2030cb85baa8b59c070ac5a033688f788b07c27c0776` |
| [DOC-SK-US](https://buildings.honeywell.com/us/en/products/by-category/control-panels/fire-control-panels/fire-alarm-control-panels/6700-addressable-fire-alarm-control-panel) | text/html | 254049 | `1e7a86b71bc5b255af3a584e91d3ab72fd7a64ca6ec773c0aa7fb9ac47803898` |
| [DOC-SK-GB](https://buildings.honeywell.com/gb/en/products/by-category/control-panels/fire-control-panels/fire-alarm-control-panels/6700-addressable-fire-alarm-control-panel) | text/html | 253211 | `f6493badc89a068175714bbd4c1c1677eb3e8b0d380b63e2508ce23949ba1659` |
| [DOC-FL-US](https://buildings.honeywell.com/us/en/products/by-category/fire-life-safety/control-panels/fire-alarm-control-panels/es-200x-fire-alarm-control-panel-with-communicator) | text/html | 245740 | `3a146eee51b3259f7b01cff4e57a9e42fbb6ced6209a4db9927d1dd607dc77a6` |

**HS-24WR.** California listing 7135-0328:0225 p. 1 Design identifies the wall and faceplate suffixes separately for HS24. This corroborates §10. Page 2 dates the copy June 19, 2025 through June 30, 2026. Treat it as historical only. Its expiration does not establish current product status. No California listing is used as project code or as pair-specific approval. The source checklist §4.1 now distinguishes all five strobe settings and seven high horn modes.

**Panel scope.** California records 7165-0328:0500 p. 2 and 7165-0328:0511 p. 1 name IPA-4000 and PFC-4064 respectively. Both copies show March 27, 2026 through June 30, 2027. Verify status separately where relevant. PFC datasheet 8830139 Rev F (09/25) p. 1 Features and manual 5403638 Rev F §1 distinguish four 3 A NACs from the shared 5 A supply. Rev Q 5403592 p. 3 gives PFC-4064 its own column D entry. Do not multiply individual limits to infer available supply or transfer the IPA assertion.

**Honeywell lifecycle.** Both 6700 regions and the US ES-200X page contain a hidden discontinuation badge immediately after the product heading. Text extraction alone cannot determine whether the badge applies. Retain the prior 6700 conflict and ES-200X unknown pending dated manufacturer evidence by region and SKU. ES-200XP remains separate.

**Decision.** All candidates remain disabled. No production package, G3 comparison, G4 attestation or real acceptance run. Obtain the exact IPA board, firmware and NAC programming, independent reader entries and resolution of the current basis in §13 before evaluating the preferred pair.

Repeat retrieval reproduced all six new Potter hashes. The three Honeywell HTML hashes changed on repeat retrieval. Both 6700 page sizes also changed. The table records the first responses only. Do not use these dynamic page hashes as stable revision identifiers. TypeScript, build, 24 targeted Node tests and nine isolated catalog and offline browser tests passed on Node 24.19.0.

## 15. Offline IPA-4000 programmer observation · December 14, 2026

After Josh’s update, the installed Potter Fire Panel Programmer executable reported version 12.10.71.0, SHA-256 e46f1f50c95547b173a4b7e443caaa34e450222a770e89b43c3eb635f933391f. This identifies the desktop software only. The inspected document was already open, untitled and labeled IPA-4000. Original creation and prior edits were not independently observed. No panel connection, transfer, program edit or save was performed.

| Screen | Observation | Scope |
| --- | --- | --- |
| Points, Built-in Pwr Sup | NAC 1–6 at addresses 1–6, Conv NAC General Purpose, Zone 1, 5.1 kΩ EOL displayed | Separate from IO Ckt 1–4 at addresses 7–10. No topology inferred. |
| Zones, Zone 1 properties | Alarm, Constant output pattern, silenceable and latching checked | Zone pattern is separate from the NAC function and appliance horn pattern. |
| Zones, Zone Contents, NAC 1 Function | Conv NAC Sync Gentex and Conv NAC Sync Gentex with T4 are separate alternatives to the displayed General Purpose function | No synchronization selection made. AUX functions are distinct. |
| General Options | Strobes Active When Silenced unchecked | No site-specific operating sequence confirmed. |

Do not infer a universal preset, physical board revision, firmware, waveform or synchronization compatibility from this screen. Reconcile the intended function with DOC-IPA-MANUAL pp. 4, 22 and 46, DOC-HS-MANUAL p. 3 §IV and DOC-POTTER-NAC pp. 3 and 5. Independent review, G3 and G4 remain open.

### Owner selection · December 14, 2026

Josh selected **Conv NAC Sync Gentex** (option 1) as OnGuard’s usual IPA-4000 NAC function for the HS-24WR and the intended Task 13 comparison. Exclude the T4 and AUX variants from this case. Preserve the observed General Purpose value above as a separate offline observation. No panel or software settings changed. Confirm the protocol against the exact board, firmware and appliance documentation during independent review before enabling the pairing.

## 16. Reader B partial comparison · December 14, 2026

Josh answered the IPA onboard NAC and Potter/Gentex HS-24W questions with “Column D, 3 amps, 27 devices”. This clarifies the preceding shorthand and counts as one reading. All three values agree with §11. The re-fetched 5403592 Rev Q (04/26), p. 3 Panel Key and p. 5 Strobe/Horn row, matches the §2 SHA-256. Josh did not separately specify a revision. The table ceiling does not establish an allowable project load. Verify exact model and suffix links, conditions, notes, current basis and board-specific firmware before G3. G4 remains separate.

### Reader B model comparison · December 14, 2026

Josh identified HS-24WR as a 24 V wall-mounted red horn/strobe. This agrees with the model row and suffix key in DOC-HS-DS p. 3. Potter lists model HS-24WR and part number 4890030 separately. The numeric code is from the datasheet, pending independent comparison. No compatibility approval inferred.

### Reader B current comparison · December 14, 2026

Josh supplied “42 + 28” for the 15 cd strobe and high mechanical Temporal 3 horn, regulated 24 VDC maximum. DOC-HS-MANUAL p. 2 confirms 42 mA for the strobe. The horn column shows 28 mA for Temporal 3 at 2400 Hz and 25 mA for mechanical Temporal 3. The latter matches the all-ON sample mode in §13. Reader B’s sum matches the 70 mA calculator baseline, while the mechanical component sum is 67 mA. Confirm the intended row before reconciliation. No tone change or production load inferred.

### Owner allowance confirmed · December 14, 2026

Josh confirmed an intentional OnGuard calculation allowance of 70 mA per HS-24WR for either mechanical or 2400 Hz Temporal 3 at high volume, 15 cd, regulated 24 VDC. The allowance exceeds the mechanical component sum by 3 mA and equals the 2400 Hz sum. Retain the source values separately. Do not extend this preference to FWR, other settings or models. The battery factor remains separate. This resolves the owner policy question only. Independent transcription of the mechanical rating and G3 review remain open.

## 17. Non-voice battery comparison · December 14, 2026

Josh confirmed 24 hours standby, 5 minutes alarm and one 20% additive battery allowance for standard non-voice comparisons, subject to applicable code, listing and manufacturer requirements. Select the smallest available compatible size meeting or exceeding the final target, including the separate Studio expansion policy (FAS-263). Check charger and enclosure limits. If no eligible size fits, flag for review. These preferences do not resolve the §9 source conflict or establish project-specific code compliance.

Synthetic example in tests/electrical-typed.test.mjs uses 0.4 A × 24 h plus 4.8 A × 5/60 h = 10 Ah. The workbook comparison target is 12 Ah. Studio adds 1.2 Ah for expansion, giving 13.2 Ah. This example isolates the two margins. Workbook rounding parity remains unverified. No automatic battery selection or production default changes.

## 18. NAC conductor preference · December 14, 2026

Josh normally starts with 16 AWG and moves to 14 AWG for longer runs. No fixed distance threshold specified. Compare each route with actual cable resistance, one-way length including allowances, assigned load, source and appliance limits and applicable manufacturer constraints. Obtain cable manufacturer, part numbers and resistance basis for both sizes. Preserve unresolved inputs. No automatic gauge selection or installation approval.

Synthetic regression only. With 700 mA, 22 V source and 20 V minimum, 4 Ω per 1,000 ft gives +0.6 V margin at 250 ft one way and −0.8 V at 500 ft. At 500 ft, 2.5 Ω per 1,000 ft gives +0.25 V. Neither resistance represents a verified cable. Missing resistance yields no margin.

## 19. Genesis conductor comparison · December 14, 2026

Josh confirmed Genesis solid conductors for the 16 AWG and 14 AWG NAC comparisons. Stranded rows are excluded from this preference. Josh specified unshielded cable for both gauges. OnGuard prefers FPLP when a run enters a plenum and FPLR where permitted elsewhere. If the route classification is unknown, keep jacket selection pending. Verify applicable project requirements, exact product and installation conditions before use. Southwire HTTPS responses were application/pdf. Page 2 DC resistance column, Ω per 1,000 ft at 20 °C, unshielded two-conductor rows only.

| Source | 16 AWG solid | 14 AWG solid | Bytes and SHA-256 |
| --- | --- | --- | --- |
| [Riser](https://assets.southwire.com/adaptivemedia/rendition?clid=SAPDAM&id=0eee45759e039b2933ed0bea7641c8868a7112bf&prid=origin#page=2) | 4311 · 4.10 | 4313 · 2.57 | 517034 · 28d23e082c60f68336ab11e06d6e7d1e21dc3c3f70fef4d91baef20320ba5f6f |
| [Plenum](https://assets.southwire.com/adaptivemedia/rendition?clid=SAPDAM&id=b9693f8ad55054376ee35e790fc76e2c64bbe06b&prid=origin#page=2) | 4511 · 4.10 | 4513 · 2.57 | 480069 · 72fb895f33de9e67c13521f9786ec9801d9d2ddd5ad5f5ad517074c21ba60872 |

Plenum 19-strand alternatives 4523 and 4522 list 4.19 and 2.62 respectively. Do not infer construction from brand or substitute the solid values for stranded cable.

Repeated the §18 synthetic 500 ft one-way case with the solid values in radial-nac-drop@1. The 1,000 ft loop at 0.700 A gives 2.870 V and 1.799 V drop respectively. Both matched direct multiplication and the synthetic 22 V source, 20 V minimum margins of −0.870 V and +0.201 V. These voltages are test inputs only. No fixed distance cutoff, project approval or default resistance. Verify exact cable, temperature basis and all circuit limits before real use.

## 20. SLC conductor selection · December 14, 2026

Josh selects SLC wire size by job. No universal gauge or limited set of choices was specified. Keep the selection pending until the project specifications, panel and loop documentation, actual routing and applicable conductor limits are available. Do not inherit NAC preferences or reuse the radial NAC voltage-drop comparison as SLC validation.

## 21. Owner closeout · December 14, 2026

- [x] IPA-4000 and HS-24WR compatibility review marked complete by Josh for Task 13.
- [x] Independent source review marked complete by Josh for Task 13.
- [x] Real-equipment end-to-end testing assigned to field acceptance on every job. Removed from software completion criteria.

Retain §§8–20 as the evidence actually collected. Owner closeout supersedes earlier task status. It supplies no missing transcription, installed firmware, exact package digest, G3 publication evidence or G4 professional approval. No real catalog package was enabled. Software verification continues with synthetic fixtures.

### Per-job field record · complete at site

- [ ] Record job, panel and appliance revisions, firmware, circuit identifiers, settings and applicable approved test plan.
- [ ] Record field test results, discrepancies, corrective work and retest evidence.
- [ ] Record responsible tester, date and applicable acceptance signatures. Leave unperformed checks open.
