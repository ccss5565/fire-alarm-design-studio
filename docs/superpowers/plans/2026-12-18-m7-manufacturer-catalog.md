# M7 Manufacturer Catalog and Guided Equipment Placement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to execute this plan task-by-task after explicit owner plan approval. Use a fresh implementing subagent for each task and main-agent integration review. Steps use checkbox (`- [ ]`) syntax. No production or test implementation is authorized before that approval.

**Goal:** Deliver the owner-approved M7 specification `docs/superpowers/specs/2026-12-18-m7-manufacturer-catalog-design.md`: inspectable Potter IPA-4000, HS-24WR and System Sensor P2RLED evidence; complete 15/30 cd configurations; independent electrical checks; one combined placement-led wizard; durable, recoverable atomic acceptance; and schema-1 historical replay. Real pairings with missing exact evidence remain blocked. Clearly synthetic packages alone demonstrate successful end-to-end persistence.

**Architecture:** Add immutable versioned configuration records to installed catalog models and resolve them through one shared evidence resolver. Persist exact configurations on new selections and algorithm-version-2 placement decisions while leaving legacy parsing, canonicalization and replay byte-stable. Reuse `calculate()`/`radialNacDrop` for every electrical result. Build existing-device Equipment and generated placement+Equipment through deterministic pure builders, then validate and save each in exactly one server transaction. A project-scoped acceptance ledger reconciles lost responses and interrupted execution without automatic retries. Both existing UI entries open one wizard; no wizard path creates a calculation run.

**Tech Stack:** TypeScript strict, Zod, Decimal.js, React, Node test runner, Playwright Chromium (`channel: msedge`), existing SQLite project/catalog stores.

## Global constraints and execution protocol

- Application `0.10.0`; source specification `0.1.0`; project schema `1`; catalog database version unchanged. Work only in `artifacts/worktrees/manufacturer-0.10.0` on `dev/0.10.0-incomplete`; draft PR #14 remains separate and unmerged.
- Use Node directly: `NODE="C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe"` and `export PATH="$(dirname "$NODE"):$PATH"`. Never use the incompatible PATH Node shim. Run every command from the worktree root.
- The approved specification is controlling. In particular, restart recovery maps a matching committed revision to **committed**, an interrupted pending entry with no live executor or matching commit to **retryable**, and ambiguous integrity to blocked diagnosis. It does not convert every interrupted pending entry to terminal rejected.
- Real IPA-4000 + HS-24WR/P2RLED pairings remain **Unknown — exact model evidence missing**. Never transfer HS-24W, P2RL or P2WL counts. Real derived values and Studio allowances never become applied manufacturer facts. Synthetic success never enables a real model.
- Preserve legacy v1 decisions, runs, selections and project bytes. Do not digest arbitrary projects containing fractional coordinates; use strict canonical candidate/configuration inputs and whole-project structural equality.
- Manufacturer originals and extracted proprietary text remain under ignored `artifacts/source-research/m7/`; never commit them, credentials, customer data or real project data.
- Every task: write focused tests first, run and record the expected red, implement minimally, run focused green plus `"$NODE" node_modules/typescript/bin/tsc --noEmit`, update `CHANGELOG.md` in the same commit, commit, push normally, and compare local/remote SHAs. Do not mark work done with an unresolved red or type failure.
- After UI source changes, rebuild before Playwright: `"$NODE" node_modules/vite/bin/vite.js build && "$NODE" scripts/icons.mjs && "$NODE" scripts/ocr-assets.mjs && "$NODE" scripts/cache.mjs`.
- Inherited baseline only: 83 packages, zero vulnerabilities; TypeScript/build/assets passed; Node 246/248 with only two known local `spawnSync pwsh ENOENT` cases in `tests/office.test.mjs`; Chromium 79/79 with zero skips. Record actual later totals rather than claiming these numbers verify M7.
- Tasks 3 and 4 may execute in parallel after Task 2 because their write sets are disjoint. All other implementation tasks are dependency-ordered unless the main agent first confirms disjoint files and compatible interfaces. No two subagents may edit the same file concurrently.
- No merge, release, installation, migration, real-equipment enablement, professional approval or release-candidate security review is authorized by this plan.

## File structure

- `shared/catalog.ts`, `server/catalog.ts` — configuration/capability schemas, immutable verification and inspection-only publication.
- `shared/acceptance.ts` — acceptance IDs, NAC route binding, target/selection identities, ledger/intent common types.
- `shared/equipmentResolution.ts`, `shared/studioAllowances.ts`, `shared/equipment.ts` — exact resolver, derived/display evidence, model browsing and deterministic Equipment application.
- `shared/engineering.ts`, `src/engineeringActions.ts` — selected-configuration persistence, group identity and referenced-selection currentness.
- `shared/wizardElectrical.ts`, `shared/electrical.ts`, `shared/electricalOperations.ts` — selected subtotal adapter over authoritative full-route calculations; electrical operations themselves remain unchanged unless a test proves a defect.
- `shared/placement.ts`, `shared/placementDecisions.ts` — explicit v1/v2 schemas, deterministic placement phases, sealed v2 replay and configuration-aware evidence.
- `shared/placementEquipment.ts`, `server/placementEquipment.ts` — combined builder and independent server reconstruction.
- `server/acceptanceLedger.ts`, `server/engineering.ts`, `server/api.ts` — durable reconciliation, legacy/wizard Equipment validation and mutually exclusive save commands.
- `src/ui.tsx`, `src/useProject.ts`, `src/acceptanceRecovery.ts`, `src/equipmentWizardActions.ts` — success-only client transactions and outcome-unknown recovery.
- `src/EquipmentWizard.tsx`, `src/Editor.tsx`, `src/Placement.tsx`, `src/Sheet.tsx` — shared guided wizard, drawing preview, evidence display, overlays and historical rationale.
- `tests/fixtures/m7-catalog.mjs` and `.d.mts` — real transcriptions and separate conspicuously synthetic packages.
- `tests/fixtures/electrical.json`, `tests/fixtures/placement-decision.mjs` — independent arithmetic and fixed legacy controls.
- Focused Node tests: `catalog-configurations`, `equipment-resolution`, `engineering-actions`, `wizard-electrical`, `placement-decisions`, `equipment-server`, `placement-equipment`, `acceptance-ledger`, `wizard-api`.
- Focused Chromium tests: `equipment-wizard.spec.ts`, `acceptance-recovery.spec.ts`, `manufacturer-offline.spec.ts`.
- Final evidence: `evidence/manufacturer.md`, `evidence/manufacturer-design.md`, `evidence/recovery.md`, continuity records and diagnostics.

---

### Task 1: Versioned configuration schemas and real/synthetic fixture foundations

**Files:**
- Modify: `shared/catalog.ts`, `server/catalog.ts`
- Create: `shared/acceptance.ts`, `shared/studioAllowances.ts`
- Create: `tests/catalog-configurations.test.mjs`
- Create: `tests/fixtures/m7-catalog.mjs`, `tests/fixtures/m7-catalog.d.mts`

**Interfaces:**

```ts
export type CompatibilitySettings = {
  waveform: string
  candela: string
  tone: string
  mode: string
  sync: string
  voltage: string
}
export type EvidencePreviewSettings = {
  [K in keyof CompatibilitySettings]: string | null
}
export type SupplementalConditions = {
  volume?: string
  selectorPosition?: string
  mounting?: string
  switchPositions?: Record<string, string>
}
export type ConfigurationFactReference = { id: string; revision: number }
export type ConfigurationPin = { id: string; revision: number; digest: string }
export type CatalogConfiguration = {
  id: string
  revision: number
  label: string
  completeness: 'complete' | 'evidence-preview'
  settings: CompatibilitySettings | EvidencePreviewSettings
  supplementalConditions: SupplementalConditions
  facts: ConfigurationFactReference[]
  evidence: {
    factId: string
    factRevision: number
    source: NonNullable<Fact['source']>
    locator: NonNullable<Fact['locator']>
    verification: Fact['verification']
  }[]
  digest: string
}
```

