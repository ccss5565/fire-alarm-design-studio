# M6 spatial device placement — design specification (draft for owner approval)

December 17, 2026 · application `0.9.0` (draft) · source specification `0.1.0` ·
project schema `1` (no migration)

## 1. Purpose and milestone position

New-construction priority slice (owner direction December 17, 2026: focus on new
construction; existing-system remainders stay deferred but shipped 0.7.0 survey
capabilities remain). The M4 smoke-placement milestone proved the placement
engine for smoke detectors only (`device.kind !== 'S'` is the current gate).
This slice extends spatial awareness to the remaining coverage device families
and makes coverage *visible* on the plan.

Coverage:

- **FAS-055 (beyond smoke)** — propose placements for heat detectors (H),
  strobes (V), horn/strobes (HS) and pull stations (F) from verified room
  geometry, rule packages and catalog-documented criteria; calculate coverage
  and show gaps.
- **FAS-116 (placement part)** — device placement generalized; AI-assisted
  routing remains out.
- **FAS-164 (partial)** — independently toggleable floor-plan overlays for
  smoke/heat detection and visible notification, with gaps and uncertainty
  shown. The audible-notification overlay is **excluded** (see decision 3).

Explicitly out of scope for 0.9.0:

- Audibility estimation or any audible-coverage claim (requires defensible
  acoustic inputs that do not exist; FAS-055/FAS-164 posture).
- Complex ceiling modeling (beams, slopes, pockets — FAS-264); missing ceiling
  characteristics produce findings, not assumed coverage.
- Travel-distance *compliance* computation for pull stations (requires verified
  egress path geometry); adjacency proposals only, unknowns flagged.
- Control panels (P) — manually placed, no coverage concept.
- Real NFPA/code values and real manufacturer data (rule packages and catalog
  models remain synthetic; production content enablement stays unauthorized).
- AI routing (FAS-058), sheets/PDF (FAS-068+), and all release gates.

## 2. Owner design decisions (drafted December 17, 2026 — awaiting owner approval)

1. **One engine, per-family strategies.** Smoke/heat keep the proven
   spacing-grid strategy (smoke path untouched); strobes/horn-strobes use
   wall-mounted coverage placement driven by the catalog model's documented
   visible-coverage rating; pull stations use exit-adjacency placement.
2. **No invented values anywhere.** Every spacing, coverage and distance
   parameter comes from installed rule packages or catalog-documented model
   ratings (synthetic `TEST-*` until verified content is enabled). A missing
   parameter blocks the proposal with an actionable finding — never a default,
   never an assumption.
3. **No audibility claims.** Horn/strobe placement addresses **visible**
   coverage only. Audible notification is always flagged unknown; no audible
   overlay, no dB figures, no exceptions in this version.
4. **Coverage is shown honestly.** Per-family overlay toggles render computed
   coverage and **gaps** on the sheet; unknown or uncomputable coverage is
   depicted as unknown — never shaded as verified (FAS-164).
5. **Same interaction contract as M4.** Ghost preview, complete deterministic
   rationale, Accept/Modify/Reject/Undo, sealed placement decisions,
   server-authoritative acceptance. Manual locks and edits keep surviving
   recalculation.
6. **Available in Simple mode.** Placement is a core new-construction action;
   no Advanced gating (contrast with remodel-only survey marking).

## 3. Architecture

### 3.1 Family strategies (`shared/placement.ts`)

The current rectangle-room spacing engine is refactored behind a per-family
strategy registry — the smoke code path is preserved verbatim as the smoke/heat
strategy (regression safety), with spacing parameters read per family from the
rule package. New strategies:

- **Strobe wall coverage (V, HS):** candidate wall positions on the confirmed
  room rectangle are evaluated so the union of per-device coverage areas
  (from the catalog model's documented rating, in the plan's calibrated units)
  covers the room; proposal minimizes device count, then reports uncovered
  regions as gaps. Missing model rating → finding, no proposal.
- **Pull station exit adjacency (F):** proposals adjacent to user-marked exit
  doors (existing door concept); rooms without marked exits produce a finding
  requesting exit identification — never a guessed position.

### 3.2 Data and rules

- Rule package schema gains additive per-family parameter groups (heat spacing;
  strobe strategy parameters; pull-station adjacency radius). Packages remain
  versioned, sealed catalog content.
- Catalog device models gain an additive optional **visible-coverage rating**
  (synthetic documentation). Absent = unknown = blocks coverage placement with
  a finding (decision 2).
- Placement decisions extend `shared/placementDecisions.ts` with per-family
  proposal/acceptance payloads on the existing sealed-envelope machinery; the
  server placement intent validates strategy-specific postconditions with the
  same structural-equality acceptance as today.

### 3.3 Coverage overlays (`src/Sheet.tsx`, `src/Editor.tsx`)

A toggleable **Coverage** layer per family (smoke/heat detection, visible
notification) renders computed coverage geometry and gap regions on canvas and
print with legend entries. Overlay state is a view preference, not project
data. Uncomputable coverage (missing inputs) renders as a flagged unknown
region/label, never as coverage. The existing Review issue aggregation gains
placement-blocking findings and stale-after-edit marking reuses the current
stale machinery.

### 3.4 UI entry

