# Existing-System Survey (0.7.0) — Written Design Specification

Date: December 17, 2026
Status: Awaiting owner written-specification approval
Branch: `dev/0.7.0-incomplete` (created at verified, remote-matched parent `e64d582`)
Application/source specification/project schema after implementation: `0.7.0` / `0.1.0` / `1` — no migration.

## 1. Purpose and milestone position

This is the first slice of milestone M5 in the TASKS.md build order (survey, revisions,
correction and record workflow). It covers field capture of an existing fire alarm
system on a calibrated floor plan, consistent existing/new/relocated/demolished
marking, and capture of existing pathways as evidence.

Requirement coverage:

- **FAS-063 (partial)** — dedicated survey workflow capturing installed devices with
  model, address, circuit, location, notes, existing pathways and confidence. The
  **photos** element is explicitly **deferred to a post-release version** by owner
  decision (December 17, 2026); FAS-063 remains partially open until photos ship.
- **FAS-064 (partial)** — existing/new/relocated/demolished marking, consistently in
  the canvas legend and exports. The second half of FAS-064 (evaluate spare capacity
  and verified compatibility before expansions) is **deferred**; it depends on the
  routing engine (FAS-058, not started).
- **FAS-117 (partial)** — existing-system survey capture and pathway capture as
  evidence. Pathway **reuse** in routing is deferred with FAS-058.

Explicitly out of scope for 0.7.0:

- Photo capture and any project binary-attachment store.
- Deficiency capture and the "Existing System Deficiencies — Outside Project Scope"
  report section (FAS-065, deferred entirely by owner decision December 17, 2026).
- Converting surveyed devices/pathways into design elements (the reuse bridge),
  spare-capacity evaluation, or any calculation involvement.
- Revision comparison, AHJ comment import, as-built/record drawings (FAS-182/183,
  269–273) — later M5 slices.
- Release, migration, installation on owner/office machines, production NFPA content,
  real-equipment enablement, professional approval — all remain unauthorized.

## 2. Owner design decisions (December 17, 2026)

1. **On-plan survey only.** Survey capture requires an imported, calibrated floor
   plan (M2 capability). No free-form/plan-less capture model; sites without
   electronic plans can import a hand-drawn sketch image and calibrate it.
2. **No photos.** Structured capture only. Photo requirement deferred post-release.
3. **Separate existing-system layer.** Surveyed devices and pathways are never
   members of the design device/circuit arrays and never enter any calculation,
   coverage check, bill of material, or rule evaluation. They are evidence.
4. **No deficiency capture.** FAS-065 deferred entirely.
5. **Capture and mark only.** No reuse/incorporate action in 0.7.0. Surveyed data
   flows nowhere into engineering until a later version adds an explicit reuse
   action with capacity and compatibility evaluation.

## 3. Architecture

Survey data is stored as **additive, digest-sealed, revision-pinned records** inside
the project document — the same pattern already proven by placement decisions and
equipment selections. Alternatives considered and rejected:

- *Extending the design device model with status/layer fields* — rejected: mixes
  unverified field evidence into the gated engineering model, complicates the
  structural-equality and digest semantics equipment/placement rely on, and
  contradicts decision 3.
- *A separate survey database* (like the catalog store) — rejected: survey data is
  per-project and must travel with project export/backup; a second store buys
  nothing.

### 3.1 Data model

A new top-level `survey` section in the project document, sibling to `engineering`,
never inside design arrays. All records are canonical JSON, digest-sealed, additive
and revision-pinned, using the existing canonicalization/integrity machinery
(`shared/canonical.ts` and the placement-decisions precedent).

- **`surveyDevices`** — one sealed record per captured device:
  - `id` (UUID), floor ID, plan coordinates (calibrated plan space)
  - device kind (same kind vocabulary as design devices)
  - `model`: free text, plus an optional reference to an installed catalog model
  - `address`, `circuitId`: optional text captures
  - `notes`: optional text
  - `confidence`: `verified` | `inferred` (default `inferred`; `verified` is always
    an explicit user act)
  - `status`: `existing` | `relocated` | `demolished` (default `existing`)
  - actor, timestamp, base revision, prior-record reference for supersedes
- **`surveyPathways`** — one sealed record per captured pathway:
  - `id` (UUID), floor ID, polyline points (calibrated plan space)
  - `label`, `capacityNote`: text captures
  - `confidence`: `verified` | `inferred`
  - `status`: `existing` | `demolished`
  - actor, timestamp, base revision, prior-record reference for supersedes

**Supersede semantics.** Marking a device relocated/demolished, demolishing a
pathway, or correcting any captured field appends a **new sealed record referencing
the prior record ID** — the same supersede approach as equipment re-apply. The
original capture is never edited or erased; history shows the complete trail. The
current state of the survey layer is the deterministic reduction of the record
chain (latest record per ID wins).

**Design-side marking.** No schema change to design devices: membership in the
design array is definitionally **new**. The canvas legend derives existing (from
survey records) and new (from the design array) automatically. Every existing
engineering digest, equality check and replay path is untouched.

**Missing facts.** Model, address and circuit ID are optional. Absent means
*unknown* and renders as such ("Model unknown"); an absent value is never stored as
an empty string treated as a value, never zero, and never fabricated.