Export `compatibilitySettingsSchema`, `configurationPinSchema`, `catalogConfigurationSchema` and strict supplemental-condition schemas. `complete` requires all six non-null settings and all model-required supplemental conditions; `evidence-preview` permits null only for inspection and is never selectable. Add optional `configurations` to model and draft-model schemas. Add optional textual `capabilityEvidence` for IPA System Sensor **strobe-only** synchronization; do not encode textual capabilities in decimal-only `Fact.value`.

```ts
export function configurationConditions(
  configuration: CatalogConfiguration,
): Record<string, string> | null
export async function verifyModelConfigurations(model: EquipmentModel): Promise<void>

export const acceptanceIdSchema: z.ZodUUID
export type NacRouteBinding = {
  floorId: string
  routeId: string
  kind: 'NAC'
  membershipDigest: string
}
export type AcceptanceTarget = { kind: 'worksheet' | 'device' | 'route'; id: string }
export type SelectionIdentity = { target: AcceptanceTarget; selectionId: string }
```

`configurationConditions()` returns null for a preview; otherwise it returns the six settings plus supplemental values and flattened `switch.<position>` entries. Add a separate `StudioAllowance` contract with value/unit, exact scope, reason and provenance; define only the documented 70 mA HS 15 cd allowance.

- [ ] **Step 1: Write the failing contract and fixture tests**

Create tests proving:

1. Legacy models without `configurations` still parse and retain their existing digest.
2. Complete HS/P2RLED and synthetic 15/30 records round-trip with stable digests; duplicate ID/revision pairs, bad digests, absent fact revisions, evidence/fact mismatches and unknown supplemental keys reject.
3. High/non-high volume, P2RLED selector position, HS 2400 Hz/mechanical tone and physical switches cannot merge.
4. A real missing-sync record is inspection-only and cannot become complete without exact evidence.
5. HS sources are `8830054 Rev D`, `5/24`, SHA `50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7`: page 3 values 42/58 mA strobe and 28 mA high 2400 Hz Temporal 3 horn; page 2 switches 3 ON, 4 OFF, 5 ON, 6 ON.
6. P2RLED source is `I56-0022-000`, `8/25/2023`, SHA `d6869b5a559e403e7c852853a7d68f817581dc7d9a328e5ec413f0580d3b7590`: page 1 identity, page 4 position 1, page 6 Table 3 combined 35/38 mA RMS over 16–33 V DC.
7. IPA source is `8830102-K`, `08/26`, SHA `d4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2`, page 1: six 3 A NACs and a separate 10 A supply shared by NACs/I/O/P-Link; synchronization evidence says System Sensor strobe only.
8. Compatibility source `5403592 Rev Q`, `4/26`, SHA `5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae` retains page 3 IPA column D, page 5 HS-24W and page 8 P2RL/P2WL identities; create zero exact real compatibility assertions and transfer neither 27 nor 68.
9. HS installation source `550-0593`, `02/01/13`, SHA `50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357`, page 1 Table A stores 20/28 ft one-light square-side maxima at 15/30 cd and wall lens 80–96 in, with four-light NA and sleeping-area limitations. Do not reuse these as P2RLED coverage.
10. Synthetic packages contain complete combined-current, mounting/tone/coverage facts; compatible/prohibited/unknown examples; absent-optional and missing-required models; reviewed synthetic placement content; and conspicuous synthetic identities.
11. Publication retains inspectable real models with incomplete evidence but leaves them disabled; invalid configurations are not silently stripped. Production publication continues through draft/comparison/immutable publication/review functions, not direct package import.

Use a fixed configuration digest assertion of this form, with the expected digest independently calculated from the canonical record rather than copied from implementation output:

```js
test('a complete configuration seals exact settings and fact evidence', async () => {
  const configuration = syntheticHs15.configurations[0]
  assert.equal(configuration.completeness, 'complete')
  assert.deepEqual(configuration.facts, [{ id: 'syn-hs-combined-15', revision: 1 }])
  const { digest, ...unsigned } = configuration
  assert.equal(await contentDigest(unsigned), configuration.digest)
  assert.equal(catalogConfigurationSchema.safeParse({
    ...configuration,
    supplementalConditions: { ...configuration.supplementalConditions, invented: 'x' },
  }).success, false)
})
```

- [ ] **Step 2: Run the tests to verify red**

Run: `"$NODE" --test tests/catalog-configurations.test.mjs`
Expected: FAIL because configuration/capability/acceptance exports do not exist. After schemas are introduced, publication cases remain red until digest verification and inspection-only retention are implemented.

- [ ] **Step 3: Implement the schemas, verification and fixtures**

Add the strict schemas and optional model fields additively. Refine models for unique configuration ID/revision pairs and exact fact references. `verifyModelConfigurations()` recomputes each digest excluding only `digest`, then verifies exact evidence/fact/source/locator/verification equality against the sealed model. `prepareCatalogPublication()` and `importPackage()` call it without dropping malformed records into an apparently valid package; draft remainder/import-evidence failures stay explicit.

Build real fixtures from the approved observations, keeping `originalSha256` distinct from `contentDigest(source)`. Mark facts checked only where the existing source-comparison/publication fixture actually performs that gate. Keep real packages inspection-only/disabled. Build synthetic packages independently with sourced synthetic combined `nacCurrent` facts; never use HS derived 70/86 values as applied synthetic loads.

- [ ] **Step 4: Run focused green and regression checks**

Run: `"$NODE" --test tests/catalog-configurations.test.mjs tests/catalog-packages.test.mjs tests/catalog.test.mjs`
Expected: all focused tests pass, legacy packages remain readable, and no real exact compatibility assertion exists. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md` with red/green results and fixture limitations. Commit as `feat: add versioned manufacturer configuration records`, push `dev/0.10.0-incomplete`, fetch and compare exact SHAs.

---

### Task 2: Exact configuration resolver and evidence-aware model browsing

**Files:**
- Create: `shared/equipmentResolution.ts`
- Modify: `shared/equipment.ts`
- Create: `tests/equipment-resolution.test.mjs`
- Use: `tests/fixtures/m7-catalog.mjs`

**Interfaces:**

```ts
export type ConfiguredEquipmentGroup = EquipmentGroup & {
  settings: CompatibilitySettings
  configuration: ConfigurationPin
}
export type ResolverFinding = { code: string; message: string; blocking: boolean }
export type DerivedCurrent = {
  operation: 'decimal-sum@1'
  componentFacts: [ConfigurationFactReference, ConfigurationFactReference]
  value: string
  unit: 'mA'
}
export type ResolvedPanelEvidence = {
  package: PackagePin
  model: EquipmentModel
  perNacRatingA: string | null
  sharedSupplyRatingA: string | null
  capabilityEvidence: NonNullable<EquipmentModel['capabilityEvidence']>
  findings: ResolverFinding[]
}
export type ResolvedEquipmentGroup = {
  package: PackagePin
  model: EquipmentModel
  configuration: CatalogConfiguration
  mappings: { fact: Fact; path: string }[]
  compatibility: CompatibilityResult
  assertions: CompatibilityAssertion[]
  derivedCurrent: DerivedCurrent | null
  allowance: StudioAllowance | null
  findings: ResolverFinding[]
  digest: string
}
export async function resolvePanelEvidence(input: {
  pkg: CatalogPackage
  panel: EquipmentModel
}): Promise<ResolvedPanelEvidence>
export async function resolveConfiguredGroup(input: {
  pkg: CatalogPackage
  panelPkg: CatalogPackage
  panel: EquipmentModel
  group: ConfiguredEquipmentGroup
}): Promise<ResolvedEquipmentGroup>
```

Extend legacy `EquipmentGroup` with optional `configuration?: ConfigurationPin`; the strict wizard schema requires it and `settings: CompatibilitySettings`. Add an installed-model browsing function that returns exact installed models and evidence state without requiring a same-package assertion. Existing `shortlistModels()` remains for legacy callers.

- [ ] **Step 1: Write the failing resolver tests**

Cover exact package/model/configuration pins and digest; all six settings plus supplemental matching; duplicate/conflicting/unchecked/unit-incompatible facts; equal-candela facts with different conditions; absent optional versus missing/malformed required facts; explicit zero; no first/last-fact fallback; and package/source/review disappearance.

Prove 15 ↔ 30 switching rebuilds mappings, compatibility, placement inputs and resolver digest without stale values. HS resolution returns derived `70`/`86` mA with both component fact IDs/revisions and `decimal-sum@1`, but no combined `nacMa` mapping. P2RLED returns published `35`/`38` mA RMS combined mappings directly. The HS allowance appears separately only at 15 cd. Real models remain browsable with **Unknown — exact model evidence missing** and blocking findings. Neither derived nor allowance values enter `appliedFields` or `run.sourceFacts`.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/equipment-resolution.test.mjs`
Expected: FAIL because `equipmentResolution.ts` does not exist; a legacy-matcher control also demonstrates supplemental-condition/cross-product failure.

