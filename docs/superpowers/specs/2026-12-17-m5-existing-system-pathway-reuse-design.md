# M5 existing-system pathway reuse — design specification (draft for owner approval)

December 17, 2026 · application `0.8.0` (draft) · source specification `0.1.0` ·
project schema `1` (no migration)

## 1. Purpose and milestone position

Second M5 survey slice, building on the merged 0.7.0 state (`main` merge commit
`61bb2ad4465c2a5124b25391b5b4bd87c587e9c4`). The 0.7.0 specification deferred
exactly one survey capability with an explicit trigger: *"Surveyed data flows
nowhere into engineering until a later version adds an explicit reuse action with
capacity and compatibility evaluation."* This is that version.

Coverage:

- **FAS-117 (reuse half)** — surveyed pathways become reusable by design routes.
  Architectural revision comparison remains in later M5 slices (FAS-182/183).
- **FAS-064 (evaluation half)** — spare-capacity and compatibility evaluation
  before expansions, as documented evidence with unknowns flagged.
- **FAS-059 / FAS-130 (survey-driven part)** — prefer existing **verified**
  pathways first; distinguish field-verified from drawing-inferred; flag unknown
  capacity/accessibility/separation/suitability inputs rather than guessing.

Explicitly out of scope for 0.8.0:

- Photo capture (FAS-063 remainder — deferred post-release by owner decision).
- Deficiency capture (FAS-065 — deferred entirely by owner decision).
- AI routing and automatic route selection (FAS-058, not started); the user
  assigns pathways to routes explicitly.
- Conduit-fill arithmetic with dimensions and cable specifications (no real or
  synthetic cable/dimension data exists yet); capacity evaluation is
  evidence-and-unknowns, not fill math.
- Changes to surveyed-record capture itself (0.7.0 model is untouched).
- Release, migration, installation, production NFPA content, real-equipment
  enablement, professional approval — all remain unauthorized.

## 2. Owner design decisions (drafted December 17, 2026 — awaiting owner approval)

1. **Explicit assignment only.** A design route is linked to a surveyed pathway
   only by a deliberate user action. Surveyed pathways never auto-enter routes,
   and no route is ever silently re-parented.
2. **Verified first, confidence always visible.** The assignment picker lists
   field-verified pathways ahead of drawing-inferred ones and always shows the
   confidence. A route with no assignment is simply a new route — the app never
   assumes an unseen conduit exists (FAS-059).
3. **Evaluation is evidence, not arithmetic.** Assigning a pathway records a
   deterministic evaluation: pathway status (demolished pathways cannot be
   assigned), floor consistency, confidence, and whether a capacity note exists.
   Every unknown (capacity, accessibility, separation, suitability) is flagged
   into the existing Review issue list — never guessed, never defaulted
   (FAS-130).
4. **Reuse is engineering, survey stays evidence.** Reuse decisions live in the
   engineering section as additive, digest-sealed, revision-pinned records that
   *reference* survey pathway records by ID and digest. The 0.7.0 survey section
   is not modified by reuse; captured evidence remains pure.
5. **Remodel context gating, mirroring Amendment 1.** Assignment actions are
   offered for Existing system projects in Simple and Advanced modes; for New
   construction projects they appear only in Advanced mode.
6. **Demolished-after-assignment is surfaced, never erased.** If a pathway in
   use is later marked demolished, the reuse record and route stay; a Review
   issue flags the conflict until the user unassigns (a superseding record).

## 3. Architecture

Same proven pattern as placement decisions, equipment selections and survey
records: canonical JSON, digest-sealed envelopes, additive supersede chains,
revision-pinned, server-authoritative acceptance with whole-project structural
equality. Alternatives considered and rejected:

- *A `pathwayId` field on design routes* — rejected: mutates the design array
  schema and entangles the gated route model with evidence references; a sealed
  side record keeps every existing digest/equality path untouched.
- *Copying pathway geometry into the route* — rejected: duplicates geometry,
  hides the evidence link, and breaks the demolished-later audit trail.
  Rendering follows the reference, not a copy.

### 3.1 Data model

A new additive `pathwayReuses` array inside the existing `engineering` section
(sibling to placement decisions / equipment selections):

