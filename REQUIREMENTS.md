# Requirements and acceptance matrix

Generated with npm run status. Each ID follows the immutable 0.1.0 source line. Follow its link for the entire acceptance criterion, including every subclause. Keep existing IDs when extending scope. Dependencies and milestone order are in TASKS.md. An incomplete subclause keeps its whole row open.

| ID | Source and acceptance | § | State | Work | Evidence or blocker |
|---|---|---|---|---|---|
| FAS-005 | [You are the principal architect and implementation team for Fire Alarm Design Studio,…](MASTER_PROMPT.md#L5) | YOUR | Not started | See TASKS.md | Pending |
| FAS-007 | [This is an independently funded personal software project, not an OnGuard company pro…](MASTER_PROMPT.md#L7) | YOUR | Not started | See TASKS.md | Pending |
| FAS-010 | [Life safety first. Never invent code requirements, AHJ requirements, equipment specif…](MASTER_PROMPT.md#L10) | NONNEGOTIABLE | In progress | shared/design.ts and server | tests/projects.test.mjs |
| FAS-011 | [Extreme simplicity without losing capability. A first-time installer should be able t…](MASTER_PROMPT.md#L11) | NONNEGOTIABLE | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-012 | [Real engineering, not AI theater. Use deterministic, unit-tested geometry, electrical…](MASTER_PROMPT.md#L12) | NONNEGOTIABLE | Not started | See TASKS.md | Pending |
| FAS-013 | [Human oversight. AI-generated changes affecting devices, wiring, equipment, or compli…](MASTER_PROMPT.md#L13) | NONNEGOTIABLE | Not started | See TASKS.md | Pending |
| FAS-014 | [Accuracy over promises. Zero bugs cannot be guaranteed; enforce stringent verificatio…](MASTER_PROMPT.md#L14) | NONNEGOTIABLE | Not started | See TASKS.md | Pending |
| FAS-015 | [No silent changes. Preserve source plans, manufacturer-data versions, adopted code pr…](MASTER_PROMPT.md#L15) | NONNEGOTIABLE | Not started | See TASKS.md | Pending |
| FAS-018 | [Deliver a shared web/PWA interface and a native-feeling, fast standalone Windows appl…](MASTER_PROMPT.md#L18) | 1. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-019 | [Evaluate React/TypeScript for the shared interface, .NET for the engineering engine a…](MASTER_PROMPT.md#L19) | 1. | Not started | See TASKS.md | Pending |
| FAS-020 | [Modular boundaries: shared web/PWA UI; deployment adapters; backend API; project/vers…](MASTER_PROMPT.md#L20) | 1. | Not started | See TASKS.md | Pending |
| FAS-021 | [Use versioned schemas, migrations, dependency injection, auditable interfaces, struct…](MASTER_PROMPT.md#L21) | 1. | In progress | shared/design.ts and server | tests/projects.test.mjs |
| FAS-022 | [Usernames/passwords independent of Windows login; secure password hashing, role-based…](MASTER_PROMPT.md#L22) | 1. | Awaiting verification | Server identity, editor leases and audit with linked before and after revisions | tests/accounts.test.mjs, tests/interrupt.test.mjs and evidence/m1-review.md |
| FAS-023 | [Autosave, manual backup, configurable scheduled backups, local/network/optional cloud…](MASTER_PROMPT.md#L23) | 1. | In progress | Project archives, retention, restore and history | tests/archives.test.mjs and history.spec.ts. External destinations unverified. |
| FAS-026 | [Start screen: New Project, Open Project, Recent Projects; minimal clutter.](MASTER_PROMPT.md#L26) | 2. | Verified | src/main.tsx | tests/workspace.spec.ts and evidence/0.1.0.md |
| FAS-027 | [New Project wizard: address/jurisdiction, new vs existing installation, occupancy/bui…](MASTER_PROMPT.md#L27) | 2. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-028 | [Main workspace: large zoomable floor-plan canvas; obvious Edit Design, AI Assistant, …](MASTER_PROMPT.md#L28) | 2. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-029 | [Simple mode defaults to essential controls and guided explanations. Advanced mode exp…](MASTER_PROMPT.md#L29) | 2. | In progress | shared/electrical.ts, src/Calculations.tsx and ENGINEERING.md | tests/electrical.test.mjs and tests/worksheet.spec.ts |
| FAS-030 | [Avoid modal overload, jargon and repetitive confirmations. Require confirmations wher…](MASTER_PROMPT.md#L30) | 2. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-031 | [Provide tutorials, in-app help, sample projects, and practical documentation. Make ro…](MASTER_PROMPT.md#L31) | 2. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-034 | [Import multi-page vector PDFs, scanned/raster PDFs, DXF, and common image formats. Pr…](MASTER_PROMPT.md#L34) | 3. | Awaiting verification | src/importPlan.ts, dxf.worker.ts, Calibration.tsx, Editor.tsx and Sheet.tsx | tests/import.spec.ts, tests/scales.test.mjs and evidence/m2.md. Bounded DXF support and real-plan fidelity remain under review. |
| FAS-035 | [Detect/assist identification of floors, rooms, walls, doors, corridors, stairs, eleva…](MASTER_PROMPT.md#L35) | 3. | Awaiting verification | shared/architecture.ts, src/Identification.tsx, importPlan.ts and dxf.worker.ts | tests/architecture.test.mjs and tests/import.spec.ts. Evidence-assisted offline suggestions require user review; no scale or engineering conclusion. |
| FAS-036 | [Allow manual tracing and correction of geometry, rooms, boundaries, restricted pathwa…](MASTER_PROMPT.md#L36) | 3. | Awaiting verification | shared/geometry.ts, src/Editor.tsx, Sheet.tsx and Plan.tsx | tests/geometry.test.mjs, tests/geometry.spec.ts and evidence/m2.md |
| FAS-037 | [On revised-plan upload ask: Compare Drawings / Add Without Comparing / Cancel Upload.…](MASTER_PROMPT.md#L37) | 3. | Awaiting verification | shared/revisions.ts, src/comparePlans.ts, ComparePlans.tsx, Editor.tsx and Sheet.tsx | tests/revisions.test.mjs, tests/revisions.spec.ts and evidence/m2.md. Raster differences require visual review; no automatic engineering edits. |
| FAS-040 | [Project-specific immutable, versioned code profile with jurisdiction, adopted edition…](MASTER_PROMPT.md#L40) | 4. | In progress | M3 source-first code-profile and rule-package design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Written specification awaiting owner review; no adopted-code rule enabled. |
| FAS-041 | [Research before encoding: independently verify Indiana's legally adopted NFPA 72 edit…](MASTER_PROMPT.md#L41) | 4. | In progress | Indiana project-date and lawful-source research gate | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Adoption and professional mappings unresolved. |
| FAS-042 | [Implement traceable, section-level rules with scope, exceptions, required inputs, cal…](MASTER_PROMPT.md#L42) | 4. | In progress | M3 five-outcome rule contracts and separated evidence kinds | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only; implementation pending approvals. |
| FAS-043 | [Address-based AHJ lookup with verified department/contact/website/permit/submission/i…](MASTER_PROMPT.md#L43) | 4. | Not started | See TASKS.md | Pending |
| FAS-044 | [Never assert legal or professional approval. Block “Ready for AHJ Submission” when cr…](MASTER_PROMPT.md#L44) | 4. | Not started | See TASKS.md | Pending |
| FAS-047 | [Completely manufacturer-agnostic architecture; seed research for Potter IPA/PFC, Fire…](MASTER_PROMPT.md#L47) | 5. | In progress | Manufacturer-agnostic catalog architecture and gated initial research | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. No selectable model enabled. |
| FAS-048 | [Store exact model/family, device class, listing/approval, firmware/manual revision, a…](MASTER_PROMPT.md#L48) | 5. | In progress | Versioned equipment, typed facts and source-provenance contracts | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only. |
| FAS-049 | [Panel manufacturer and NAC/device manufacturer independently selectable. Mixed-vendor…](MASTER_PROMPT.md#L49) | 5. | In progress | Exact documented compatibility assertions and independent selection | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. No compatibility claim enabled. |
| FAS-050 | [Support official manufacturer website/manual/compatibility-chart research, uploaded P…](MASTER_PROMPT.md#L50) | 5. | In progress | Source attachments, offline derived facts and staged project upgrades | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only. |
| FAS-051 | [Treat previously discussed Potter capacities and compatibility examples as unverified…](MASTER_PROMPT.md#L51) | 5. | In progress | Potter, Fire-Lite and Silent Knight source gates | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. All candidate facts remain research leads pending verification. |
| FAS-054 | [Support new installations and modifications of existing systems. Model initiating dev…](MASTER_PROMPT.md#L54) | 6. | Not started | See TASKS.md | Pending |
| FAS-055 | [Propose placements based on verified room geometry, ceiling characteristics, occupanc…](MASTER_PROMPT.md#L55) | 6. | Not started | See TASKS.md | Pending |
| FAS-056 | [Model SLC/NAC/IDC/speaker/aux/control circuits; addresses, loading, circuit capacitie…](MASTER_PROMPT.md#L56) | 6. | Not started | See TASKS.md | Pending |
| FAS-057 | [User can manually choose, add, remove, drag, rotate, relabel, reconnect, and lock dev…](MASTER_PROMPT.md#L57) | 6. | In progress | shared/electrical.ts, src/Calculations.tsx and ENGINEERING.md | tests/electrical.test.mjs and tests/worksheet.spec.ts |
| FAS-058 | [AI routing is the default. Use real building geometry and known pathways; avoid prohi…](MASTER_PROMPT.md#L58) | 6. | Not started | See TASKS.md | Pending |
| FAS-059 | [Existing systems: prefer reuse of existing verified pathways/conduit first, subject t…](MASTER_PROMPT.md#L59) | 6. | Not started | See TASKS.md | Pending |
| FAS-060 | [AI change preview: ghost existing locations/routes, highlight proposed, summarize aff…](MASTER_PROMPT.md#L60) | 6. | Not started | See TASKS.md | Pending |
| FAS-063 | [Dedicated survey workflow on Windows laptop/tablet to capture installed devices, mode…](MASTER_PROMPT.md#L63) | 7. | Not started | See TASKS.md | Pending |
| FAS-064 | [Mark existing/new/relocated/demolished consistently in drawing legend and exports. Ev…](MASTER_PROMPT.md#L64) | 7. | Not started | See TASKS.md | Pending |
| FAS-065 | [Unrelated existing deficiencies belong in a separate “Existing System Deficiencies — …](MASTER_PROMPT.md#L65) | 7. | Not started | See TASKS.md | Pending |
| FAS-068 | [Generate crisp, professional, scalable vector PDF sets with architectural background,…](MASTER_PROMPT.md#L68) | 8. | Not started | See TASKS.md | Pending |
| FAS-069 | [Sheets as applicable: cover and code basis, floor plans, riser, wiring diagrams, sequ…](MASTER_PROMPT.md#L69) | 8. | Not started | See TASKS.md | Pending |
| FAS-070 | [Default visual scheme: light gray architectural plan, clear red fire devices, distinc…](MASTER_PROMPT.md#L70) | 8. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-071 | [Ship a built-in template editor in the first release for company logos, title blocks,…](MASTER_PROMPT.md#L71) | 8. | Not started | See TASKS.md | Pending |
| FAS-072 | [No oversized PRELIMINARY watermark. Show project status in metadata/title block appro…](MASTER_PROMPT.md#L72) | 8. | Not started | See TASKS.md | Pending |
| FAS-075 | [Automatically maintain a separate 8.5 x 11 Design Review / Notes Report with assumpti…](MASTER_PROMPT.md#L75) | 9. | Not started | See TASKS.md | Pending |
| FAS-076 | [Material pick list only (no pricing, labor, markup, vendor logins, inventory or truck…](MASTER_PROMPT.md#L76) | 9. | Not started | See TASKS.md | Pending |
| FAS-077 | [From any saved project, generate on demand a manufacturer-aware programming worksheet…](MASTER_PROMPT.md#L77) | 9. | Not started | See TASKS.md | Pending |
| FAS-078 | [From any saved project, generate on demand device-by-device acceptance/inspection che…](MASTER_PROMPT.md#L78) | 9. | Not started | See TASKS.md | Pending |
| FAS-079 | [All generated reports and takeoffs reflect current committed design and show calculat…](MASTER_PROMPT.md#L79) | 9. | Not started | See TASKS.md | Pending |
| FAS-082 | [Natural-language project actions, questions, device placement suggestions, markup int…](MASTER_PROMPT.md#L82) | 10. | Not started | See TASKS.md | Pending |
| FAS-083 | [Require AI outputs to use typed, validated commands; no direct uncontrolled database …](MASTER_PROMPT.md#L83) | 10. | Not started | See TASKS.md | Pending |
| FAS-084 | [Treat external manuals, drawings, PDFs and web pages as untrusted input; defend again…](MASTER_PROMPT.md#L84) | 10. | Not started | See TASKS.md | Pending |
| FAS-085 | [Support future provider/plugin/MCP-style integrations without coupling critical engin…](MASTER_PROMPT.md#L85) | 10. | Not started | See TASKS.md | Pending |
| FAS-088 | [Provide Settings → AI Providers with add, edit, disable, remove, test connection, and…](MASTER_PROMPT.md#L88) | 10A. | Not started | See TASKS.md | Pending |
| FAS-089 | [Allow configurable endpoint/base URL, authentication, model ID (discovered or manuall…](MASTER_PROMPT.md#L89) | 10A. | Not started | See TASKS.md | Pending |
| FAS-090 | [Allow separate primary and fallback models for drawing/vision analysis, manufacturer …](MASTER_PROMPT.md#L90) | 10A. | Not started | See TASKS.md | Pending |
| FAS-091 | [Store API keys in Windows Credential Manager or an equivalent protected secret store;…](MASTER_PROMPT.md#L91) | 10A. | Not started | See TASKS.md | Pending |
| FAS-092 | [Track tokens, requests, latency, errors and estimated costs by provider, model, user …](MASTER_PROMPT.md#L92) | 10A. | Not started | See TASKS.md | Pending |
| FAS-093 | [Test adapters with mocked responses and authorized live smoke tests. Test invalid cre…](MASTER_PROMPT.md#L93) | 10A. | Not started | See TASKS.md | Pending |
| FAS-096 | [Use Git and a private GitHub repository controlled by the independent project owner. …](MASTER_PROMPT.md#L96) | 10B. | Verified | Private repository and branch | evidence/0.1.0.md |
| FAS-097 | [Use semantic application versioning MAJOR.MINOR.PATCH, beginning at 0.1.0; keep appli…](MASTER_PROMPT.md#L97) | 10B. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-098 | [Protect main with required CI checks and review before merging; use feature branches …](MASTER_PROMPT.md#L98) | 10B. | In progress | Private GitHub Free, draft PR and local hook. Manual review before merge | ADR 005 supersedes paid enforcement. No merge or review claimed. |
| FAS-099 | [Maintain CHANGELOG.md, release notes, architecture decision records, migration histor…](MASTER_PROMPT.md#L99) | 10B. | In progress | AGENTS.md, RELEASE.md, CHANGELOG.md, .github/workflows | tests/repository.test.mjs |
| FAS-100 | [Provide configurable automatic update checks and a manual Check for Updates action. R…](MASTER_PROMPT.md#L100) | 10B. | Not started | See TASKS.md | Pending |
| FAS-101 | [Back up project data before migrations; test upgrade and recovery paths. Support roll…](MASTER_PROMPT.md#L101) | 10B. | Not started | See TASKS.md | Pending |
| FAS-102 | [Exclude API keys, passwords, customer drawings, project databases, proprietary licens…](MASTER_PROMPT.md#L102) | 10B. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-103 | [Release gates: all required tests pass, known critical defects resolved, documentatio…](MASTER_PROMPT.md#L103) | 10B. | Not started | See TASKS.md | Pending |
| FAS-106 | [Unit tests for all formulas and rules; independent hand-calculated engineering exampl…](MASTER_PROMPT.md#L106) | 11. | Not started | See TASKS.md | Pending |
| FAS-107 | [Explicit fixtures for: insufficient scale, missing ceiling height, mixed-vendor incom…](MASTER_PROMPT.md#L107) | 11. | Not started | See TASKS.md | Pending |
| FAS-108 | [Cross-check critical calculations independently and have qualified fire alarm profess…](MASTER_PROMPT.md#L108) | 11. | Not started | See TASKS.md | Pending |
| FAS-109 | [Security: least privilege, encrypted sensitive data where appropriate, secure local c…](MASTER_PROMPT.md#L109) | 11. | Not started | See TASKS.md | Pending |
| FAS-110 | [Performance: responsive pan/zoom on large PDFs, cancellable background analysis, clea…](MASTER_PROMPT.md#L110) | 11. | Not started | See TASKS.md | Pending |
| FAS-113 | [Create private GitHub repository (or local Git pending authorization), branch protect…](MASTER_PROMPT.md#L113) | 12. | Verified | M1 development foundation with owner-approved manual review procedure | ADR 005, evidence/m1-review.md and evidence/recovery.md. Office release acceptance remains open. |
| FAS-114 | [Implement real PDF/DXF/image import, calibration, multi-floor geometry and editable d…](MASTER_PROMPT.md#L114) | 12. | Awaiting verification | M2 import, identification, calibration, geometry, revisions and print implementation | tests/import.spec.ts, geometry.spec.ts, revisions.spec.ts, workspace.spec.ts and evidence/m2.md. Hosted Windows checks passed; independent review pending. |
| FAS-115 | [Implement catalog/provenance, deterministic electrical engine, rules infrastructure, …](MASTER_PROMPT.md#L115) | 12. | In progress | M3 source-first catalog, deterministic electrical and rules design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Written specification awaiting owner review; implementation not started. |
| FAS-116 | [Implement device placement, AI-assisted routing, manual editing/locking, automatic re…](MASTER_PROMPT.md#L116) | 12. | Not started | See TASKS.md | Pending |
| FAS-117 | [Implement existing-system survey and pathway reuse; architectural revision comparison…](MASTER_PROMPT.md#L117) | 12. | Not started | See TASKS.md | Pending |
| FAS-118 | [Implement vector drawing sheets, template editor, material pick list, programming wor…](MASTER_PROMPT.md#L118) | 12. | Not started | See TASKS.md | Pending |
| FAS-119 | [Add manufacturer research/update pipeline, AHJ discovery, configurable local/cloud AI…](MASTER_PROMPT.md#L119) | 12. | Not started | See TASKS.md | Pending |
| FAS-120 | [Run professional validation, security/performance/reliability tests, documentation, s…](MASTER_PROMPT.md#L120) | 12. | Not started | See TASKS.md | Pending |
| FAS-122 | [Deliver functioning increments, not a huge untested code dump. At every milestone sup…](MASTER_PROMPT.md#L122) | 12. | Not started | See TASKS.md | Pending |
| FAS-125 | [The complete core design workflow must operate without an AI provider, API key, inter…](MASTER_PROMPT.md#L125) | 13. | Not started | See TASKS.md | Pending |
| FAS-128 | [Determine conductor gauge and count per circuit and route segment using circuit funct…](MASTER_PROMPT.md#L128) | 14. | Not started | See TASKS.md | Pending |
| FAS-129 | [Determine applicable cable classifications (including FPL, FPLR, FPLP and other permi…](MASTER_PROMPT.md#L129) | 14. | Not started | See TASKS.md | Pending |
| FAS-130 | [Prefer verified existing pathways for modifications, checking available capacity, acc…](MASTER_PROMPT.md#L130) | 14. | Not started | See TASKS.md | Pending |
| FAS-131 | [Calculate horizontal routing, vertical transitions, device drops, service loops and c…](MASTER_PROMPT.md#L131) | 14. | Not started | See TASKS.md | Pending |
| FAS-132 | [Show circuit IDs, wire specifications and routing on the drawings. Include a dedicate…](MASTER_PROMPT.md#L132) | 14. | Not started | See TASKS.md | Pending |
| FAS-133 | [Automatically recalculate all affected results after manual edits. Test mixed plenum/…](MASTER_PROMPT.md#L133) | 14. | Not started | See TASKS.md | Pending |
| FAS-136 | [The following are mandatory catalog research and validation targets, not assertions o…](MASTER_PROMPT.md#L136) | 15. | In progress | M3 initial candidate and production-coverage gap matrix | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Four panel candidates and one exact NAC candidate are source gated; all production targets remain in scope. |
| FAS-139 | [Potter: IPA, AFC, PFC.](MASTER_PROMPT.md#L139) | 15. | In progress | Owner-requested Potter IPA-4000 and PFC-4064 source gates; AFC remains a coverage gap | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Official IPA-4000 document leads found; no verified catalog record or NAC pairing yet. |
| FAS-140 | [Fire-Lite: ES, MS.](MASTER_PROMPT.md#L140) | 15. | In progress | Fire-Lite ES-200X source gate; ES-200XP applicability separate | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. No verified catalog record yet. |
| FAS-141 | [Silent Knight: 6000 series.](MASTER_PROMPT.md#L141) | 15. | In progress | Silent Knight 6700 source and regional-lifecycle gates | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Companion documents and regional status unresolved. |
| FAS-142 | [NOTIFIER: INSPIRE, ONYX.](MASTER_PROMPT.md#L142) | 15. | Not started | See TASKS.md | Pending |
| FAS-143 | [Edwards: EST4, EST3, iO.](MASTER_PROMPT.md#L143) | 15. | Not started | See TASKS.md | Pending |
| FAS-144 | [Simplex: 4007ES, 4010ES, 4100ES.](MASTER_PROMPT.md#L144) | 15. | Not started | See TASKS.md | Pending |
| FAS-145 | [Siemens: Cerberus PRO, Desigo Fire Safety.](MASTER_PROMPT.md#L145) | 15. | Not started | See TASKS.md | Pending |
| FAS-146 | [Bosch: FPA, FPD.](MASTER_PROMPT.md#L146) | 15. | Not started | See TASKS.md | Pending |
| FAS-147 | [Mircom: FX, FleX-Net.](MASTER_PROMPT.md#L147) | 15. | Not started | See TASKS.md | Pending |
| FAS-148 | [Kidde: VS series.](MASTER_PROMPT.md#L148) | 15. | Not started | See TASKS.md | Pending |
| FAS-149 | [Fike: CyberCat.](MASTER_PROMPT.md#L149) | 15. | Not started | See TASKS.md | Pending |
| FAS-150 | [Hochiki: FireNET.](MASTER_PROMPT.md#L150) | 15. | Not started | See TASKS.md | Pending |
| FAS-151 | [Gamewell-FCI: E3, S3.](MASTER_PROMPT.md#L151) | 15. | Not started | See TASKS.md | Pending |
| FAS-152 | [Honeywell: Farenhyt.](MASTER_PROMPT.md#L152) | 15. | Not started | See TASKS.md | Pending |
| FAS-154 | [Notification, detection, accessories, power and communications targets: System Sensor…](MASTER_PROMPT.md#L154) | 15. | In progress | Potter HS-24WR exact NAC candidate and preferred IPA-4000 pairing | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Official appliance and compatibility-document leads found; all facts and pairing remain gated. |
| FAS-156 | [For every enabled model, retain official source documentation, revision, electrical s…](MASTER_PROMPT.md#L156) | 15. | In progress | Source-gated enabled-model evidence and administrator correction design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Implementation and source validation pending. |
| FAS-159 | [Evaluate multiple feasible equipment configurations using deterministic constraints. …](MASTER_PROMPT.md#L159) | 16. | Not started | See TASKS.md | Pending |
| FAS-160 | [Generate independent alternative design branches from a saved baseline, including cro…](MASTER_PROMPT.md#L160) | 16. | Not started | See TASKS.md | Pending |
| FAS-161 | [Automatically assign addresses in practical wiring-route order where manufacturer rul…](MASTER_PROMPT.md#L161) | 16. | Not started | See TASKS.md | Pending |
| FAS-164 | [Provide independently toggleable floor-plan overlays for smoke and heat detection, vi…](MASTER_PROMPT.md#L164) | 17. | Not started | See TASKS.md | Pending |
| FAS-165 | [Provide a simple project health dashboard covering coverage, battery sizing, voltage …](MASTER_PROMPT.md#L165) | 17. | Not started | See TASKS.md | Pending |
| FAS-168 | [Track current, discontinued, obsolete and superseded equipment with official source, …](MASTER_PROMPT.md#L168) | 18. | Not started | See TASKS.md | Pending |
| FAS-169 | [Suggest verified compatible replacements when equipment is discontinued or user ident…](MASTER_PROMPT.md#L169) | 18. | Not started | See TASKS.md | Pending |
| FAS-170 | [Encode model-specific topology and T-tap restrictions, maximum circuit resistance and…](MASTER_PROMPT.md#L170) | 18. | Not started | See TASKS.md | Pending |
| FAS-173 | [Provide an interactive, offline logical simulation of initiating events (smoke, manua…](MASTER_PROMPT.md#L173) | 19. | Not started | See TASKS.md | Pending |
| FAS-174 | [Implement a separate verification path for critical design results, independent of th…](MASTER_PROMPT.md#L174) | 19. | Not started | See TASKS.md | Pending |
| FAS-177 | [Generate an organized shop drawing/submittal package with cover/index, drawings, calc…](MASTER_PROMPT.md#L177) | 20. | Not started | See TASKS.md | Pending |
| FAS-178 | [Provide editable reusable design profiles for apartments, warehouses, churches, schoo…](MASTER_PROMPT.md#L178) | 20. | Not started | See TASKS.md | Pending |
| FAS-181 | [Import electrical specifications, Division 28/fire alarm specifications, relevant add…](MASTER_PROMPT.md#L181) | 21. | Not started | See TASKS.md | Pending |
| FAS-182 | [Provide a requirement matrix linking each verified requirement to design elements, co…](MASTER_PROMPT.md#L182) | 21. | Not started | See TASKS.md | Pending |
| FAS-183 | [AI may assist extraction and interpretation, but provide offline text search, manual …](MASTER_PROMPT.md#L183) | 21. | Not started | See TASKS.md | Pending |
| FAS-186 | [All features in Sections 16–21 are mandatory first-production-release requirements, n…](MASTER_PROMPT.md#L186) | 22. | Not started | See TASKS.md | Pending |
| FAS-187 | [Demonstrate offline optimization, alternative design isolation, address locking, cove…](MASTER_PROMPT.md#L187) | 22. | Not started | See TASKS.md | Pending |
| FAS-190 | [Intended development agent: Astra 6.3, as selected by the project owner. These instru…](MASTER_PROMPT.md#L190) | 23. | Not started | See TASKS.md | Pending |
| FAS-191 | [Accuracy, safety, reliability and completeness take priority over development speed a…](MASTER_PROMPT.md#L191) | 23. | Not started | See TASKS.md | Pending |
| FAS-192 | [Assign every approved requirement a stable unique ID. Maintain a traceability matrix …](MASTER_PROMPT.md#L192) | 23. | In progress | Root records | See HANDOFF.md |
| FAS-193 | [Maintain repository-root `AGENTS.md` (mandatory agent instructions and session recove…](MASTER_PROMPT.md#L193) | 23. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-194 | [At the start of every development session, including after context resets or agent ha…](MASTER_PROMPT.md#L194) | 23. | Not started | See TASKS.md | Pending |
| FAS-195 | [Never remove, simplify, defer, replace or otherwise reduce approved functionality wit…](MASTER_PROMPT.md#L195) | 23. | Not started | See TASKS.md | Pending |
| FAS-196 | [Run relevant automated tests after every significant change, and full applicable regr…](MASTER_PROMPT.md#L196) | 23. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-197 | [Independently validate critical engineering calculations and rule outcomes against au…](MASTER_PROMPT.md#L197) | 23. | Not started | See TASKS.md | Pending |
| FAS-198 | [Commit and push every completed, tested milestone to the authorized private GitHub re…](MASTER_PROMPT.md#L198) | 23. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-199 | [No fake functionality: no placeholder calculations, fabricated compliance outcomes, n…](MASTER_PROMPT.md#L199) | 23. | Not started | See TASKS.md | Pending |
| FAS-200 | [Before declaring production readiness, audit every original requirement and approved …](MASTER_PROMPT.md#L200) | 23. | Not started | See TASKS.md | Pending |
| FAS-203 | [Complete source repository and architecture documentation.](MASTER_PROMPT.md#L203) | FINAL | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-204 | [Windows installer, runnable offline standalone application, shared installable PWA, a…](MASTER_PROMPT.md#L204) | FINAL | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-205 | [Seeded, source-traceable manufacturer catalog with verification status.](MASTER_PROMPT.md#L205) | FINAL | Not started | See TASKS.md | Pending |
| FAS-206 | [Versioned code/rules framework and licensed-source integration strategy.](MASTER_PROMPT.md#L206) | FINAL | Not started | See TASKS.md | Pending |
| FAS-207 | [Example new-construction and existing-system projects.](MASTER_PROMPT.md#L207) | FINAL | Verified | src/sample.ts | tests/workspace.spec.ts |
| FAS-208 | [Example professional vector PDF drawing set, separate review report, pick list export…](MASTER_PROMPT.md#L208) | FINAL | Not started | See TASKS.md | Pending |
| FAS-209 | [Automated test suite, independent calculation validation record, manual QA checklist,…](MASTER_PROMPT.md#L209) | FINAL | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-210 | [User guide, administrator/backup guide, developer guide, and roadmap for further mobi…](MASTER_PROMPT.md#L210) | FINAL | Not started | See TASKS.md | Pending |
| FAS-213 | [Sections 26–27 installer/resource verification, secure deployment and cybersecurity r…](MASTER_PROMPT.md#L213) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-214 | [Sections 23–25 development governance, PWA-first deployment, browser/standalone parit…](MASTER_PROMPT.md#L214) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-215 | [Sections 16–22 are also mandatory acceptance gates.](MASTER_PROMPT.md#L215) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-216 | [Offline automatic design, full wire engineering and takeoff, and verified first-relea…](MASTER_PROMPT.md#L216) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-217 | [A user can install the app on Windows, create a project, import/calibrate plans, choo…](MASTER_PROMPT.md#L217) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-219 | [START NOW: Inspect the available development environment, select and justify the stac…](MASTER_PROMPT.md#L219) | DEFINITION | Not started | See TASKS.md | Pending |
| FAS-223 | [Build one responsive web interface, installable as a Progressive Web App where suppor…](MASTER_PROMPT.md#L223) | 24. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-224 | [Standalone mode: Windows installer bundles the web interface, local engineering backe…](MASTER_PROMPT.md#L224) | 24. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-225 | [Server mode: deliver a documented self-hosted deployment for an authorized organizati…](MASTER_PROMPT.md#L225) | 24. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-226 | [Share engineering logic, versioned API contracts, project schema, validation, interfa…](MASTER_PROMPT.md#L226) | 24. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-227 | [Cache application assets safely; clearly distinguish offline cached viewing from engi…](MASTER_PROMPT.md#L227) | 24. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-228 | [Keep Simple mode default, common tasks within two or three clicks after project setup…](MASTER_PROMPT.md#L228) | 24. | In progress | src/Editor.tsx, main.tsx, Sheet.tsx | tests/workspace.spec.ts |
| FAS-229 | [Evaluate React/TypeScript, .NET, WebGL, SQLite, PostgreSQL and Tauri or equivalent te…](MASTER_PROMPT.md#L229) | 24. | Not started | See TASKS.md | Pending |
| FAS-230 | [First-release acceptance requires actual standalone Windows offline operation, self-h…](MASTER_PROMPT.md#L230) | 24. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-233 | [Implement an integrated update manager in the initial Windows release. Use GitHub Rel…](MASTER_PROMPT.md#L233) | 25. | Not started | See TASKS.md | Pending |
| FAS-234 | [Maintain development, beta and stable channels; stable releases require owner approva…](MASTER_PROMPT.md#L234) | 25. | Not started | See TASKS.md | Pending |
| FAS-235 | [Every proposed release, including patches, hotfixes, installer changes and data/schem…](MASTER_PROMPT.md#L235) | 25. | Not started | See TASKS.md | Pending |
| FAS-236 | [Before release, test backups and verified restoration, schema migrations, existing pr…](MASTER_PROMPT.md#L236) | 25. | Not started | See TASKS.md | Pending |
| FAS-237 | [Require verified pre-upgrade backups and safe rollback or restoration of the previous…](MASTER_PROMPT.md#L237) | 25. | Not started | See TASKS.md | Pending |
| FAS-238 | [Automate upgrade regression tests in CI using Windows environments with actual prior …](MASTER_PROMPT.md#L238) | 25. | In progress | windows, server/profile.ts and scripts/package.mjs | windows/verify-installer.ps1, windows/test-profile.ps1, tests/profile.test.mjs |
| FAS-239 | [Release-blocking gate: no user-facing update may be published or offered through the …](MASTER_PROMPT.md#L239) | 25. | Not started | See TASKS.md | Pending |
| FAS-242 | [Deliver a guided Windows bootstrapper that checks OS compatibility, architecture, sto…](MASTER_PROMPT.md#L242) | 26. | In progress | windows, server/profile.ts and scripts/package.mjs | windows/verify-installer.ps1, windows/test-profile.ps1, tests/profile.test.mjs |
| FAS-243 | [At installation, check the authorized GitHub Releases distribution endpoint for the l…](MASTER_PROMPT.md#L243) | 26. | Not started | See TASKS.md | Pending |
| FAS-244 | [Maintain a versioned required-resource manifest identifying each dependency, manufact…](MASTER_PROMPT.md#L244) | 26. | Not started | See TASKS.md | Pending |
| FAS-245 | [Ship a complete offline installer/resource bundle containing all legally redistributa…](MASTER_PROMPT.md#L245) | 26. | Not started | See TASKS.md | Pending |
| FAS-246 | [Provide an in-app Update Center with independent status, last successful check, insta…](MASTER_PROMPT.md#L246) | 26. | Not started | See TASKS.md | Pending |
| FAS-247 | [Stage and validate resource updates independently of software releases. Never automat…](MASTER_PROMPT.md#L247) | 26. | Not started | See TASKS.md | Pending |
| FAS-248 | [Acceptance tests must exercise the actual installer and updater on clean and populate…](MASTER_PROMPT.md#L248) | 26. | Not started | See TASKS.md | Pending |
| FAS-252 | [Treat customer architectural drawings, fire alarm designs, system configurations, cre…](MASTER_PROMPT.md#L252) | 27. | Not started | See TASKS.md | Pending |
| FAS-253 | [Require authenticated HTTPS for remote access, valid certificate verification and sec…](MASTER_PROMPT.md#L253) | 27. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-254 | [Support MFA in the first release, enforce it for privileged and internet-facing accou…](MASTER_PROMPT.md#L254) | 27. | In progress | server/api.ts, office.ts, accounts.ts, archives.ts and shared workspace | tests/office.test.mjs, interrupt.test.mjs, history.spec.ts and evidence/m1.md |
| FAS-255 | [Protect databases and backups with appropriate encryption at rest, restricted service…](MASTER_PROMPT.md#L255) | 27. | In progress | server/archives.ts and DATABASE.md | tests/archives.test.mjs |
| FAS-256 | [Validate file uploads by type, size and content; isolate document parsing and renderi…](MASTER_PROMPT.md#L256) | 27. | Not started | See TASKS.md | Pending |
| FAS-257 | [Automate security checks in GitHub Actions for significant changes and every candidat…](MASTER_PROMPT.md#L257) | 27. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-258 | [Provide an administrator-only Security Dashboard displaying failed login attempts, ac…](MASTER_PROMPT.md#L258) | 27. | In progress | server/accounts.ts, factors.ts, api.ts and src/Accounts.tsx | tests/accounts.test.mjs, accounts.spec.ts and evidence/m1.md |
| FAS-259 | [Maintain SECURITY.md with vulnerability reporting, responsible disclosure, incident r…](MASTER_PROMPT.md#L259) | 27. | Not started | See TASKS.md | Pending |
| FAS-260 | [Mandatory release gate: no production release or update may ship with unresolved crit…](MASTER_PROMPT.md#L260) | 27. | Not started | See TASKS.md | Pending |
| FAS-263 | [Default application engineering design policy: reserve at least 10% of applicable usa…](MASTER_PROMPT.md#L263) | 28. | In progress | Existing Decimal reserve calculations and M3 separated-policy design | tests/electrical.test.mjs, tests/worksheet.spec.ts and docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Existing arithmetic verified; M3 implementation and professional review pending. |
| FAS-264 | [Model complex ceilings including beams, slopes, pockets, high ceilings and obstructio…](MASTER_PROMPT.md#L264) | 28. | Not started | See TASKS.md | Pending |
| FAS-265 | [Support voice evacuation design including speaker tap settings, amplifier and circuit…](MASTER_PROMPT.md#L265) | 28. | Not started | See TASKS.md | Pending |
| FAS-266 | [Detect conflicts among architectural plans, electrical and Division 28 specifications…](MASTER_PROMPT.md#L266) | 28. | Not started | See TASKS.md | Pending |
| FAS-269 | [Provide selectable PDF layers for architectural background, devices, wiring, addresse…](MASTER_PROMPT.md#L269) | 29. | Not started | See TASKS.md | Pending |
| FAS-270 | [Generate applicable mounting and wiring details from verified manufacturer and projec…](MASTER_PROMPT.md#L270) | 29. | Not started | See TASKS.md | Pending |
| FAS-271 | [Compare any two saved design revisions, including geometry, devices, routes, calculat…](MASTER_PROMPT.md#L271) | 29. | Not started | See TASKS.md | Pending |
| FAS-272 | [Import AHJ reviewer comments and attachments, associate them with sheets/devices, ass…](MASTER_PROMPT.md#L272) | 29. | Not started | See TASKS.md | Pending |
| FAS-273 | [Convert authorized, field-verified installation changes into as-built/record drawings…](MASTER_PROMPT.md#L273) | 29. | Not started | See TASKS.md | Pending |
| FAS-276 | [Maintain verified legacy equipment libraries for existing-system modifications, inclu…](MASTER_PROMPT.md#L276) | 30. | In progress | Pinned historical equipment and project evidence-snapshot design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only; legacy library not implemented. |
| FAS-277 | [Compare manufacturer document revisions and identify changed specifications with exac…](MASTER_PROMPT.md#L277) | 30. | In progress | Immutable source/package comparison and staged-impact design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only. |
| FAS-278 | [Monitor authoritative manufacturer and applicable official recall notices; notify aut…](MASTER_PROMPT.md#L278) | 30. | Not started | See TASKS.md | Pending |
| FAS-279 | [Provide administrator catalog correction workflows and custom equipment records, with…](MASTER_PROMPT.md#L279) | 30. | In progress | Administrator correction, custom-record, audit and rollback design | docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md. Design only. |
| FAS-282 | [Implement automatic crash/power-loss recovery with transactional saves and recoverabl…](MASTER_PROMPT.md#L282) | 31. | Not started | See TASKS.md | Pending |
| FAS-283 | [Test complete standalone core design with network access disconnected, including gene…](MASTER_PROMPT.md#L283) | 31. | Not started | See TASKS.md | Pending |
| FAS-286 | [Provide a contextual Why is this here? action for devices, cables, modules, power sup…](MASTER_PROMPT.md#L286) | 32. | Not started | See TASKS.md | Pending |
| FAS-287 | [Record structured decision provenance during deterministic design and manual edits; e…](MASTER_PROMPT.md#L287) | 32. | Not started | See TASKS.md | Pending |
| FAS-290 | [Deliver a documented, versioned Model Context Protocol server backed by the same auth…](MASTER_PROMPT.md#L290) | 33. | Not started | See TASKS.md | Pending |
| FAS-291 | [Expose typed, validated tools for creating/opening authorized projects, importing pla…](MASTER_PROMPT.md#L291) | 33. | Not started | See TASKS.md | Pending |
| FAS-292 | [External agents receive individual identities, scoped project permissions and least-p…](MASTER_PROMPT.md#L292) | 33. | Not started | See TASKS.md | Pending |
| FAS-293 | [Document tool schemas, supported protocol versions, configuration, authentication, pe…](MASTER_PROMPT.md#L293) | 33. | Not started | See TASKS.md | Pending |
| FAS-294 | [Preserve a vendor-neutral future integration path for external business management pl…](MASTER_PROMPT.md#L294) | 33. | Not started | See TASKS.md | Pending |
| FAS-297 | [All requirements in Sections 28–33 are mandatory first-production-release scope unles…](MASTER_PROMPT.md#L297) | 34. | Not started | See TASKS.md | Pending |
| FAS-301 | [Treat this as the project owner's independently funded personal venture, not an emplo…](MASTER_PROMPT.md#L301) | 35. | Not started | See TASKS.md | Pending |
| FAS-302 | [Keep source repositories, hosting, build/signing infrastructure, development accounts…](MASTER_PROMPT.md#L302) | 35. | Not started | See TASKS.md | Pending |
| FAS-303 | [Preserve the owner's ability to independently license, sell, distribute and maintain …](MASTER_PROMPT.md#L303) | 35. | Not started | See TASKS.md | Pending |
| FAS-304 | [Provide configurable organization branding and reusable templates without hardcoded c…](MASTER_PROMPT.md#L304) | 35. | Not started | See TASKS.md | Pending |
| FAS-305 | [Keep APIs and MCP vendor-neutral. Preserve all approved engineering, security, instal…](MASTER_PROMPT.md#L305) | 35. | Not started | See TASKS.md | Pending |
| FAS-310 | [Begin both the master specification and initial application development at version 0.…](MASTER_PROMPT.md#L310) | 36. | Verified | package.json and MASTER_PROMPT.md | evidence/0.1.0.md |
| FAS-311 | [Deliver tested incremental development milestones in the 0.x series. Use patch increm…](MASTER_PROMPT.md#L311) | 36. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-312 | [Keep all previously approved first-production-release requirements mandatory. They ma…](MASTER_PROMPT.md#L312) | 36. | Not started | See TASKS.md | Pending |
| FAS-313 | [Development builds and internal test releases must be clearly labeled pre-production …](MASTER_PROMPT.md#L313) | 36. | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-314 | [Version 1.0.0 is reserved for the first production-ready release, only after all mand…](MASTER_PROMPT.md#L314) | 36. | Not started | See TASKS.md | Pending |
| FAS-319 | [Before substantial application development, establish the independently owned private…](MASTER_PROMPT.md#L319) | 37.1 | In progress | Continuity records | See AGENTS.md |
| FAS-322 | [Checkpoint after each meaningful task, before major architectural changes or database…](MASTER_PROMPT.md#L322) | 37.2 | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-325 | [Assign stable unique IDs to every approved requirement, map them to tasks, implementa…](MASTER_PROMPT.md#L325) | 37.3 | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-328 | [At every new session, read AGENTS.md, MASTER_PROMPT.md, REQUIREMENTS.md, PROGRESS.md,…](MASTER_PROMPT.md#L328) | 37.4 | In progress | See TASKS.md and docs | evidence/0.1.0.md |
| FAS-331 | [Break work into bounded milestones; load relevant source and supporting documentation…](MASTER_PROMPT.md#L331) | 37.5 | Not started | See TASKS.md | Pending |
| FAS-334 | [Maintain an automatically generated, repository-visible development status dashboard …](MASTER_PROMPT.md#L334) | 37.6 | In progress | scripts/status.mjs and scripts/results.mjs | tests/repository.test.mjs and evidence/recovery.md |
| FAS-337 | [Demonstrate a fresh agent/session with no prior conversation recovering the project f…](MASTER_PROMPT.md#L337) | 37.7 | In progress | Hosted clone and offline reconciliation, fresh maintainer review | evidence/recovery.md. Direct workstation clone still unavailable. |