- [ ] **Step 3: Implement exact resolution and browsing**

Verify package/model/configuration identity and recomputed digests. Reject preview configurations for selection. Match facts against `configurationConditions()` and exact model/revision/source/verification/units/mapping allowlists. Pass only the strict six-key `configuration.settings` to `evaluateCompatibility()`, while separately validating assertion conditions and supplemental evidence. Use Decimal only for the explicitly labelled HS component sum. Return Unknown with actionable findings rather than hiding the model or turning it into prohibited. Keep legacy `resolveModelFacts()`/`evaluateGroup()` available unchanged for non-wizard intents.

- [ ] **Step 4: Run focused green and regression checks**

Run: `"$NODE" --test tests/equipment-resolution.test.mjs tests/equipment.test.mjs tests/catalog-configurations.test.mjs`
Expected: all pass; no unsupported setting cross-product is exposed by the new browser/resolver. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: resolve exact manufacturer configurations`; push/fetch/compare SHAs.

---

### Task 3: Selection/run-context corrections and referenced-selection currentness

**Files:**
- Modify: `shared/engineering.ts`, `shared/equipment.ts`, `src/engineeringActions.ts`
- Modify: `tests/equipment.test.mjs`, `tests/engineering-actions.test.mjs`

**Interfaces:**

```ts
// Additive SelectionContent field; absent on historical selections.
configuration?: CatalogConfiguration

// Additive SettingGroup fields; all are present together for new M7 groups.
package?: PackagePin
configuration?: ConfigurationPin
supplementalConditions?: Record<string, string>
selections?: { selectionId: string; digest: string }[]

// Additive RunContext marker for new contexts only.
selectionBasis?: 'referenced-selections'
```

`selectionSettings()` returns `selection.configuration.settings` for new selections and retains its existing assertion/fact overlay only for historical selections. The additive SelectionContent refinement permits only `completeness: 'complete'` configurations with six non-null settings; evidence-preview records never enter a sealed selection. `settingsContext()` groups new records by exact package, model, configuration identity, six settings and supplemental conditions; selection membership is sorted and unioned within a group. `equipmentRunContext()` marks new M7 contexts `selectionBasis: 'referenced-selections'`.

- [ ] **Step 1: Write the failing persistence/currentness tests**

Prove a sealed 15 cd selection stays 15 cd with coexisting 30 cd facts; identical model IDs/settings from different packages never merge; reversed selection/fact arrays produce identical groups; multi-candela groups remain distinct; an unrelated added selection does not stale a new run; deleting/replacing an affected selection does stale it; and historical flat/grouped run fixtures retain exact digests/replay. Save/reopen preserves the immutable selected record, not just its label.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs`
Expected: FAIL on new strict fields, candela bleed and unrelated-selection currentness.

- [ ] **Step 3: Implement selected configuration and run basis**

For new groups, require the package/configuration/supplemental/membership fields all together. For referenced-selection currentness, retain exact surviving run references plus explicit dependencies; disappearance/replacement of an affected selection changes the basis, while unrelated selections are ignored. Do not replace `context.selections` with every current project selection. Historical contexts continue through the old code path and digest algorithm.

- [ ] **Step 4: Run focused green and regression checks**

Run: `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs tests/saved-calculations.test.mjs tests/archives.test.mjs`
Expected: all pass, including legacy byte/digest fixtures. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `fix: bind run currentness to exact configurations`; push/fetch/compare SHAs.

---

### Task 4: Independent arithmetic, NAC route binding and full-route results

**Files:**
- Create: `shared/wizardElectrical.ts`
- Create: `tests/wizard-electrical.test.mjs`, `tests/m7-arithmetic.test.mjs`
- Modify: `tests/fixtures/electrical.json`
- Reuse without algorithm changes: `shared/electrical.ts`, `shared/electricalOperations.ts`

**Interfaces:**

```ts
export async function routeMembershipDigest(
  project: Project,
  floorId: string,
  routeId: string,
): Promise<string>

export type WizardRouteSummary = {
  selectedDeviceContributionMa: string | null
  fullRoute: ReturnType<typeof calculate>['circuits'][number] | null
  findings: ResolverFinding[]
}

export function evaluateWizardRoute(
  project: Project,
  binding: NacRouteBinding,
  selectedDeviceIds: readonly string[],
  panel: ResolvedPanelEvidence,
): WizardRouteSummary
```

`routeMembershipDigest()` canonically hashes floor/route/kind and sorted current member IDs. `evaluateWizardRoute()` calls `calculate()` once and selects the result by route ID. It never reimplements route capacity or radial drop. The selected contribution uses Decimal over only selected IDs and is always labelled partial; full-route values include every resolved route member. Generated acceptance adds `load.nac` separately from manufacturer `appliedFields`.

- [ ] **Step 1: Add independent fixtures and failing route-adapter tests**

Append four hand-authored `m7-radial-four-appliance` fixtures to `tests/fixtures/electrical.json`. Each uses four identical far-end appliances, `planFt: "100"`, `extraFt: "0"`, `ohmsPer1000Ft: "8"`, `sourceV: "24"`, `minimumV: "16"`, `radialConfirmed: true` and `assignmentsResolved: true`. Record `Rloop = 2 × 100 × 8 / 1000 = 1.6 Ω`, exact expected strings, `reviewer: "Pending"` and the arithmetic-only limitation.

| Basis | Load | Drop | End | Margin |
|---|---:|---:|---:|---:|
| HS 15 derived | 280 mA | 0.448 V | 23.552 V | 7.552 V |
| HS 30 derived | 344 mA | 0.5504 V | 23.4496 V | 7.4496 V |
| P2RLED 15 published | 140 mA | 0.224 V | 23.776 V | 7.776 V |
| P2RLED 30 published | 152 mA | 0.2432 V | 23.7568 V | 7.7568 V |

Direct `radialNacDrop` tests are characterization tests expected to pass immediately; do not manufacture a red or change the operation unless a defect is demonstrated. Assert exact values, no findings and `formulaId === 'radial-nac-drop@1'`. The new route adapter tests are red-first: two selected plus two unselected 35 mA devices produce selected 70 mA and full route 140 mA; an unresolved unselected member makes full-route load/drop unavailable and blocks Accept. Also cover missing current/resistance, explicit zero, overload, negative margin, stale candela results, missing/deleted/mixed/wrong-kind/wrong-floor routes and stale membership digests.

- [ ] **Step 2: Run characterization and verify adapter red**

Run: `"$NODE" --test tests/m7-arithmetic.test.mjs tests/wizard-electrical.test.mjs`
Expected: direct radial arithmetic passes against the independent literals; wizard route tests FAIL because the module/helpers do not exist.

- [ ] **Step 3: Implement the route adapter only**