The **Place smoke detectors** toolbar action becomes **Place devices** with the
family chooser (smoke, heat, strobe, horn/strobe, pull station); the Placement
dialog, ghost preview and rationale panel generalize per family. Simple and
Advanced modes both offered (decision 6).

## 4. Error handling

Missing model rating, missing rule parameters, unmarked exits, uncalibrated or
unconfirmed room geometry: actionable findings, no proposal. Failed acceptance
keeps the staged preview for retry (M4 precedent). Stale decisions after room
or model edits are marked stale immediately. Server rejects out-of-strategy,
tampered or replayed payloads as today.

## 5. Testing

- Node: per-family strategy determinism, spacing/coverage postconditions,
  missing-parameter findings; acceptance builder; server intent (valid accept;
  rejected: unknown model rating, tampered payload, replay, read-only).
- Chromium: per-family ghost preview → accept → persistence across reload;
  coverage overlay toggles with gaps visible; missing-rating and unmarked-exit
  findings; reject/undo; Simple-mode completion; read-only user blocked.
- Full gates before any merge consideration: TypeScript, production build, full
  Node suite, full Chromium suite with zero skips, status/diff checks, hosted
  Windows runs, fresh-clone recovery with interrupted/disconnected rehearsals,
  owner synthetic acceptance checklist, and a separate draft PR for 0.9.0.
  Independent software/security review happens once per release on the release
  candidate (ADR 006).

## 6. Non-goals and gates

This specification authorizes no implementation by itself; a separately approved
test-first implementation plan follows. No merge, release, migration,
installation, production NFPA content, real-equipment enablement, or
professional approval is authorized by this document. The acceptance-only
`STUDIO_FACTOR=off` bypass remains off by default and must not ship enabled.

## 7. Amendment 1 (December 17, 2026, owner directive before plan approval)

Owner directive: handle ceiling-mount horn strobes, and know where low-frequency
horns are required.

- **Mounting is model-documented.** Catalog strobe/horn-strobe models carry a
  mounting fact (`mounting`: `wall` | `ceiling`). The placement engine has two
  strobe strategies: `wall-strobe-coverage` (wall positions) and
  `ceiling-strobe-coverage` (centered coverage grid from the model's coverage
  rating). The UI derives the strategy from the selected model's mounting fact;
  a model without mounting documentation cannot be placed (finding, never a
  guess).
- **Sleeping areas require low-frequency appliances.** The placement flow gains
  a user-attested *sleeping area* flag for the room, sealed into the proposal
  inputs (same attestation pattern as the ceiling confirmation). Horn/strobe
  placement in a sleeping-area room requires a model whose documentation
  declares a low-frequency (520 Hz) tone fact; otherwise a blocking finding —
  never a silent substitution. This is a selection constraint only: still no
  audibility, dB or audible-coverage claims anywhere.
- Both facts remain synthetic catalog content (`TEST-*`) until verified
  production content is enabled; the requirement structure and findings ship
  now, real values later.

## 8. Amendment 2 (December 18, 2026, owner directive during acceptance)

Owner acceptance exposed that hand-drawn rooms can never satisfy the placement
engine's exact-rectangle requirement (1e-9 relative tolerance, raw pointer
coordinates, no snapping), and the owner directed: "I would rather not trace a
room ever & the software do it for me", with the constraint that the flow stay
simple and fast.

- **Dimension-entered rooms.** The Drawing section gains **Add room**: the user
  enters width and depth in feet and the software creates an exact rectangular
  Room centered on the sheet (draggable afterward). Axis-aligned construction
  passes `rectangleFrame` by design. The tool requires a calibrated floor
  (confirmed scale) and is disabled for read-only users. The freehand Trace
  room tool remains for drawing non-rectangular geometry.
- **Automatic room detection from imported plans** is a separate,
  owner-directed future milestone with parallel-agent execution explicitly
  authorized ("I want this! And Swarm it!"); it requires its own specification,
  plan and acceptance cycle and is not part of this milestone. Detection also
  infers the room *type* from plan evidence (for example, dwelling + window +
  closet ⇒ likely bedroom). The inference is an evidence-assisted suggestion
  that the user confirms, never a silent code conclusion.
- **Room requirements engine.** The owner directed that the software identify
  exactly what each room requires, with code citations ("it didn't tell me
  exactly what needed to be in that room. Thats the whole point of this
  software"). Confirmed room types feed this proposed future engine. It is
  proposed to follow the M7 manufacturer-data milestone; its priority remains
  to be confirmed by the owner, and it is not part of this milestone.
- **Acceptance-environment seeding (not product behavior).** The owner
  acceptance walkthrough also exposed that UI-created projects cannot reach a
  proposal in a fresh profile: placement requires installed reviewed rule
  packages (selected explicitly in the panel) and a resolved project code
  profile, and no adoption UI exists yet. The acceptance environment is
  therefore seeded with the same synthetic fixtures the browser suites use —
  five placement rule packages with synthetic G3/G4 attestations, a four-model
  synthetic notification-appliance catalog (wall strobe, ceiling horn/strobe,
  low-frequency and standard-tone wall horn/strobes), and one synthetic sample
  project with a resolved synthetic code profile and calibrated floor. Seeding
  is recorded in evidence/spatial.md; no production content, no product change,
  no weakening of the code-profile or reviewed-package gates.