### 3.2 Persistence

Survey capture and marking go through the existing authenticated save pipeline via
a new **`survey` intent**, mirroring the equipment intent (`server/engineering.ts`
pattern):

- positive base revision; editor lease and role checks unchanged
- strict schema validation of every submitted record
- digest recomputation over digest-less content
- whole-project structural equality outside the `survey` section (the submitted
  project may differ from the stored base only inside `survey`)
- at-most-one-of mutual exclusion with the existing upgrade/placement/equipment
  intents
- any validation failure rejects the whole submission; nothing is persisted

**Export/backup/integrity.** The `survey` section rides along in encrypted project
archives unchanged, and offline integrity verification
(`verifyEngineeringIntegrity` family) is extended to verify survey record digests
and supersede chains. A tampered record produces a read-only diagnostic finding;
it never blocks opening the project and is never silently repaired.

### 3.3 User interface

- A **Survey** toolbar button (alongside Equipment) opens survey mode on the
  current floor. If no calibrated floor plan exists, the button explains that a
  plan must be imported and calibrated first; no capture is possible without one.
- Tapping the plan drops an existing-device marker and opens a compact capture
  form: kind, model (free text with optional installed-catalog link), address,
  circuit ID, notes, confidence toggle (default **drawing-inferred**; **verified
  on-site** is an explicit choice). The form stays open after each save for fast
  corridor-walk entry (tap–type–tap–type).
- A pathway polyline tool draws and labels pathways with the same
  verified/inferred confidence.
- Surveyed items render in a distinct existing-system visual style (outline/gray,
  distinct from red design devices) with confidence visible on the marker or its
  label. The canvas legend shows **existing**, **new**, **relocated** and
  **demolished** consistently; the current-sheet SVG/print export (M2 capability)
  carries the same legend marking.
- **Relocated** and **demolished** are explicit per-item actions on surveyed
  devices (and demolished on pathways), each appending a superseding sealed record.
- Viewers (User role, no editor lease) see the survey layer read-only; capture and
  marking controls are disabled, matching the placement UI.
- Cancel/Escape/a failed save keeps the staged capture local and retryable; nothing
  is written until the server accepts the intent (success-only client pattern, as
  with placement and equipment).

## 4. Error handling

- Confidence defaults to `inferred` and is always displayed; `verified` requires an
  explicit user act per record.
- Stale base revision, missing lease, wrong role, malformed records, or a
  structural-equality violation → the server rejects the whole `survey` intent; the
  client preserves the staged capture for retry (one request, no automatic retry).
- Corrupted stored survey records surface as read-only diagnostics via offline
  integrity verification; projects remain openable.
- Uncalibrated or absent floor plan → survey mode unavailable with an explanatory
  message; no free-form fallback exists in 0.7.0.

## 5. Testing

Test-first (red/green) throughout, per project discipline.

- **Node contract tests:** strict survey record parse/reject (unknown
  confidence/status, malformed geometry, missing required fields); digest and seal
  verification; supersede-chain reduction (relocate/demolish chains, no in-place
  mutation, latest-per-ID); server `survey` intent validation (stale revision,
  wrong role, equality violation → rejected, nothing written); intent mutual
  exclusion; encrypted archive round-trip preserving sealed survey bytes; offline
  integrity findings on tampered records.
- **Independent fixtures:** synthetic calibrated floor plan with survey captures;
  expected digests and derived labels computed independently of production helpers.
- **Chromium e2e:** full capture workflow (survey mode entry, tap-place devices,
  fast re-entry, pathway draw); legend rendering of existing/new/relocated/
  demolished in canvas and SVG export; cancel/Escape writes nothing; failed-save
  retry; read-only viewer; persistence across reload; uncalibrated-plan gating.
- **Verification gates before any merge consideration:** TypeScript, production
  build, full Node suite, full Chromium suite with zero skips, status/diff checks,
  hosted Windows runs, fresh-clone recovery with interrupted/disconnected
  rehearsals, owner synthetic acceptance checklist, independent software/security
  review, and a separate draft PR for 0.7.0.

## 6. Non-goals and gates

This specification authorizes no implementation by itself; a separately approved
test-first implementation plan follows. No merge, release, migration, installation,
production NFPA content, real-equipment enablement, or professional approval is
authorized by this document. Existing M3/M4 acceptance and review gates remain
separate. The acceptance-only `STUDIO_FACTOR=off` bypass remains off by default and
must not ship enabled.

## 7. Amendment 1 (December 17, 2026, owner directive during acceptance)

During the owner synthetic acceptance walkthrough (checklist item 4), the owner
directed: relocated/demolished status marking is a remodel & addition concept —
"if I select new construction they should not show in simple." The specification
is amended accordingly:

- The **Mark relocated** and **Mark demolished** actions (devices and pathways)
  are hidden in the Survey panel when the project work type is
  **New construction** and the interface is in **Simple** mode.
- The actions remain available in **Advanced** mode for any work type, and in
  both modes for **Existing system** projects.
- This is presentational only: the sealed record model, the server survey
  intent, the sheet rendering and the four-row legend are unchanged. Records
  marked in Advanced mode or in an Existing system project still render and
  verify identically in Simple mode.