Resolve the exact existing NAC route and floor, digest sorted membership, and validate selected-device route eligibility. Compute the selected partial subtotal with Decimal. Delegate authoritative full-route load/capacity/drop to `calculate()` and its existing `radialNacDrop` call. Never omit unresolved members or replace null with zero. Expose the separate IPA 3 A per-NAC rating and 10 A shared-supply state; when aggregate NAC/I/O/P-Link inputs are unavailable, shared-supply status is unavailable, not Pass.

- [ ] **Step 4: Run focused green and electrical regressions**

Run: `"$NODE" --test tests/m7-arithmetic.test.mjs tests/wizard-electrical.test.mjs tests/electrical.test.mjs tests/electrical-typed.test.mjs`
Expected: all pass; all four literal results match exactly and no electrical formula changed. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: add wizard NAC route evidence`; push/fetch/compare SHAs.

---

### Task 5: Algorithm-version-2 placement evidence and unchanged version-1 replay

**Files:**
- Modify: `shared/placement.ts`, `shared/placementDecisions.ts`, `shared/engineering.ts`, `server/engineering.ts`
- Modify: `tests/placement-decisions.test.mjs`, `tests/placement-families.test.mjs`
- Modify: `tests/fixtures/placement-decision.mjs`

**Interfaces:**

```ts
export type PlacementProposalV2 = Omit<PlacementProposal, 'algorithmVersion'> & {
  algorithmVersion: 2
  configuration: ConfigurationPin
  resolvedConfiguration: SnapshotEnvelope<{
    package: PackagePin
    modelId: string
    modelRevision: number
    configuration: CatalogConfiguration
    facts: Fact[]
    sources: SourceDocument[]
  }>
}
export type EquipmentSelectionBinding = {
  selectionId: string
  digest: string
  target: AcceptanceTarget
}
export type PlacementDecisionV2 = Omit<PlacementDecision, 'algorithmVersion'> & {
  algorithmVersion: 2
  configuration: ConfigurationPin
  resolvedConfiguration: PlacementProposalV2['resolvedConfiguration']
  placementInputs: PlacementProposalV2
  placementOutputs: {
    acceptedOutputs: PlacementOutputs
    modifications: PlacementModification[]
    devices: PlacementDecision['devices']
  }
  equipmentSelections: EquipmentSelectionBinding[]
}
export type AnyPlacementDecision = PlacementDecision | PlacementDecisionV2
export type PlacementReplayMode =
  | 'catalog-regenerated'
  | 'legacy-accepted-output'
  | 'sealed-resolved-configuration'
```

Replace the widened literal approach with explicit v1/v2 proposal/decision/snapshot schemas and a discriminated union. The v2 `placementInputs` and `placementOutputs` use strict proposal, `PlacementOutputs`, modification and device-link schemas. Dispatch replay on the raw algorithm version before full parsing. Add:

```ts
export async function buildPlacementIntermediate(input: {
  currentProject: Project
  baseRevision: number
  proposal: PlacementProposal | PlacementProposalV2
  actor: string
  acceptedAt: string
  context?: PlacementCatalogContext
  identities: { decisionId: string; deviceIds: string[] }
  route?: NacRouteBinding
}): Promise<PlacementIntermediate>

export async function finalizePlacementAcceptance(
  prepared: PlacementIntermediate,
  equipmentSelections?: EquipmentSelectionBinding[],
): Promise<{
  project: Project
  decision: SnapshotEnvelope<AnyPlacementDecision>
}>
```

Keep `buildPlacementAcceptance()` as the legacy-compatible wrapper with its existing signature/default random IDs. V2 requires caller IDs, assigns `load.nac` in the intermediate and finalizes only after Equipment selections exist. Standalone placement rejects v2; v2 requires combined acceptance.

- [ ] **Step 1: Add legacy controls and failing v2 tests**

Before changing production code, pin the existing fixed smoke input digest `f3abaefb2391104d92625275587e51f7355d3c143084552e0f0cf2fd4e8b5d30` and capture a real M6 catalog-bound strobe decision/input/digest fixture from the unchanged M6 path. These legacy characterization controls must remain green and byte-identical.

Add red v2 tests for exact configuration-bound coverage/mounting/tone, duplicate/unchecked applicable facts, 15 ↔ 30 digest/output changes, deterministic IDs/order/NAC assignments, sealed replay without catalogs, corrupted/resealed/mismatched facts returning no numeric output, cross-workflow configuration mismatch becoming stale, unsupported-version rejection and standalone-v2 rejection.

Placement cases cover HS one-light 20 × 20 ft at 15 cd and 28 × 28 ft at 30 cd, just-over-boundary blocks, permitted encompassing-square handling for a non-square Room without automatic subdivision, four-light NA, sleeping-area 15/30 blocks, wall lens 80–96 in and unresolved P2RLED model-specific coverage. Table A remains 2013 source context, not adopted project code.

- [ ] **Step 2: Run to verify red without legacy drift**

Run: `"$NODE" --test tests/placement-decisions.test.mjs tests/placement-families.test.mjs`
Expected: legacy controls pass; v2 cases FAIL because literal-1 schemas reject them and condition-blind helpers select incorrect facts.

- [ ] **Step 3: Implement dual-version placement and sealed replay**

Keep the v1 schema, `placementCanonicalInput()` legacy branch, digest and accepted-output fallback byte-compatible. V2 resolves exactly one checked applicable coverage/mounting/tone fact under the complete configuration; zero, duplicate, conflicting or unchecked applicable facts block. HS real evidence uses a square-side-max fact with one-light/square conditions, not generic P2 coverage. A non-square Room may use only the documented permitted encompassing-square precondition; M7 never auto-subdivides or invents a four-light layout.

V2 seals exact package/configuration/fact/source identities, relevant placement inputs/outputs and Equipment selection bindings. Server Accept validates the snapshot against installed evidence. Offline replay verifies outer/inner seals and regenerates from sealed evidence without a current catalog, returning mode `sealed-resolved-configuration`; corruption/mismatch returns findings and no passing numeric output. Extend `placementStaleness()` to compare current linked Equipment selection/configuration with each v2 decision while leaving v1 comparisons unchanged.

- [ ] **Step 4: Run focused green and placement regressions**

Run: `"$NODE" --test tests/placement-decisions.test.mjs tests/placement-families.test.mjs tests/placement.test.mjs tests/engineering.test.mjs`
Expected: all pass, fixed legacy digests unchanged, no cross-version dispatch. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: add configuration-bound placement decisions`; push/fetch/compare SHAs.

---

### Task 6: Existing-device Equipment candidate, eligibility and placement-linked safeguards

**Files:**
- Modify: `shared/equipment.ts`, `shared/placementDecisions.ts`, `server/engineering.ts`
- Modify: `tests/equipment.test.mjs`, `tests/equipment-server.test.mjs`

**Interfaces:**

```ts
export type ConfiguredEquipmentCandidate = EquipmentCandidate & {
  route: NacRouteBinding
  groups: ConfiguredEquipmentGroup[]
}
export type WizardEquipmentIntent = {
  kind: 'equipment'
  acceptanceId: string
  baseRevision: number
  candidateDigest: string
  candidate: ConfiguredEquipmentCandidate
  selectionIdentities: SelectionIdentity[]
  candidateTimestamp: string
}
export type LegacyEquipmentIntent = {
  baseRevision: number
  candidateDigest: string
  candidate: EquipmentCandidate
}
export type EquipmentIntent = LegacyEquipmentIntent | WizardEquipmentIntent
```

Rename the existing inferred Equipment intent type to `LegacyEquipmentIntent` and export the union as `EquipmentIntent`; keep the legacy wire schema unchanged. Extend Equipment application compatibly with optional explicit identities/timestamp; without them, legacy callers keep existing random UUID/time behavior:

```ts
export async function applyEquipmentCandidate(input: {
  project: Project
  candidate: EquipmentCandidate | ConfiguredEquipmentCandidate
  packages: CatalogPackage[]
  actor: string
  identities?: {
    selectionIdentities: SelectionIdentity[]
    candidateTimestamp: string
  }
}): Promise<{
  project: Project
  selections: SnapshotEnvelope<SelectionContent>[]
}>

export function placementLinkedReconfigurationFindings(
  project: Project,
  candidate: ConfiguredEquipmentCandidate,
): PlacementFinding[]

export function projectEqual(left: unknown, right: unknown): boolean
```