- `reuseId` (UUID), `routeId` (design route reference), `floorId`
- `pathwayRecordId` + `pathwayDigest` (pin of the referenced survey record at
  decision time; integrity re-verification detects later tampering)
- `evaluation`: per-check outcomes (`status`, `floor`, `confidence`,
  `capacity-note`) plus the list of flagged `unknowns`
- actor, timestamp, base revision, `supersedes` (unassign and re-assign append;
  nothing is edited or erased)

Current reuse state is the deterministic reduction of the chain (latest record
per `reuseId` wins; at most one current reuse per route). Integrity verification
extends `verifyEngineeringIntegrity` coverage; export/backup carries the records
like every other sealed section.

### 3.2 Persistence

A new `reuse` save intent on the existing authenticated save pipeline:
client-side `buildPathwayReuseAcceptance` (base revision, known route, known
current pathway, pathway not demolished, digest recomputation) and server-side
`validatePathwayReuseAcceptance` with the survey-intent guard set: positive
revision, strict intent/project schemas, identity and base-revision match, clean
stored and submitted integrity, ordered immutability of historical records,
authoritative actor, current base revision, exact structural equality against
the server-derived acceptance, at-most-one-of
upgrade/placement/equipment/survey/reuse, intent-less-change guard, audit
record. Read-only users are rejected as today.

### 3.3 Evaluation and Review surfacing

`shared/pathwayReuse.ts` evaluates deterministically from sealed inputs:
pathway status, floor match, confidence, capacity-note presence. Unknowns
(capacity absent, inferred confidence, plus static accessibility/separation/
suitability flags until those inputs exist) map to Review issues in the existing
editor aggregation (`src/Editor.tsx` `issues`), status
`Requires Professional Review`. No rule-engine changes; no electrical impact —
a reused pathway changes no calculation input.

### 3.4 UI

- Route editing (existing route tools) gains **Assign existing pathway** /
  **Unassign** actions, gated per decision 5; the picker lists the floor's
  current surveyed pathways with label, confidence and capacity note,
  verified first.
- The sheet renders a reused route with a distinct existing-pathway style cue
  and the survey legend gains a **Reused existing pathway** row when present
  (canvas and print share the SVG, per the 0.7.0 precedent).
- The Review dialog lists reuse unknowns and demolished-in-use conflicts.
- A demolished-in-use pathway keeps rendering (struck, per 0.7.0) with the
  conflict flagged; nothing is auto-removed.

## 4. Error handling

Assignment of a demolished, unknown-floor or superseded pathway is rejected
client- and server-side. A failed save keeps the staged selection for retry
(survey precedent). Unassign appends a superseding record; history remains
complete. Integrity findings (digest mismatch, unknown references) surface as
Review issues and block server acceptance of dependent changes, matching the
placement-decision precedent.

## 5. Testing

- Node: reuse contracts (schema, seal/digest, supersede reduction, integrity
  findings) against independent fixtures; acceptance builder; server intent
  (valid accept; rejected: demolished pathway, unknown route/pathway, digest
  tamper, replayed intent, read-only actor, wrong base revision).
- Chromium: assign verified pathway (style + legend + persistence across
  reload); inferred pathway flagged in Review; capacity-note-absent unknowns in
  Review; demolished-after-assignment conflict surfaced; unassign supersedes;
  Simple/New-construction hides assignment while Advanced and Existing system
  show it; export/reopen carries reuse records and verifies independently.
- Full gates before any merge consideration: TypeScript, production build, full
  Node suite, full Chromium suite with zero skips, status/diff checks, hosted
  Windows runs, fresh-clone recovery with interrupted/disconnected rehearsals,
  owner synthetic acceptance checklist, and a separate draft PR for 0.8.0.
  Independent software/security review happens once per release on the release
  candidate (ADR 006).

## 6. Non-goals and gates

This specification authorizes no implementation by itself; a separately approved
test-first implementation plan follows. No merge, release, migration,
installation, production NFPA content, real-equipment enablement, or
professional approval is authorized by this document. The acceptance-only
`STUDIO_FACTOR=off` bypass remains off by default and must not ship enabled.