`buildTargetSelection()` seals the complete exact configuration and caller-proposed selection UUID/timestamp for wizard candidates. Configured application calls `resolveConfiguredGroup()` and `evaluateWizardRoute()`, persists no derived/allowance value and never calls `createCalculationRun()`.

- [ ] **Step 1: Write failing deterministic builder and server tests**

Prove exact configurations and explicit IDs/timestamp persist deterministically; every existing target ID, floor, coordinate, angle, label, lock, route and unrelated property is preserved; no device/placement decision/run is added; and identical restaging is byte-equivalent. Reject wrong-family, duplicate, deleted, missing-route, mixed-route, wrong-floor and wrong-kind targets even with forged valid-looking sealed output.

Cover placement-linked model/candela/mounting changes blocked without duplication; a provably identical refresh allowed; externally introduced v2 decision/selection mismatch stale/blocked; binary-fraction coordinates accepted structurally; unrelated diffs, historical rewrites and reordered selections rejected; Unknown real pairings and unresolved route members rejected; and an appended run rejected with `Wizard acceptance cannot create calculation runs`.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/equipment.test.mjs tests/equipment-server.test.mjs`
Expected: FAIL because wizard intent fails legacy strict parsing and the server does not deterministically reconstruct the complete engineering result.

- [ ] **Step 3: Implement existing-target validation and deterministic application**

Add one shared existing-target eligibility helper used by client and server: unique existing IDs, exact model/use family, same floor and one existing NAC route for every selected device. Never silently repair route membership. Placement-linked targets cannot change model/configuration/mounting or other placement-relevant inputs through equipment-only acceptance.

Split `validateEquipmentAcceptance()` into legacy and wizard branches. Wizard validation independently loads installed packages, resolves exact evidence, reapplies against the stored base with explicit identities, and compares the entire expected/after projects with exported `projectEqual()`. Do not exempt `after.engineering`; coordinates and every unrelated/history field remain compared. Preserve the legacy standalone branch except for shared exact-configuration/currentness safeguards.

- [ ] **Step 4: Run focused green and server regressions**

Run: `"$NODE" --test tests/equipment.test.mjs tests/equipment-server.test.mjs tests/engineering.test.mjs tests/placement-decisions.test.mjs`
Expected: all pass; no existing-device wizard path adds placement history or a calculation run. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: validate equipment-only wizard acceptance`; push/fetch/compare SHAs.

---

### Task 7: Combined `placementEquipment` builder and deterministic server reconstruction

**Files:**
- Create: `shared/placementEquipment.ts`, `server/placementEquipment.ts`
- Create: `tests/placement-equipment.test.mjs`, `tests/placement-equipment-server.test.mjs`

**Interfaces:**

```ts
export type PlacementEquipmentIntent = {
  kind: 'placementEquipment'
  acceptanceId: string
  baseRevision: number
  placement: PlacementProposalV2
  placementDigest: string
  equipment: ConfiguredEquipmentCandidate
  equipmentDigest: string
  resolvedConfigurationDigest: string
  route: NacRouteBinding
  expectedDeviceIds: string[]
  decisionId: string
  selectionIdentities: SelectionIdentity[]
  candidateTimestamp: string
}

export async function buildPlacementEquipmentAcceptance(input: {
  project: Project
  proposal: PlacementProposalV2
  candidate: ConfiguredEquipmentCandidate
  packages: CatalogPackage[]
  actor: string
  acceptanceId: string
  decisionId: string
  deviceIds: string[]
  selectionIdentities: SelectionIdentity[]
  candidateTimestamp: string
}): Promise<{
  project: Project
  decision: SnapshotEnvelope<PlacementDecisionV2>
  selections: SnapshotEnvelope<SelectionContent>[]
  intent: PlacementEquipmentIntent
}>

export async function validatePlacementEquipmentAcceptance(
  before: Project,
  after: Project,
  intent: PlacementEquipmentIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<string[]>
```

The validator return value lists only permitted superseded selections for the existing engineering transition checks. Device order is deterministic placement-output order; decision/selection order is builder order. Caller UUIDs/timestamp are opaque proposals, not trusted semantic content.

- [x] **Step 1: Write failing combined builder/server tests**

Prove Equipment receives the server-derived placed and route-assigned intermediate rather than the unplaced base. Success creates exact generated devices, one v2 decision, exact per-target selections, route assignments and loads in one result with no new run. Failure leaves the input unchanged.

Reject forged placement/configuration/route/membership digests, coordinates, device kinds, IDs/order/count, selection bindings, facts/mappings, timestamps, extra/missing devices, unresolved route members, Unknown real compatibility and unrelated/history diffs. Verify key-order-insensitive but array-order-sensitive full-project equality, including fractional coordinates.

- [x] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/placement-equipment.test.mjs tests/placement-equipment-server.test.mjs`
Expected: FAIL because the combined modules, strict intent and validator do not exist.

- [x] **Step 3: Implement one builder and independent validator**

Builder order is fixed:

1. Reproduce v2 placement and build the placed, route-assigned intermediate with explicit device/decision IDs and timestamp.
2. Apply Equipment to that intermediate using explicit selection IDs and the same timestamp.
3. Recalculate the full route and reject unresolved/incompatible findings.
4. Finalize the v2 decision with actual selection IDs/digests and replay it.
5. Assert calculation runs are unchanged and return the strict intent.

Server reconstruction authenticates/authorizes through the API, then independently verifies installed rule/catalog bytes, G3/G4 gates, exact route/membership, configuration/evidence, target IDs/count/coordinates/order, timestamps and every digest. It rebuilds against the stored base, validates changed-package/selection/decision transitions and immutable history, and requires `projectEqual(expected, after)`. Exactly one matching decision is appended; no calculation run is permitted. Ordinary saves and standalone placement cannot submit this transition.

- [x] **Step 4: Run focused green and integration regressions**

Run: `"$NODE" --test tests/placement-equipment.test.mjs tests/placement-equipment-server.test.mjs tests/equipment-server.test.mjs tests/placement-decisions.test.mjs`
Expected: all pass; one semantic result contains all generated state and no unrelated diff. Run TypeScript.

- [x] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: add atomic placement-equipment acceptance`; push/fetch/compare SHAs. Completed at verified head `3ef1463ee4878196520d22e3a6033ce03b1d9335`.

---

### Task 8: Durable acceptance ledger, reconciliation and restart recovery

**Files:**
- Modify: `shared/acceptance.ts`
- Create: `server/acceptanceLedger.ts`, `tests/acceptance-ledger.test.mjs`

**Interfaces:**

```ts
export type AcceptanceKind = 'equipment' | 'placementEquipment'
export type AcceptanceStatus =
  | { state: 'absent' }
  | { state: 'pending'; recovery?: 'awaiting-executor' | 'integrity-blocked' }
  | { state: 'rejected'; code: string; message: string }
  | { state: 'retryable'; code: 'acceptance-interrupted' }
  | { state: 'committed'; revision: number; updated: string }

export async function acceptanceIntentDigest(
  intent: WizardEquipmentIntent | PlacementEquipmentIntent,
): Promise<string>

export class AcceptanceLedger {
  constructor(db: DatabaseSync)
  recoverInterrupted(): void
  begin(input: {
    projectId: string
    acceptanceId: string
    kind: AcceptanceKind
    intentDigest: string
  }): { action: 'execute' } | { action: 'return'; status: AcceptanceStatus }
  commit(input: {
    projectId: string
    acceptanceId: string
    revision: number
    updated: string
  }): void
  reject(input: {
    projectId: string
    acceptanceId: string
    code: string
    message: string
  }): void
  get(projectId: string, acceptanceId: string): AcceptanceStatus
}
```

Create `identity.acceptances` with `CREATE TABLE IF NOT EXISTS`, keyed by `(project, acceptance_id)`, storing kind, complete intent digest, state, revision/update and sanitized rejection/recovery metadata. This additive internal table requires no project or catalog database version change.

- [x] **Step 1: Write failing state-machine and interruption tests**

Cover:

- absent identical intent registers once; pending blocks execution/restaging; same ID with different digest/kind conflicts;
- committed IDs return the original revision without reapplying; a rejected attempt has no project revision, while its identical retained intent may explicitly retry under the same ID;
- rejected/retryable identical intents may execute under the same ID; late originals observe pending/committed and cannot duplicate;
- restart with a matching committed revision/audit becomes committed;
- restart with no live original executor and no matching commit becomes retryable while retaining ID/digest/audit history;
- ambiguous/partially visible evidence remains pending with `recovery: 'integrity-blocked'` and blocks new wizard writes for diagnosis;
- revision/audit/pending→committed transition is atomic; rejected pre-commit validation creates no project revision or audit-success record.

- [x] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/acceptance-ledger.test.mjs`
Expected: FAIL because the ledger module/table does not exist; a concurrent-first-request control demonstrates duplicate execution without it.

- [x] **Step 3: Implement serialization and startup reconciliation**

`begin()` uses `BEGIN IMMEDIATE` and the primary key to serialize identical requests. An absent request or an identical rejected/retryable retained request transitions to pending before execution; rejected is terminal for the failed attempt, not a prohibition on the specification's explicit identical same-ID retry. `commit()` is called only inside the existing project revision transaction, so revision, audit and committed ledger state commit or roll back together. `reject()` applies only to a live pending pre-commit failure and never overwrites committed state.

Call `recoverInterrupted()` during service initialization before accepting new wizard writes. For each durable pending row, inspect the acceptance-ID/intent-digest audit and stored revision: matching commit → committed; no live executor and no matching commit after restart → retryable; ambiguous evidence → integrity-blocked pending. Do not use terminal rejected for an uncertain interrupted execution. Sanitize all stored errors.

- [x] **Step 4: Run focused green and interruption regressions**

Run: `"$NODE" --test tests/acceptance-ledger.test.mjs tests/interrupt.test.mjs tests/accounts.test.mjs`
Expected: all pass; concurrent/restart cases permit at most one revision. Run TypeScript.

- [x] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: add durable acceptance reconciliation ledger`; push/fetch/compare SHAs.

---

### Task 9: Atomic server integration for both wizard paths

**Files:**
- Modify: `server/api.ts`, `src/ui.tsx`
- Create: `tests/wizard-api.test.mjs`

**API addition:**

```http
GET /api/v1/projects/:projectId/acceptances/:acceptanceId
→ 200 AcceptanceStatus
```

Add optional `placementEquipment` to the strict save-command schema and mutual exclusion with `placement`, `equipment`, `survey` and `upgrade`. Wizard Equipment is recognized by required `acceptanceId` and exact configured candidate; legacy Equipment remains under its existing contract. Reject revision zero/staging and unsaved/replayed mutation.

- [ ] **Step 1: Write failing API/transport tests**

Cover Manager success, User/read-only denial, revision-zero denial, lost lease, wrong Origin/content type, stale base, visibility and every mixed-intent combination. Both wizard paths create exactly one revision and no run. Replaying committed requests returns the same result without duplicate devices/decisions/selections. Concurrent same-ID requests create at most one revision. Reconciliation reports pending/committed/rejected/retryable/absent; absent permits only explicit identical same-ID retry. Pre-commit failure preserves exact stored project bytes/history and creates no audit-success state.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/wizard-api.test.mjs`
Expected: FAIL with strict-command `400`, reconciliation `404`, and no acceptance ledger/audit identity.

- [ ] **Step 3: Implement one transactional request flow**

1. Authenticate and validate strict transport, Origin/content type, visibility and intent.
2. Compute the complete intent digest and call `ledger.begin()` before executing acceptance.
3. Return committed/pending results without reapplying; execute only when `begin()` explicitly allows an absent or identical rejected/retryable request.
4. Run the applicable wizard validator and existing engineering transition checks with combined decision/replacement authority.
5. Inside the existing `BEGIN IMMEDIATE`, recheck role, visibility, active lease and exact base revision.
6. Insert one project revision and audit records carrying acceptance ID/intent digest, call `ledger.commit()`, then `COMMIT`.
7. Record known pre-commit failures as rejected only when the ledger is still pending; never turn a committed request into rejected.

In `src/ui.tsx`, extend the `save()` union with `PlacementEquipmentIntent` and emit `{ placementEquipment: intent }` using explicit `kind`; preserve legacy command detection. No generic error path may reinterpret a lost response as a known rejection.

- [ ] **Step 4: Run focused green and API regressions**

Run: `"$NODE" --test tests/wizard-api.test.mjs tests/acceptance-ledger.test.mjs tests/equipment-server.test.mjs tests/placement-equipment-server.test.mjs tests/interrupt.test.mjs`
Expected: all pass; both paths commit once or not at all and restart recovery runs before new writes. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: expose atomic wizard acceptance and recovery`; push/fetch/compare SHAs.

---

### Task 10: Client outcome-unknown handling and success-only transactions

**Files:**
- Create: `src/acceptanceRecovery.ts`, `tests/acceptance-recovery.test.mjs`
- Modify: `src/ui.tsx`, `src/useProject.ts`

**Interfaces:**

```ts
export class ApiError extends Error {
  status: number
  code: string | null
}
export async function queryAcceptance(
  projectId: string,
  acceptanceId: string,
): Promise<AcceptanceStatus>
export async function loadCommittedAcceptance(
  projectId: string,
  acceptanceId: string,
): Promise<Snapshot>
export type WizardAcceptancePhase = 'idle' | 'pending' | 'outcome-unknown'
```

Add `acceptPlacementEquipment()` and extend `acceptEquipment()` for strict wizard intents. Add a pure recovery-decision helper that maps retained intent digest plus ledger state to `wait`, `adopt-committed`, `allow-identical-retry`, `allow-new-draft` or `block-integrity`; use the same helper in both wizard methods.

- [ ] **Step 1: Write failing client state-machine tests**

Mock save/query/snapshot transport and prove known HTTP rejection differs from network failure; pending and outcome-unknown retain locks; success/committed reconciliation alone updates project, base revision and one Undo entry; pending never restages; committed never reapplies; rejected/retryable/absent permits the identical same-ID intent; rejected also permits discarding the old draft and staging a changed candidate under a new ID; changed payload under an old ID conflicts; and IDs/timestamp/digests are not regenerated during recovery.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/acceptance-recovery.test.mjs`
Expected: FAIL because recovery exports do not exist and current `api()` collapses response/network errors.

- [ ] **Step 3: Implement success-only commit and reconciliation**

Throw `ApiError` only for received HTTP errors; preserve transport failures as outcome-unknown. Each wizard accept requires a clean saved base, current lease and no competing save/atomic action, synchronously blocks edits/Undo/Redo/dismissal, and issues exactly one save request with no automatic retry. On known success, install returned project/revision/base and one Undo state. On known rejection, retain exact stored bytes and local draft before unlocking. On transport failure, retain blocking and draft until explicit reload/reconciliation.

Committed reconciliation adopts the server snapshot and matching ledger revision, not the local candidate. Pending waits/queries without another save. Rejected, retryable or absent permits an explicit identical same-ID retry; after rejection the user may instead discard the old draft and stage a changed candidate under a new ID. Ambiguous recovery remains blocked. No other changed candidate may reuse an old acceptance ID. Avoid changing legacy standalone accept methods beyond shared error/lock correctness.

- [ ] **Step 4: Run focused green and client regressions**

Run: `"$NODE" --test tests/acceptance-recovery.test.mjs && "$NODE" node_modules/typescript/bin/tsc --noEmit`
Expected: all recovery state tests pass and TypeScript is clean. Full dropped-response Chromium proof is Task 12 after both wizard paths are visible.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `fix: recover uncertain wizard acceptance without duplication`; push/fetch/compare SHAs.

---

### Task 11: Shared wizard entry, scope/equipment/configuration steps and Simple-mode evidence

**Files:**
- Create: `src/EquipmentWizard.tsx`, `src/equipmentWizardActions.ts`, `tests/equipment-wizard.spec.ts`
- Modify: `src/Editor.tsx`, `src/Sheet.tsx`
- Reuse presentation/helpers from: `src/Equipment.tsx`, `src/Placement.tsx`

**Interfaces:**

```ts
export type WizardScope =
  | { kind: 'existing'; deviceIds: string[]; route: NacRouteBinding }
  | { kind: 'generated'; roomId: string; route: NacRouteBinding }
export type PackageModelPin = NonNullable<EquipmentCandidate['panel']>
export type WizardDraft = {
  acceptanceId: string
  baseRevision: number
  scope: WizardScope
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
  candidateTimestamp: string
}
export function EquipmentWizard(props: {
  project: Project
  advanced: boolean
  readOnly: boolean
  initialScope: 'existing' | 'generated'
  onAccepted: (snapshot: Snapshot) => void
  onClose: () => void
}): React.ReactElement
```

Keep one local `WizardDraft` and derived staging state. Opening, searching, configuration selection, arithmetic preview and ghost movement perform no project or interrupted-draft write. Restaging after changed scope/route/equipment/configuration clears every dependent candidate, placement and numeric result.

- [ ] **Step 1: Write failing shared-entry and existing-device Chromium tests**

Use real Chromium and isolated synthetic profiles. Prove **Place devices** and **Equipment** render the same wizard surface; existing scope requires explicit selected appliances and one same-floor NAC route; missing/mixed/wrong-floor/wrong-kind routes and wrong-family targets block with zero project/draft PUTs; keyboard checkboxes and drawing toggles produce the same target set without altering legacy single-selection inspector behavior.

Stage an existing-device synthetic candidate at 15 cd, switch to 30 cd and verify rebuilt sources/current/load/drop, then Accept once and confirm all design properties/routes remain unchanged with no placement decision or run. Read-only users can inspect through either entry but cannot Accept. Cancel/Reject/Escape before pending writes nothing.

- [ ] **Step 2: Rebuild and run to verify red**

Rebuild `dist`, then run: `"$NODE" node_modules/playwright/cli.js test tests/equipment-wizard.spec.ts`
Expected: FAIL because the two entries open separate legacy surfaces and no shared wizard/route/configuration flow exists.

- [ ] **Step 3: Implement the five-step guided shell and existing path**

1. **Scope/route:** existing selected appliances or generated Room; one explicit same-floor NAC route. Existing targets must already share it.
2. **Equipment:** exact IPA-4000 panel/package and exact appliance/package revision, including inspectable Unknown real models.
3. **Configuration:** complete 15/30 cards, with HS 2400 Hz Temporal 3 high/switch evidence and P2RLED Temporal 3 High position 1. No independent dropdown cross-products. Incomplete real cards say evidence preview and cannot Accept.
4. **Review:** exact sources, compatibility, per-device current, partial selected subtotal, full route, per-NAC/shared-supply states, route/drop/end/margin and actionable findings.
5. **Accept:** existing path calls the strict Equipment transaction once; pending mutual exclusion and reconciliation follow Task 10.

Simple mode always shows document number, revision/date, page/table/position, published/derived/allowance labels, final arithmetic, partial/full-route distinction and conspicuous synthetic status. Advanced additionally shows complete tuples, raw mappings, assertions, pins and digests. Reuse existing ghost/rationale/evidence presentation helpers rather than duplicating placement or Equipment rules. Server checks remain authoritative.

- [ ] **Step 4: Rebuild and run focused green plus regressions**

Run the focused spec, then `tests/equipment.spec.ts` and `tests/placement.spec.ts` after rebuilding. Expected: all pass with zero skips; both entries open the wizard and legacy standalone intent APIs remain available. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `feat: unify guided equipment placement wizard`; push/fetch/compare SHAs.

---

### Task 12: Generated preview, combined Accept, reopen/Undo and browser failure coverage

**Files:**
- Modify: `src/EquipmentWizard.tsx`, `src/equipmentWizardActions.ts`, `src/Editor.tsx`, `src/Placement.tsx`, `src/Sheet.tsx`
- Modify: `shared/placementDecisions.ts` only if browser tests expose a defect
- Extend: `tests/equipment-wizard.spec.ts`, `tests/archives.test.mjs`
- Create: `tests/acceptance-recovery.spec.ts`, `tests/manufacturer-offline.spec.ts`

- [ ] **Step 1: Write failing generated/persistence/failure scenarios**

Cover the complete approved §12.3 matrix:

1. Both entries share the wizard.
2. Existing synthetic Accept preserves every design property and route, with no placement decision.
3. Generated synthetic Accept persists devices, v2 decision, selections, route assignments and loads in one revision, with no run.
4. Simple mode shows every source/locator, HS derived versus P2RLED published bases, separate 70 mA allowance and synthetic status.
5. All four independent arithmetic results display exactly; switching rebuilds results and overlays with no stale values.
6. Selected and unselected route members all contribute; unresolved members block Accept.
7. Missing/mixed/wrong-floor/wrong-kind routes and wrong-family existing targets show actionable findings; forged wrong-family intents fail server-side.
8. Real IPA pairings stay Unknown with no Accept/saved Pass; HS unsupported placement and P2RLED missing coverage are explained.
9. Placement-linked model/candela/mounting changes block; external decision/selection mismatch is stale and blocks affected calculations.
10. Cancel/Reject/Escape/read-only/known failure preserve exact stored bytes; pending blocks edits/Undo/competing actions/prohibited dismissal.
11. Existing and generated commit-then-dropped-response cases reconcile to exactly one revision without automatic retry; pending/retryable/absent/restart/conflict rules hold for both.
12. Save/close/reopen/reload reproduce exact models, complete settings, sources and recalculated results; Undo removes the entire combined acceptance and Redo restores exact IDs/digests; synthetic badges survive.
13. Schema-1 M6 v1 smoke/strobe history opens and replays with unchanged digests and no migration/rewrite.
14. Export/restore/re-import replays v2 without installed catalogs from sealed evidence, labelled `sealed-resolved-configuration`; corruption returns no numeric Pass.

For generated arithmetic/placement, use a synthetic 30 × 30 ft Room with synthetic 400/784 sq ft coverage to produce 3 devices at 15 cd and 2 at 30 cd, explicit existing NAC assignment and changed coordinates/digests. Use Playwright `route.fetch()` followed by `route.abort()` for true commit-then-lost-response cases. Restart the isolated service between pending-recovery cases; never use the owner's profile/data.

- [ ] **Step 2: Rebuild and run to verify red**

Run the three focused Chromium specs after rebuilding. Expected: FAIL on generated combined Accept, sealed overlays/replay and outcome-unknown UI; legacy controls remain green.

- [ ] **Step 3: Implement generated preview and current-result restoration**

Generate non-persisted ghosts through the existing v2 placement path with exact Room/scale/reviewed-package prerequisites and explicit route. Restage on every scope/route/configuration change. One final Accept calls `buildPlacementEquipmentAcceptance()` and `acceptPlacementEquipment()` once; there is no Accept-then-Apply chain and no wizard-created run.

Reopen derives current results from persisted selections/devices/routes through the authoritative engine. V2 rationale and `Sheet.tsx` overlays consume verified sealed selected-setting evidence without installed-catalog requests; v1 behavior stays unchanged. Configuration mismatch raises `placement-configuration-stale`. Undo/Redo and archive/restore retain the complete atomic revision and sealed evidence. Keep real blocked scenarios distinct from synthetic success in labels and assertions.

- [ ] **Step 4: Run focused green and complete browser regression**

Rebuild; run the three focused specs, `tests/placement-families.spec.ts`, `tests/history.spec.ts`, and then the full Chromium suite. Run `"$NODE" --test tests/archives.test.mjs tests/catalog-recovery.test.mjs`. Expected: all focused/full browser scenarios pass with zero skips and archive/legacy tests pass. Run TypeScript.

- [ ] **Step 5: Commit and privately checkpoint**

Update `CHANGELOG.md`; commit `test: prove M7 persistence and offline replay` if only tests changed, otherwise `feat: complete generated M7 wizard acceptance`; push/fetch/compare SHAs.

---

### Task 13: Full verification, recovery, evidence and owner acceptance handoff

**Files:**
- Create: `evidence/manufacturer.md`
- Update: `evidence/manufacturer-design.md`, `evidence/recovery.md`, `evidence/current.json`, `CHANGELOG.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, generated `STATUS.md`
- Logs: `artifacts/diagnostics/manufacturer-local.log`, `manufacturer-e2e.log`, `manufacturer-recovery.log`

- [ ] **Step 1: Run and record the complete local candidate verification**

Run under the recorded Node binary:

```bash
"$NODE" node_modules/typescript/bin/tsc --noEmit
"$NODE" node_modules/vite/bin/vite.js build
"$NODE" scripts/icons.mjs
"$NODE" scripts/ocr-assets.mjs
"$NODE" scripts/cache.mjs
"$NODE" --test tests/*.test.mjs
"$NODE" node_modules/playwright/cli.js test
npm run status
npm run status -- --check
git diff --check
git status --short --untracked-files=all
```

Record actual totals, skips, warnings and environment limitations. The two inherited local `spawnSync pwsh ENOENT` cases, if still present, remain explicit failures/limitations rather than being described as a complete local pass. Chromium requires zero skips. Verify application/spec/schema remain `0.10.0`/`0.1.0`/`1` and no migration or real enablement occurred.

- [ ] **Step 2: Produce evidence and the separate owner checklist**

`evidence/manufacturer.md` records each task's red/green commands and outcomes, all deviations, independent arithmetic derivations, real source identities/blocks, synthetic-success separation, server recovery results and actual full-suite totals. Include the 14 §12.3 demonstrations as owner checklist items, each initially **Pending** and labelled **synthetic success**, **real blocked**, or **legacy/offline evidence** as applicable. Do not prefill owner acceptance or claim engineering approval.

Update continuity records with changed files, base/head, failures, decisions, migration state and next actions. Commit `docs: record M7 verification and acceptance`, push normally, fetch and compare exact SHAs.

- [ ] **Step 3: Verify hosted Windows on the exact candidate**

Confirm `.github/workflows/verify.yml` Windows verification succeeds for the pushed candidate, including its complete Node/Chromium/retention/package checks. Record actual run/job IDs and totals. If code changes afterward, rerun on the new exact head.

- [ ] **Step 4: Exercise fresh, interrupted and disconnected recovery separately**

Clone only `dev/0.10.0-incomplete` into a disposable directory. Independently obtain GitHub commit/tree IDs, run `"$NODE" scripts/check-recovery.mjs COMMIT_SHA TREE_SHA`, inspect all untracked files, install with `npm ci --ignore-scripts`, run full verification and `git fsck --full`. Exercise a missing/interrupted checkpoint and disconnected fetch/local-commit reconciliation in separate disposable repositories; reconcile ancestry before any normal non-force push. Have a fresh maintainer subagent independently identify the next task. Record actual results in `evidence/recovery.md` and the log.

- [ ] **Step 5: Final handoff checkpoint**

Update `HANDOFF.md`, `PROGRESS.md`, `TASKS.md`, `evidence/current.json` and `CHANGELOG.md` with final head, verification, recovery and pending owner acceptance. Regenerate/check status and diff, commit, push, fetch and compare SHAs. Confirm draft PR #14 points to that head and remains unmerged.

**Separate pending gates after Task 13:** owner interactive acceptance, then any milestone merge decision under ADR 006. Independent software/security review occurs once on the release candidate, not at this milestone merge. Qualified professional review, office/field acceptance, release, installation, migration, real-equipment enablement and server/API roadmap work remain separate. A passing software test is not engineering approval.

---

## Main-agent self-review record (December 18, 2026)

- **Specification coverage:** §§1–4 source production, exact real observations, allowances and non-goals map to Tasks 1–2 and the real/synthetic blocks in Tasks 5, 11–12. §5 resolver/configuration/full-route/model-browsing requirements map to Tasks 1–4. §6 both entries, existing/generated scope, complete configuration cards, Simple evidence and one Accept map to Tasks 6–7 and 10–12. §7 selection persistence, v1/v2 replay, no wizard run and offline/backup behavior map to Tasks 3, 5 and 12. §8 deterministic reconstruction, full structural equality, ledger states, restart recovery and client transaction map to Tasks 6–10 and the failure scenarios in Task 12. §9's four independent arithmetic fixtures map to Task 4 and UI demonstrations in Tasks 11–12. §10 synthetic fixtures map to Tasks 1, 11–12. §11 errors/edge cases map to the focused tests in Tasks 1–10 and the 14 Chromium demonstrations in Task 12. §§12–13 verification, 12 acceptance criteria, owner acceptance and separate gates map to Task 13. §14's inherited baseline is explicitly not represented as M7 verification.
- **Acceptance criteria trace:** real inspectable sources → Tasks 1–2/11; both entries and NAC membership → Tasks 4/6/11; 15/30 switching → Tasks 2/5/11–12; exact current bases/citations → Tasks 1–2/11; independent/full-route arithmetic → Tasks 4/12; allowance separation → Tasks 1–2/11; Unknown real pairings → Tasks 2/6–7/12; placement restrictions → Tasks 5/12; property preservation/atomicity → Tasks 6–9/12; schema-1/no-run/v2 persistence → Tasks 3/5–7/12; synthetic recovery/reopen → Tasks 8–12; full hosted/recovery/owner evidence → Task 13.
- **Planning-review corrections integrated:** restart pending entries follow the approved committed/retryable/integrity-blocked rules rather than blanket rejection; v2 types omit the v1 algorithm literal before adding literal 2; rejected attempts allow the approved identical same-ID retry or a changed new-ID draft; `ResolvedPanelEvidence` supplies Task 4's separate per-NAC/shared-supply evaluation; UI uses `EquipmentWizard.tsx` consistently; all server save work targets `server/api.ts`. A false report that startup recovery was absent was checked against approved §§8.2–8.3 and not propagated.
- **Placeholder and path scan:** no TBD/TODO/placeholder implementation steps. Every task names exact files, commands, expected red/green behavior and a commit. All referenced pre-existing focused Node/Chromium test files were confirmed on disk. New modules/specs are explicitly marked Create. No `projectApi.ts`, incompatible Node shim or invented production source path is used.
- **Type consistency:** `CompatibilitySettings`, `ConfigurationPin`, `CatalogConfiguration`, `NacRouteBinding`, `SelectionIdentity`, `ConfiguredEquipmentGroup`, `ConfiguredEquipmentCandidate`, `WizardEquipmentIntent`, `PlacementProposalV2`, `PlacementDecisionV2`, `PlacementEquipmentIntent` and `AcceptanceStatus` each have one contract and consistent consumers. V2 placement outputs use existing `PlacementOutputs`, `PlacementModification` and device-link types. `PackageModelPin` derives from the actual Equipment candidate panel. Existing `applyEquipmentCandidate()` retains its object argument and adds only optional identities. Legacy Equipment intent and v1 placement wire shapes remain explicit. SelectionContent excludes incomplete preview records. `AnyPlacementDecision` is used where v1/v2 are both valid; combined results require `PlacementDecisionV2`.
- **Test-first integrity:** every new behavior has an expected red before implementation. Existing `radialNacDrop` and fixed v1 digest fixtures are honestly labelled characterization controls rather than artificial reds. Each implementation task includes focused regression tests and TypeScript; Task 12 rebuilds before Chromium; Task 13 records actual totals and never treats inherited results or software tests as engineering approval.

**Plan status:** prepared and self-reviewed; explicit owner approval is still required before any production or test implementation.
