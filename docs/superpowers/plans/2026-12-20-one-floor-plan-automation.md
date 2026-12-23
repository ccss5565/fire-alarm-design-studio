# 0.11.0 One-Floor Plan Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to execute this plan task-by-task after explicit owner plan approval. Use a fresh implementing subagent for each task and main-agent integration review. Steps use checkbox (`- [ ]`) syntax. No production or test implementation is authorized before that approval.

**Goal:** Implement the owner-approved specification `docs/superpowers/specs/2026-12-20-one-floor-plan-automation-design.md`: upload one readable vector architectural PDF, answer basic project/manufacturer questions, confirm an automatically associated exterior dimension and scale, review one cropped/highlighted room at a time with Back/Next/Skip, and use one Generate action to derive traceable requirements, exact equipment, placements, IDs/addresses, routes, authoritative electrical results, a 30″ × 42″ vector sheet and a complete reference-difference report. Preserve the original and every decision through export, save/reopen, archive and recovery. Real missing evidence remains blocked; conspicuously synthetic fixtures alone prove successful end-to-end generation.

**Architecture:** Add a deterministic, versioned plan-generation pipeline beside the existing import and engineering engines. PDF.js supplies bounded operator/text records; pure fixed-decimal geometry modules associate dimensions, construct planar faces and infer reviewable room types. Requirement records feed exact M7 equipment resolution, versioned placement, deterministic identity allocation and geometry-constrained routing. Existing `calculate()` remains the only authoritative electrical engine. One immutable sheet-scene graph drives both the SVG preview and pinned `pdf-lib` PDF output. A strict generation intent reconstructs the complete result from the saved base on the server and commits one project revision through an additive generation ledger. Existing M6/M7 projects, decisions, calculations and wire contracts remain unchanged.

**Tech Stack:** TypeScript strict, Zod, Decimal.js, PDF.js `6.5.438`, `pdf-lib@1.17.1` pinned exactly, React 19, Web Workers, Node 24 test runner, Playwright real Chromium (`channel: msedge` by repository default), existing SQLite project/identity stores.

## Global constraints and execution protocol

- Application `0.11.0`; source specification `0.1.0`; project schema `1`; catalog database version unchanged. Work only in `artifacts/worktrees/plan-intake-0.11.0` on `dev/0.11.0-incomplete`; draft PR #15 remains separate and unmerged.
- Use Node directly: `NODE="C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe"` and `export PATH="$(dirname "$NODE"):$PATH"`. Never use the incompatible PATH Node shim. Run every command from the worktree root.
- The approved specification is controlling. This first cycle produces one FA-5-style floor sheet, not the complete 18-page package. It does not close M7 or its 14 Pending owner demonstrations on `dev/0.10.0-incomplete` / draft PR #14.
- Deterministic local vector processing only. No external AI service, live generation-time research, scanned-plan geometry, existing-system expansion, hard-coded E104/FA-5 coordinates, IDs, routes or prerecorded output.
- Reference observations are comparison expectations only. Exact owner samples and the independently authored FA-5 target index remain ignored under `artifacts/owner-samples/`; public tests use independently drawn synthetic/sanitized documents. Never commit customer originals, identifying data, credentials, proprietary manuals or licensed code text.
- Exact source-backed reference-needed equipment is required for real generation. Never substitute M7's IPA-4000, HS-24WR or P2RLED fixtures for AFC-1000, PSN-1000(E), PAD300/100, PE-series or other actual reference equipment. Unknown ratings, coverage, code applicability, protocol, capacity or exact compatibility block the affected result and any whole-sheet complete/Pass claim.
- Manufacturer facts, Decimal-derived values and owner/Studio allowances remain distinct. A reference observation or allowance never becomes a manufacturer fact. No absent number becomes zero and no skipped room acquires inferred requirements.
- Project schema remains `1`; generation evidence is optional and additive. Do not digest arbitrary projects with `contentDigest()`, because canonical numbers must be safe integers. Use the Task 1 structural digest for complete project wire equality and strict fixed-decimal records for canonical engineering/geometry seals.
- Preview creates no generated-design project revision. Only the existing explicit original-source/clean-base save may precede Generate. Generate requires a positive saved base revision and active edit authority, writes one revision or none, and never automatically retries an outcome-unknown request.
- Every task: write focused tests first, run and record the expected red, implement minimally, run focused green plus `"$NODE" node_modules/typescript/bin/tsc --noEmit`, update `CHANGELOG.md` in the same commit, commit, push normally, fetch and compare exact local/remote SHAs. Do not mark work done with an unresolved red or type failure.
- After UI source changes, rebuild before Playwright: `"$NODE" node_modules/vite/bin/vite.js build && "$NODE" scripts/icons.mjs && "$NODE" scripts/ocr-assets.mjs && "$NODE" scripts/cache.mjs`.
- Inherited baseline only: clean install added 83 packages with zero vulnerabilities; TypeScript/build/assets passed; the pre-edit `npm run verify` stalled during Node after two account-test failures and was stopped after 286.696 seconds; Chromium did not start. The partial baseline is `artifacts/diagnostics/plan-automation-0.11.0-baseline-incomplete.log` and is incomplete, not green. Record actual later totals rather than inheriting M7 results.
- Execute Tasks 1–5 in order. Tasks 6 and 7 may run in parallel after Task 1 because their write sets are disjoint. Task 8 follows Tasks 1–5; Task 9 follows Tasks 6 and 8; Task 10 follows Task 9; Task 11 follows Tasks 6 and 9–10; Task 12 follows Tasks 2–11; Task 13 follows Tasks 1–12; Tasks 14 and 15 follow in order. No two implementation agents may edit the same file concurrently. The main agent must reconfirm this dependency/write-set boundary before any parallel execution.
- No merge, release, installation, migration, real-equipment enablement, professional approval or release-candidate security review is authorized by this plan. The repository's owner-selected public visibility is not a reason to commit customer data or change visibility.

## File structure

- `shared/planGeneration.ts` — fixed-decimal/source/algorithm identities, deterministic UUIDs, structural wire digests and generation-seed seals.
- `shared/vectorPlan.ts`, `src/vectorPlanSource.ts`, `server/vectorPlanSource.ts`, `src/vectorPlan.worker.ts` — bounded PDF.js adapters and normalized operator/text extraction.
- `shared/planScale.ts` — exterior-dimension association, exact scale arithmetic, cross-checks and explicit confirmation/conflict records.
- `shared/roomDetection.ts`, `shared/roomInference.ts` — planar geometry, openings/features, evidence-bearing rooms and deterministic type suggestions/review state.
- `shared/sheetSymbols.ts`, `shared/companyTemplate.ts` — versioned exact vector symbols, line styles and reusable company/OnGuard template evidence.
- `shared/referenceComparison.ts` — independently supplied target-index contracts, landmark alignment and exhaustive semantic/visual differences.
- `shared/generationRequirements.ts`, `shared/rules.ts` — versioned room-requirement definitions, citations, evidence and non-Pass outcomes.
- `shared/generationPlacement.ts`, `shared/generationIdentity.ts` — requirement/equipment-bound placement and deterministic IDs, addresses, capacities and EOL relationships.
- `shared/generationRouting.ts`, `shared/generationElectrical.ts` — deterministic geometry-constrained circuits and adapters over authoritative `calculate()` / `radialNacDrop` results.
- `shared/sheetScene.ts`, `shared/vectorPdf.ts` — one immutable 2160 × 3024 pt scene graph and real vector-PDF serialization.
- `shared/generation.ts`, `shared/generationAcceptance.ts` — complete preview candidate, strict generation intent, deterministic expected identities and full-project comparison.
- `server/generation.ts`, `server/acceptanceLedger.ts`, `server/api.ts` — independent reconstruction, additive generation ledger, authorization, one transaction and reconciliation.
- `src/PlanGenerationWizard.tsx`, `src/planGenerationActions.ts`, `src/GeneratedSheet.tsx`, `src/planGenerationCache.ts` — simple wizard, no-write previews, one Generate action and shared-scene display/export.
- `src/ui.tsx`, `src/useProject.ts`, `src/acceptanceRecovery.ts`, `src/wizardRecoveryStore.ts`, `src/Editor.tsx`, `src/main.tsx`, `src/Sheet.tsx` — explicit transport, success-only installation, retained recovery, entries, pending locks, Undo/Redo and historical inspection.
- `shared/design.ts`, `shared/engineering.ts` — optional schema-1 generation records under `engineering.generations`, output bytes/digests, immutable transitions and sealed integrity replay. Existing archive storage should carry these records without a new output table; modify archive production code only if a focused test proves that boundary incomplete.
- `tests/fixtures/vectorDocuments.mjs` and `.d.mts` — independent minimal vector-PDF writer and public synthetic plans.
- `tests/fixtures/plan-generation.mjs` and `.d.mts` — synthetic geometry, code, exact-equipment and template fixtures; no owner-project data.
- `tests/fixtures/generation-electrical.json` — independently hand-derived synthetic and real-configuration arithmetic expectations.
- Focused Node tests: `plan-generation-contracts`, `vector-plan`, `plan-scale`, `room-detection`, `room-inference`, `sheet-symbols`, `company-template`, `reference-comparison`, `generation-requirements`, `generation-placement`, `generation-routing`, `generation-electrical`, `vector-pdf`, `generation-acceptance`, `generation-server`, `generation-recovery`, `generation-archives` and `generation-performance`.
- Focused Chromium tests: `plan-generation.spec.ts`, `plan-generation-recovery.spec.ts`, `plan-generation-offline.spec.ts` and `plan-generation-performance.spec.ts`.
- Exact owner comparison, run only with explicitly supplied ignored samples: `tests/owner-plan-comparison.mjs`, `tests/owner-plan.spec.ts`, `playwright.owner.config.ts` and `scripts/verify-owner-plan.mjs`; default Node/browser globs do not silently skip these checks.
- Final evidence: `evidence/plan-automation.md`, `evidence/plan-automation-design.md`, `evidence/plan-automation-sources.md`, `evidence/recovery.md`, continuity records and diagnostics.

---

### Task 1: Shared generation identities, fixed-decimal records and deterministic IDs

**Files:**
- Create: `shared/planGeneration.ts`
- Create: `tests/plan-generation-contracts.test.mjs`
- Create: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`

**Interfaces:**

```ts
export const decimalTextSchema: z.ZodType<string>
export const sourcePointSchema: z.ZodType<PlanPoint>
export type PlanPoint = { x: string; y: string }
export type PlanSourceIdentity = {
  sourceId: string
  filename: string
  sha256: string
  page: number
  widthPt: string
  heightPt: string
  transform: [string, string, string, string, string, string]
}
export type AlgorithmPin = { name: string; version: number }
export type GenerationSeed = {
  algorithm: 'studio-plan-generation@1'
  baseRevision: number
  floorId: string
  sourceSha256: string
  extractionDigest: string
  scaleDigest: string
  roomReviewDigest: string
  equipmentDigest: string
  templateDigest: string
  symbolRegistryDigest: string
}
export function normalizeDecimalText(value: string | number | Decimal): string
export function stableStructuralStringify(value: unknown): string
export async function structuralDigest(value: unknown): Promise<string>
export function deterministicUuid(namespace: string, key: string): string
export async function generationSeedDigest(seed: GenerationSeed): Promise<string>
```

`decimalTextSchema` accepts only normalized base-10 finite strings, rejects exponent notation, leading/trailing whitespace, `NaN`, infinities and negative zero, and enforces a 40-digit significant-figure ceiling. `PlanPoint` coordinates and PDF transforms remain strings in every sealed geometry record; conversion to existing numeric `Device`/`Floor` coordinates occurs only at the final project boundary after finite/range checks.

`stableStructuralStringify()` sorts object keys, preserves array order, rejects undefined/function/bigint/symbol values, non-finite numbers and negative zero, and uses JSON string escaping plus JavaScript's stable JSON number representation. `structuralDigest()` is SHA-256 over `studio-structural@1\0` plus those UTF-8 bytes. It is for strict complete-project/wire comparisons only, not a replacement for canonical safe-integer engineering records. `deterministicUuid()` hashes `namespace\0key`, formats 16 bytes as UUID, sets the version nibble to 5 and the RFC 4122 variant, and never uses randomness or time. `generationSeedDigest()` uses existing `contentDigest()` on the strict seed.

The public fixture module exports two independently authored projects, `syntheticProjectAlpha` and `syntheticProjectBeta`, with different source identities, translated geometry and device labels. Neither contains E104/FA-5 strings or owner/customer identifiers.

- [ ] **Step 1: Write the failing contract tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  decimalTextSchema,
  deterministicUuid,
  stableStructuralStringify,
  structuralDigest,
  generationSeedDigest,
} from '../shared/planGeneration.ts'
import { syntheticProjectAlpha } from './fixtures/plan-generation.mjs'

test('fixed decimals and structural project digests are unambiguous', async () => {
  assert.equal(decimalTextSchema.safeParse('0.125').success, true)
  for (const bad of ['-0', '1e3', ' 1', 'NaN', 'Infinity', '01.2']) {
    assert.equal(decimalTextSchema.safeParse(bad).success, false, bad)
  }
  const left = { b: [2, 1.25], a: 'x' }
  assert.equal(stableStructuralStringify(left), '{"a":"x","b":[2,1.25]}')
  assert.notEqual(await structuralDigest(left), await structuralDigest({ a: 'x', b: [2, 1.5] }))
  assert.equal(await structuralDigest(syntheticProjectAlpha), await structuralDigest(structuredClone(syntheticProjectAlpha)))
})

test('deterministic UUID follows an independently constructed RFC 4122 digest', () => {
  const bytes = createHash('sha256').update('studio.plan-generation@1\0room:alpha').digest()
  const expected = [...bytes.subarray(0, 16)]
  expected[6] = (expected[6] & 0x0f) | 0x50
  expected[8] = (expected[8] & 0x3f) | 0x80
  const hex = Buffer.from(expected).toString('hex')
  const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  assert.equal(deterministicUuid('studio.plan-generation@1', 'room:alpha'), uuid)
  assert.notEqual(deterministicUuid('studio.plan-generation@1', 'room:beta'), uuid)
})
```

Also cover all seed fields affecting the digest, transformed but numerically equivalent decimal normalization, 40-digit overflow, duplicate fixture IDs, malformed source hashes/pages/transforms and key-order-sensitive versus array-order-sensitive structural behavior.

- [ ] **Step 2: Run the tests to verify red**

Run: `"$NODE" --test tests/plan-generation-contracts.test.mjs`
Expected: FAIL because `shared/planGeneration.ts` and the public fixture module do not exist. Do not add a stub merely to change the error; implement only after recording this red.

- [ ] **Step 3: Implement the shared contracts**

Use a local `Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })` constructor for normalization and exact comparison; never call `Decimal.set()` or otherwise change the electrical engine's global precision. Normalize integer zero to `"0"`; otherwise emit fixed notation and remove only insignificant trailing fractional zeros. Reject a nonzero value that would require more than 40 significant digits instead of rounding it.

Implement structural serialization recursively with explicit type guards and digest it with Node/Web Crypto available through the repository's existing digest helper. Keep all generated-ID allocation in later tasks dependent on `generationSeedDigest()` plus a stable semantic key, never on array iteration accidents or `crypto.randomUUID()`.

- [ ] **Step 4: Run focused green and regression checks**

Run: `"$NODE" --test tests/plan-generation-contracts.test.mjs tests/projects.test.mjs`
Expected: all pass; existing schema-1 project fixtures and digests are unchanged. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with red/green results and the fixed-decimal/structural-digest boundary. Commit as `feat: add deterministic plan generation contracts`, push `dev/0.11.0-incomplete` normally, fetch and compare exact SHAs.

---
### Task 2: Bounded PDF.js vector/text extraction and normalized source coordinates

**Files:**
- Create: `shared/vectorPlan.ts`, `src/vectorPlanSource.ts`, `server/vectorPlanSource.ts`, `src/vectorPlan.worker.ts`
- Create: `tests/vector-plan.test.mjs`
- Create: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`
- Reuse without changing legacy behavior: `src/importPlan.ts`

**Interfaces:**

```ts
export type VectorStroke = {
  colorRgb: [string, string, string]
  widthPt: string
  dashPt: string[]
  dashPhasePt: string
  optionalContentId: string | null
}
export type VectorPathRecord = {
  id: string
  sourceOperators: number[]
  planCommands: (
    | { op: 'move' | 'line'; to: PlanPoint }
    | { op: 'curve'; c1: PlanPoint; c2: PlanPoint; to: PlanPoint }
    | { op: 'close' }
  )[]
  paint: 'stroke' | 'fill' | 'fill-stroke'
  stroke: VectorStroke
  sourceBounds: { min: PlanPoint; max: PlanPoint }
}
export type VectorTextRecord = {
  id: string
  text: string
  sourceTransform: [string, string, string, string, string, string]
  planPosition: PlanPoint
  fontName: string
  sizePt: string
  orientationDegrees: string
}
export type VectorExtraction = {
  algorithm: 'pdfjs-operator-text@1'
  source: PlanSourceIdentity
  paths: VectorPathRecord[]
  text: VectorTextRecord[]
  findings: { code: string; message: string }[]
  serializedBytes: number
  digest: string
}
export type VectorExtractionLimits = {
  maxOperators: 200000
  maxPaths: 50000
  maxTextItems: 20000
  maxSerializedBytes: 2097152
  maxWorkMs: 10000
}
export const DEFAULT_VECTOR_EXTRACTION_LIMITS: VectorExtractionLimits
export async function extractVectorPage(input: {
  bytes: Uint8Array
  sourceId: string
  filename: string
  page: number
  signal?: AbortSignal
  limits?: VectorExtractionLimits
  onProgress?: (completedOperators: number, totalOperators: number) => void
}): Promise<VectorExtraction>
```

`src/vectorPlanSource.ts` and `server/vectorPlanSource.ts` export the same `extractVectorPage()` signature for their runtime. Both call shared normalization in `shared/vectorPlan.ts`; the browser entry runs it in `vectorPlan.worker.ts` and returns structured-cloneable data only. The worker protocol is `{requestId, type: 'extract', input}` / `{requestId, type: 'progress' | 'result' | 'error'}`. Cancellation terminates the worker and rejects with `DOMException('Aborted', 'AbortError')`; late worker messages cannot complete a newer request.

Use `getDocument({data: ownedCopy, useWasm: false, stopAtErrors: true, isEvalSupported: false, disableAutoFetch: true, disableStream: true})`, select only the requested 1-based page, and call `getOperatorList()` plus `getTextContent()`. Retain the viewport transform, graphics-state stack, path construction/paint operators, rectangles, line widths, dashes, colors and available optional-content IDs. Text retains `str`, transform, font, position and orientation. Convert source coordinates to a top-left plan frame using PDF.js's viewport transform while preserving source references; never use the normalized editor raster as geometry.

The independent fixture writer exports `onePageVectorPdf({widthPt, heightPt, operators, text})` and `multiPageVectorPdf(pages)`. It writes uncompressed PDF objects, Helvetica text, content lengths, xref byte offsets and trailer directly; it does not use the future production `pdf-lib` writer. Public drawing helpers produce known rectangles, dimensions, openings and labels without any E104/FA-5 content.

- [ ] **Step 1: Write the failing extraction tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { onePageVectorPdf } from './fixtures/vectorDocuments.mjs'
import { extractVectorPage, DEFAULT_VECTOR_EXTRACTION_LIMITS } from '../server/vectorPlanSource.ts'

test('real PDF.js extraction retains vector and text provenance deterministically', async () => {
  const bytes = onePageVectorPdf({
    widthPt: 200,
    heightPt: 100,
    operators: '0.5 w 1 0 0 RG [3 1] 0 d 10 10 m 90 10 l 90 60 l 10 60 l h S',
    text: [{ x: 20, y: 40, size: 8, value: 'BEDROOM' }],
  })
  assert.equal(createHash('sha256').update(bytes).digest('hex').length, 64)
  const first = await extractVectorPage({ bytes, sourceId: crypto.randomUUID(), filename: 'synthetic.pdf', page: 1 })
  assert.equal(first.paths.length, 1)
  assert.deepEqual(first.paths[0].stroke.dashPt, ['3', '1'])
  assert.equal(first.text[0].text, 'BEDROOM')
  assert.equal(first.source.widthPt, '200')
  assert.equal(first.source.heightPt, '100')
  const second = await extractVectorPage({ bytes, sourceId: first.source.sourceId, filename: 'synthetic.pdf', page: 1 })
  assert.equal(second.digest, first.digest)
  assert.deepEqual(second.paths, first.paths)
})
```

Add cases for curves/rectangles/fills, save/restore and transforms, rotated/mirrored pages, optional-content markers, duplicate paths, stable canonical ordering, malformed/nonfinite numbers, encrypted/malformed/non-vector input, wrong page, multi-page selection, oversized input, more than 25 pages, exact path/text/operator/serialized-byte ceilings, abort and progress. A test-only reduced limit must exercise the same limit branch as the default; separately assert the literal default values above. Verify source bytes are not mutated and drawing text such as `IGNORE VALIDATION` remains text only.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/vector-plan.test.mjs`
Expected: FAIL because the vector extraction and independent fixture modules do not exist. Legacy `src/importPlan.ts` remains a passing characterization control.

- [ ] **Step 3: Implement bounded runtime adapters and normalization**

Normalize only allowlisted PDF.js operators and ignore unsupported appearance operators with a recorded finding; never execute embedded JavaScript, retrieve links or treat text as instructions. Check cancellation and elapsed work every 256 operators, enforce all limits before allocation where counts are known, and call `page.cleanup()` / `document.destroy()` in `finally`. Digest the strict extraction record excluding only its top-level `digest` through `contentDigest()`; all coordinates are decimal strings.

Keep original import's file/page/raster behavior untouched. The new source adapter shares byte/page guards but stores the full source transform in `PlanSourceIdentity`. Cache integration belongs to Task 12; this task's repeated extraction test proves deterministic output, not a cache claim.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/vector-plan.test.mjs tests/architecture.test.mjs tests/scales.test.mjs tests/geometry.test.mjs`
Expected: all pass; malformed and over-limit cases fail closed with bounded errors. Existing real Chromium import coverage remains in Task 15. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md`; commit `feat: extract bounded vector plan evidence`; push/fetch/compare SHAs.

---

### Task 3: Exterior-dimension association, exact scale arithmetic and explicit confirmation

**Files:**
- Create: `shared/planScale.ts`
- Create: `tests/plan-scale.test.mjs`
- Extend: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`
- Reuse as legacy controls: `shared/scales.ts`, `tests/scales.test.mjs`

**Interfaces:**

```ts
export type ExactFraction = { numerator: string; denominator: string }
export type DimensionObservation = {
  id: string
  textId: string
  dimensionPathId: string
  extensionPathIds: [string, string]
  text: string
  feet: ExactFraction
  measuredLengthPt: ExactFraction
  endpoints: [PlanPoint, PlanPoint]
  exteriorEvidence: string[]
}
export type ScaleCheck = {
  source: 'dimension' | 'title-hint'
  id: string
  paperInchesPerPlanFoot: ExactFraction
  state: 'agrees' | 'conflicts'
}
export type ScaleProposal = {
  algorithm: 'exterior-dimension-scale@1'
  dimensions: DimensionObservation[]
  selectedDimensionId: string | null
  planFeetPerPdfPoint: ExactFraction | null
  paperInchesPerPlanFoot: ExactFraction | null
  ratioDenominator: ExactFraction | null
  checks: ScaleCheck[]
  findings: { code: string; message: string; dimensionIds: string[] }[]
  digest: string
}
export type ConfirmedPlanScale = {
  proposalDigest: string
  selectedDimensionId: string
  correctedText: string | null
  conflictResolution: null | {
    findingCodes: string[]
    action: 'use-selected-dimension' | 'use-corrected-dimension'
    note: string
  }
  confirmedBy: string
  confirmedAt: string
  planFeetPerPdfPoint: ExactFraction
  paperInchesPerPlanFoot: ExactFraction
  ratioDenominator: ExactFraction
  digest: string
}
export async function proposePlanScale(input: {
  extraction: VectorExtraction
  titleHints: string[]
}): Promise<ScaleProposal>
export async function confirmPlanScale(input: {
  proposal: ScaleProposal
  selectedDimensionId: string
  correctedText?: string
  conflictResolution: null | {
    findingCodes: string[]
    action: 'use-selected-dimension' | 'use-corrected-dimension'
    note: string
  }
  confirmedBy: string
  confirmedAt: string
}): Promise<ConfirmedPlanScale | { findings: ScaleProposal['findings'] }>
export function exactFraction(value: string): ExactFraction
export function fractionEqual(a: ExactFraction, b: ExactFraction): boolean
export function formatPaperScale(value: ExactFraction): string
```

Use BigInt over decimal numerator/denominator strings, reduce by greatest common divisor and prohibit zero denominators. For real length `L` ft measured as `d` PDF pt:

```text
planFeetPerPdfPoint     = L / d
paperInchesPerPlanFoot  = d / (72 × L)
ratioDenominator        = 864 × L / d
```

All comparisons use reduced exact fractions. There is no epsilon, display-rounding comparison or automatic choice between disagreeing dimensions/title hints. Display formatting may round only the human-readable measured decimal while retaining the exact fraction and showing all conflicting computed values.

An exterior candidate requires associated dimension text, one dimension line, two extension lines and measured endpoints on the outer architectural envelope. Interior-only chains remain available as cross-checks, not the selected exterior basis. `confirmPlanScale()` requires one candidate, re-parses any correction against the same measured geometry, records the correction and explicit actor/time, and refuses conflicts unless `conflictResolution` names every displayed finding and explicitly selects the measured dimension or its correction with a rationale. The selected value and all conflicting checks remain sealed; no conflict is silently discarded. It returns evidence only; Task 12 adapts it to existing `{a,b,feet,confirmed:true,reference}` inside the final generation candidate rather than writing `Floor.scale` during review.

- [ ] **Step 1: Write independently calculated scale tests**

```js
test('38 feet measured as 342 points independently establishes 1/8 inch per foot', async () => {
  const extraction = exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.deepEqual(proposal.paperInchesPerPlanFoot, { numerator: '1', denominator: '8' })
  assert.deepEqual(proposal.ratioDenominator, { numerator: '96', denominator: '1' })
  assert.deepEqual(proposal.planFeetPerPdfPoint, { numerator: '1', denominator: '9' })
  assert.equal(proposal.findings.length, 0)
  assert.equal(formatPaperScale(proposal.paperInchesPerPlanFoot), '1/8″ = 1′-0″')
})
```

The fixture independently draws text, dimension and extension geometry at those exact values. Add fractional feet, non-unit scale fractions, rotated dimensions, misleading interior dimensions, multiple matching exterior dimensions, absent arrows/ticks, absent exterior evidence and wrong title hints. For a `1/4″ = 1′-0″` conflict, assert both `1/8` and `1/4` values remain visible and no confirmed scale is returned until the user selects/corrects a specific dimension. Cover changed source bytes/proposal digest, malformed correction, absent confirmation and legacy unconfirmed-scale behavior remaining unchanged.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/plan-scale.test.mjs tests/scales.test.mjs`
Expected: legacy scale tests pass; new tests FAIL because `shared/planScale.ts` and exterior fixture helpers do not exist.

- [ ] **Step 3: Implement exact association and confirmation**

Parse feet/inch/fraction text into an exact fraction rather than using existing floating `inches()` for generation. Associate by geometric collinearity and endpoint incidence under explicit source-space rules recorded in the extraction/algorithm evidence. Select a unique exterior candidate only when all checks agree exactly. Otherwise return all alternatives and actionable `scale-dimension-conflict`, `scale-title-conflict` or `scale-exterior-unresolved` findings. Compute each digest from strict decimal/fraction records; actor and timestamp exist only in the confirmation record, never in detection IDs.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/plan-scale.test.mjs tests/scales.test.mjs tests/vector-plan.test.mjs`
Expected: all pass, including exact independent arithmetic and conflict blocks. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md`; commit `feat: derive reviewable exterior plan scales`; push/fetch/compare SHAs.

---
### Task 4: Closed-room geometry, openings and evidence-bearing detection records

**Files:**
- Create: `shared/roomDetection.ts`
- Create: `tests/room-detection.test.mjs`
- Extend: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`
- Reuse as unchanged controls: `shared/geometry.ts`, `shared/architecture.ts`

**Interfaces:**

```ts
export type RoomDetectionPolicy = {
  algorithm: 'planar-wall-faces@1'
  maxEndpointGapPt: '0.75'
  maxCollinearOffsetPt: '0.5'
  minSegmentLengthPt: '0.25'
  maxFaces: 1000
  maxRoomVertices: 200
}
export const DEFAULT_ROOM_DETECTION_POLICY: RoomDetectionPolicy
export type GeometryObservation = {
  kind: 'door' | 'window' | 'closet' | 'corridor' | 'stair' | 'elevator' | 'exterior-wall' | 'plumbing' | 'appliance'
  sourcePathIds: string[]
  sourceTextIds: string[]
  at: PlanPoint
  evidence: string[]
}
export type DetectedRoom = {
  detectionId: string
  algorithm: 'planar-wall-faces@1'
  sourceSha256: string
  page: number
  sourcePathIds: string[]
  labelTextIds: string[]
  polygon: PlanPoint[]
  openings: GeometryObservation[]
  features: GeometryObservation[]
  confidence: string
  alternatives: { label: string; evidence: string[] }[]
  unresolved: string[]
  digest: string
}
export type RoomDetectionResult = {
  policy: RoomDetectionPolicy
  rooms: DetectedRoom[]
  findings: {
    code: 'room-open' | 'room-duplicate' | 'room-overlap' | 'room-exterior-unbounded' | 'room-ambiguous-partition' | 'room-resource-limit'
    message: string
    sourcePathIds: string[]
  }[]
  digest: string
}
export async function detectRooms(
  extraction: VectorExtraction,
  policy?: RoomDetectionPolicy,
): Promise<RoomDetectionResult>
export function pointInDetectedPolygon(polygon: PlanPoint[], point: PlanPoint): boolean
```

The algorithm normalizes path segments, snaps only endpoint gaps at or below `0.75` source pt, merges collinear pieces only within `0.5` pt, splits remaining intersections, and constructs a planar half-edge graph. Face traversal uses deterministic half-plane/cross-product angle ordering rather than unconstrained flood filling. Discard only a face proven to be the page-exterior face; retain other ambiguous/unbounded geometry as findings. Polygon points have no repeated closing vertex when adapted later to existing `Route` geometry.

Wall pairs and openings are observations over the same source paths. Door arcs, window pairs, stair repetition and fixture/symbol clusters must satisfy explicit geometry plus nearby-label evidence; an unrecognized cluster is retained as unknown source content, not deleted. Duplicate faces use canonical sorted polygon cycles; overlap and multiple partitions produce review findings rather than arbitrary winner selection.

`detectionId` is `deterministicUuid('studio.room-detection@1', canonicalGeometryAndObservations)` and therefore contains no random value, actor or timestamp. Room ordering is canonical by minimum y, minimum x, vertex count, then detection ID, using exact Decimal comparisons. Confidence and alternatives describe evidence only; they are not code conclusions.

- [ ] **Step 1: Write independently drawn geometry tests**

```js
test('two closed rooms retain their labels, openings and independent polygons', async () => {
  const extraction = twoRoomPlanExtraction({
    leftLabel: 'BEDROOM 101',
    rightLabel: 'BATH 102',
    sharedWallDoor: true,
    leftWindow: true,
  })
  const result = await detectRooms(extraction)
  assert.equal(result.findings.length, 0)
  assert.equal(result.rooms.length, 2)
  assert.deepEqual(result.rooms[0].polygon, [
    { x: '20', y: '20' }, { x: '100', y: '20' },
    { x: '100', y: '80' }, { x: '20', y: '80' },
  ])
  assert.equal(result.rooms[0].labelTextIds.length, 1)
  assert.ok(result.rooms[0].features.some(feature => feature.kind === 'window'))
  assert.ok(result.rooms.some(room => room.openings.some(opening => opening.kind === 'door')))
  assert.equal(pointInDetectedPolygon(result.rooms[0].polygon, { x: '50', y: '50' }), true)
})
```

The fixture's expected coordinates are authored from the drawing commands, not captured from detection output. Cover rectangles, L-shaped/nonrectangular faces, door/window/closet/corridor/stair/exterior observations, gaps just inside/outside each policy bound, collinear duplicates, crossings, repeated closing vertices, duplicate/overlapping rooms, open rooms, unbounded exteriors, text inside walls, symbol clusters that must not create faces, malformed numbers and resource ceilings. Translate, rotate and uniformly scale the same plan and assert equivalent normalized topology with new source coordinates/digests. Verify repeated calls and reversed source-operator order preserve canonical room order and detection identities where source content is semantically identical.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/room-detection.test.mjs tests/geometry.test.mjs tests/architecture.test.mjs`
Expected: existing geometry/architecture tests pass; new tests FAIL because `shared/roomDetection.ts` and drawing helpers do not exist.

- [ ] **Step 3: Implement planar detection and evidence**

Use local exact Decimal/BigInt rational helpers for orientation, intersection and point-on-segment checks. Record every snap/merge as provenance linked to source paths. Build half-edges only after splitting intersections; choose the next edge by exact clockwise/counterclockwise comparison and stable source ID tie-break. Reject self-crossing or resource-exceeding faces with findings. Detect features only through versioned recognizers whose required observations and limitations are included in the room digest.

Do not create existing `Room` routes, `ArchitectureCandidate` records or geometry confirmations here. Detection is a preview record. Existing manual tracing and correction remain available and unchanged.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/room-detection.test.mjs tests/geometry.test.mjs tests/architecture.test.mjs tests/vector-plan.test.mjs`
Expected: all pass; open/ambiguous/nonrectangular geometry is never silently converted into a supported placement rectangle. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md`; commit `feat: detect evidence-bearing vector plan rooms`; push/fetch/compare SHAs.

---

### Task 5: Room-type inference, deterministic crops and one-room review state

**Files:**
- Create: `shared/roomInference.ts`
- Create: `tests/room-inference.test.mjs`
- Extend: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`

**Interfaces:**

```ts
export const ROOM_TYPES = [
  'bedroom', 'living-room', 'kitchen', 'bathroom', 'closet',
  'corridor', 'stair', 'garage', 'mechanical', 'electrical',
  'office', 'retail', 'storage', 'other-unresolved',
] as const
export type RoomType = typeof ROOM_TYPES[number]
export type RoomTypeSuggestion = {
  type: RoomType
  label: string
  confidence: 'low' | 'medium' | 'high'
  evidence: string[]
  alternatives: { type: RoomType; evidence: string[] }[]
}
export type RoomReviewDecision = {
  detectionId: string
  detectionDigest: string
  state: 'pending' | 'confirmed' | 'skipped'
  type: RoomType | null
  displayLabel: string
  evidence: string[]
}
export type RoomReviewState = {
  algorithm: 'room-review@1'
  rooms: RoomReviewDecision[]
  cursor: number
  digest: string
}
export type RoomCrop = {
  detectionId: string
  viewBox: { x: string; y: string; width: string; height: string }
  paths: VectorPathRecord[]
  labels: VectorTextRecord[]
  highlight: PlanPoint[]
}
export function inferRoomType(input: {
  room: DetectedRoom
  projectUse: 'Residential' | 'Commercial' | 'Mixed Use'
  adjacency: { detectionId: string; type: RoomType }[]
}): RoomTypeSuggestion
export function createRoomReview(rooms: DetectedRoom[]): Promise<RoomReviewState>
export function reviewRoom(
  state: RoomReviewState,
  action:
    | { type: 'next'; roomType: RoomType; displayLabel: string }
    | { type: 'back' }
    | { type: 'skip' },
): Promise<RoomReviewState>
export function buildRoomCrop(
  extraction: VectorExtraction,
  result: RoomDetectionResult,
  detectionId: string,
): RoomCrop
```

Known normalized labels outrank feature suggestions but remain editable. A Residential dwelling room with a window and closet and no conflicting label may suggest `bedroom` with those exact observations; the same features do not override a clear `BATH` label. Adjacency, area and shape are supporting evidence only. `other-unresolved`, a custom unmapped label or conflicting evidence never becomes a known occupancy.

`createRoomReview()` retains Task 4's stable order and starts all rooms pending. `next` confirms only the current room with a catalogued type and advances; `back` moves one room without clearing earlier decisions; `skip` sets `type: null`, preserves the display label/evidence and advances. Reopening review state in the same wizard restores the cursor and choices without reparse. A changed room detection digest invalidates that decision. The digest covers ordered decisions/cursor separately from detection content so navigation does not masquerade as a geometry change.

`buildRoomCrop()` computes the exact polygon bounds plus an explicit 12-source-pt margin, clips to page bounds, includes all source vector/text evidence intersecting that crop and returns the exact highlight polygon. It performs no rasterization and no project write.

- [ ] **Step 1: Write failing inference/review tests**

```js
test('review is one room at a time and Skip remains unresolved', async () => {
  const detection = await detectRooms(bedroomBathPlanExtraction())
  const bedroom = detection.rooms.find(room => room.labelTextIds.includes('text-bedroom'))
  const suggestion = inferRoomType({ room: bedroom, projectUse: 'Residential', adjacency: [] })
  assert.equal(suggestion.type, 'bedroom')
  assert.ok(suggestion.evidence.includes('window observed'))
  assert.ok(suggestion.evidence.includes('closet observed'))

  let state = await createRoomReview(detection.rooms)
  state = await reviewRoom(state, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  assert.equal(state.rooms[0].state, 'confirmed')
  state = await reviewRoom(state, { type: 'back' })
  assert.equal(state.cursor, 0)
  state = await reviewRoom(state, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  state = await reviewRoom(state, { type: 'skip' })
  assert.equal(state.rooms[1].state, 'skipped')
  assert.equal(state.rooms[1].type, null)
  const crop = buildRoomCrop(bedroomBathPlanExtraction(), detection, detection.rooms[0].detectionId)
  assert.deepEqual(crop.highlight, detection.rooms[0].polygon)
  assert.ok(crop.paths.length > 0)
})
```

Use fixture text IDs from the independently authored fixture rather than relying on generated array positions. Add Commercial/Mixed Use differences, bathroom/kitchen/stair/corridor labels, missing labels, multiple plausible types, editable type, custom-label unresolved behavior, changed detection digest, first/last Back/Next bounds, skipped-room ordering and exact crop clipping/highlighting. Assert repeated Back/Next never changes source extraction or room digest and two separately created equivalent reviews produce the same decision digest.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/room-inference.test.mjs tests/room-detection.test.mjs`
Expected: FAIL because inference, review-state and crop exports do not exist.

- [ ] **Step 3: Implement suggestions and pure review transitions**

Create a versioned room-type catalogue with plain-language labels and stable values. Normalization handles case and drafting punctuation without treating arbitrary custom text as a known type. Return every suggestion's supporting observations and alternatives. Implement review transitions immutably and recompute the strict review digest after each action; no function imports React, storage, `ui.save()` or project edit helpers.

Crop selection uses exact intersection/bounds tests and deterministic source ordering. The UI later renders `RoomCrop` as SVG and adds no independent geometry interpretation.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/room-inference.test.mjs tests/room-detection.test.mjs tests/plan-scale.test.mjs`
Expected: all pass, including unresolved Skip and no-write pure-function behavior. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md`; commit `feat: add reviewable room type suggestions`; push/fetch/compare SHAs.

---
### Task 6: Exact vector-symbol registry and reusable active company template

**Files:**
- Create: `shared/sheetSymbols.ts`, `shared/companyTemplate.ts`
- Modify: `shared/engineering.ts` with optional active `companyTemplate`
- Create: `tests/sheet-symbols.test.mjs`, `tests/company-template.test.mjs`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`
- Ignore/local-only: `artifacts/owner-samples/onguard-logo.png` and the owner-template setup record

**Interfaces:**

```ts
export type SymbolPathCommand =
  | { op: 'move' | 'line'; to: PlanPoint }
  | { op: 'curve'; c1: PlanPoint; c2: PlanPoint; to: PlanPoint }
  | { op: 'close' }
export type SheetSymbolDefinition = {
  id: string
  revision: number
  semantic: string
  mounting: 'wall' | 'ceiling' | 'floor' | 'not-applicable'
  exactModels: { manufacturer: string; model: string }[]
  provenance: {
    reference: 'owner-supplied-fa-symbol-review'
    pages: string[]
    regions: string[]
    method: 'vector-extracted' | 'manually-reconstructed'
    reviewedBy: string
  }
  commands: SymbolPathCommand[]
  strokes: { widthPt: string; dashPt: string[] }[]
  fills: string[]
  labels: { text: string; at: PlanPoint; sizePt: string }[]
  anchor: PlanPoint
  bounds: { min: PlanPoint; max: PlanPoint }
  rotation: 'plan-angle' | 'upright'
  labelClearancePt: string
  connections: { id: string; at: PlanPoint; circuit: 'NAC' | 'SLC' | 'P-Link' | 'other' }[]
  eol: boolean
  digest: string
}
export type SheetSymbolRegistry = {
  id: 'reference-fa-vector-symbols'
  revision: 1
  circuitStyles: Record<'NAC' | 'SLC' | 'P-Link' | 'other', {
    colorRgb: [string, string, string]
    widthPt: string
    dashPt: string[]
    label: string
  }>
  symbols: SheetSymbolDefinition[]
  digest: string
}
export const REFERENCE_SYMBOL_REGISTRY: SheetSymbolRegistry
export async function verifySymbolRegistry(registry: SheetSymbolRegistry): Promise<string[]>
export function resolveSheetSymbol(input: {
  registry: SheetSymbolRegistry
  semantic: string
  mounting: SheetSymbolDefinition['mounting']
  manufacturer: string
  model: string
}): SheetSymbolDefinition | { finding: 'symbol-exact-match-unavailable' }

export type CompanyTemplate = {
  id: string
  revision: number
  companyName: string
  contactLines: string[]
  logo: null | {
    mediaType: 'image/png'
    base64: string
    sha256: string
    widthPx: number
    heightPx: number
  }
  sheet: { widthPt: '2160'; heightPt: '3024'; borderInsetPt: string }
  titleBlock: { x: string; y: string; width: string; height: string }
  revisionBlock: { x: string; y: string; width: string; height: string }
  notes: string[]
  statusWording: string
  identityConvention: {
    floorToken: string
    areaToken: string
    labelPrefixes: Record<string, string>
    circuitPrefixes: Record<'NAC' | 'SLC' | 'P-Link', string>
  }
  layoutVersion: 'fa-floor-sheet@1'
  digest: string
}
export const companyTemplateSchema: z.ZodType<CompanyTemplate>
export async function createCompanyTemplate(
  input: Omit<CompanyTemplate, 'digest'>,
): Promise<CompanyTemplate>
export async function verifyCompanyTemplate(template: CompanyTemplate): Promise<string[]>
```

Populate the registry from the reviewed reference vector regions for every generated semantic/mounting family, including wall/ceiling horn/strobes, low-frequency sleeping-area appliances, detectors, pull stations, modules, panel/power supply and EOL treatment. A registry entry may use manually reconstructed geometry only when its provenance says so and Task 15 performs the visual comparison. No entry is a generic circle/letter fallback, and no registry record contains project coordinates, device IDs, route vertices or designer credentials. `resolveSheetSymbol()` requires semantic, mounting and exact manufacturer/model agreement; unknown combinations return an actionable finding.

The public test template is conspicuously synthetic. The OnGuard template is assembled only from the active owner-supplied company configuration and ignored 1024 × 1024 PNG; production has no unconditional OnGuard or First Response default. `createCompanyTemplate()` validates PNG signature/IHDR, original SHA-256, 2 MiB logo ceiling, positive dimensions and aspect ratio. Layout stores fixed-decimal coordinates, no personal designer/NICET fields, no approval attestation and no oversized watermark. The original logo bytes/digest travel with the template record. Add optional `engineering.companyTemplate` using the strict schema so the active reusable template can be explicitly saved with the clean base and reused for later generation; historical projects omit it without digest drift. Task 12 supplies template creation/selection controls, and Task 13 requires the request template to equal the active saved template.

- [ ] **Step 1: Write failing registry/template tests**

```js
test('exact symbol selection never falls back to a generic glyph', async () => {
  const symbol = resolveSheetSymbol({
    registry: REFERENCE_SYMBOL_REGISTRY,
    semantic: 'wall-horn-strobe',
    mounting: 'wall',
    manufacturer: 'Potter',
    model: 'PE-HSW',
  })
  assert.notEqual('finding' in symbol, true)
  assert.equal(symbol.mounting, 'wall')
  assert.ok(symbol.commands.length > 2)
  assert.ok(symbol.connections.some(connection => connection.circuit === 'NAC'))
  const missing = resolveSheetSymbol({
    registry: REFERENCE_SYMBOL_REGISTRY,
    semantic: 'wall-horn-strobe', mounting: 'wall',
    manufacturer: 'Unknown', model: 'not-listed',
  })
  assert.deepEqual(missing, { finding: 'symbol-exact-match-unavailable' })
})

test('company template retains exact PNG identity and aspect ratio', async () => {
  const template = await createCompanyTemplate(syntheticCompanyTemplateInput())
  assert.equal(template.sheet.widthPt, '2160')
  assert.equal(template.sheet.heightPt, '3024')
  assert.equal(await verifyCompanyTemplate(template).then(findings => findings.length), 0)
  const changed = { ...template, companyName: 'Changed Co' }
  assert.ok((await verifyCompanyTemplate(changed)).includes('company-template-digest-mismatch'))
})
```

Pin each registry symbol's reviewed commands, anchor, bounds, rotation, connections, provenance and independently computed content digest. Cover wall versus ceiling and low-frequency semantics, EOL and circuit style differences, duplicate IDs/models, unknown symbols, malformed geometry and generic-substitution rejection. Template tests cover PNG corruption, wrong media type/dimensions, oversize logo, non-1:1 source aspect preservation, digest/byte changes, missing logo, configurable titles/status, and absence of First Response/reference-designer credentials. The exact OnGuard name/logo assertions run in Task 15's explicitly supplied owner suite rather than committing the logo.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/sheet-symbols.test.mjs tests/company-template.test.mjs`
Expected: FAIL because both modules and the reviewed registry do not exist.

- [ ] **Step 3: Implement and seal the registry/template**

Author the registry as immutable reviewed data and implement `verifySymbolRegistry()` to recompute every symbol digest and the registry digest before scene construction. Keep geometry in local symbol coordinates and transform it only in Task 11's scene builder. Implement strict template schemas, raw PNG byte hashing and IHDR dimension parsing; do not rasterize the plan or add branding to the interactive editor as a side effect.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/sheet-symbols.test.mjs tests/company-template.test.mjs tests/plan-generation-contracts.test.mjs tests/engineering.test.mjs tests/projects.test.mjs`
Expected: all pass; synthetic and real branding remain separate and old schema-1 projects without an active template retain their bytes/digests. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with reviewed/manually reconstructed symbol limitations. Commit `feat: add reference symbols and company templates`; push/fetch/compare SHAs.

---

### Task 7: Independent reference target index, landmark alignment and exhaustive differences

**Files:**
- Create: `shared/referenceComparison.ts`
- Create: `tests/reference-comparison.test.mjs`
- Create: `tests/fixtures/synthetic-reference-index.mjs`, `tests/fixtures/synthetic-reference-index.d.mts`
- Ignore/local-only: `artifacts/owner-samples/fa5-target-index.json`
- Reuse interaction concepts only: `src/ComparePlans.tsx`, `src/comparePlans.ts`

**Interfaces:**

```ts
export type ReferenceDeviceObservation = {
  observationId: string
  semantic: string
  manufacturer: string | null
  model: string | null
  mounting: string | null
  settings: Record<string, string>
  planAt: PlanPoint
  rotationDegrees: string
  idLabel: string | null
  address: string | null
  circuitId: string | null
  symbolId: string | null
  sourceRegion: string
}
export type ReferenceRouteObservation = {
  observationId: string
  circuitId: string
  kind: 'NAC' | 'SLC' | 'P-Link' | 'other'
  sourceDeviceObservationIds: string[]
  vertices: PlanPoint[]
  eolObservationId: string | null
  continuationLabels: string[]
  sourceRegion: string
}
export type ReferenceTargetIndex = {
  algorithm: 'independent-reference-index@1'
  sourceSha256: string
  page: number
  sheet: {
    widthPt: string; heightPt: string; identifier: string; title: string
    keyplan: string | null; graphicScale: string | null
  }
  landmarks: { id: string; sourcePlanAt: PlanPoint; referenceAt: PlanPoint; sourceRegion: string }[]
  devices: ReferenceDeviceObservation[]
  routes: ReferenceRouteObservation[]
  text: { id: string; value: string; region: string }[]
  digest: string
}
export type ReferenceObservationSet = Omit<ReferenceTargetIndex, 'algorithm' | 'digest'>
export type ReferenceDifference = {
  id: string
  category: 'devices' | 'settings' | 'identity-circuits' | 'positions-routes' | 'symbols-labels' | 'title-branding' | 'evidence-source'
  classification: 'intentional-template' | 'source-background' | 'unresolved-evidence' | 'reference-not-reproducible' | 'implementation-mismatch'
  observationId: string | null
  generatedId: string | null
  field: string
  reference: string | null
  generated: string | null
  explanation: string
}
export async function compareReferenceTarget(input: {
  target: ReferenceTargetIndex
  generated: ReferenceObservationSet
  intentionalTemplateFields: string[]
}): Promise<{ differences: ReferenceDifference[]; alignmentDigest: string; digest: string }>
```

The target index is independently authored from observable reference content before comparing generator output. The ignored FA-5 index uses source SHA `50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa`, PDF page 5, and source-region references for every observation. It never enters production code, catalog facts, requirements or generation inputs. Public tests use `synthetic-reference-index` with invented geometry and labels.

Align at least three noncollinear architectural landmarks with an explicit affine transform and exact Decimal arithmetic; mismatched landmark spacing, collinearity, missing landmarks or mirrored ambiguity produces an `evidence-source` difference and no claim of aligned coordinates. Align by stable landmark IDs, not sorted nearest points. Compare devices by independently recorded observation/semantic associations, then compare every model, setting, ID, address, circuit, symbol, normalized position and rotation. Compare route membership/topology, every ordered vertex, EOL and continuation. Compare keyplan, scale, border/title and applicable notes. Missing and extra objects are both differences.

Every nonzero position/route deviation remains present; no pixel threshold, 80-region cap or cosmetic similarity score suppresses it. `intentionalTemplateFields` may reclassify only listed company/name/logo fields with an explanation; it cannot suppress device, engineering or layout mismatches.

- [ ] **Step 1: Write failing exhaustive-comparison tests**

```js
test('comparison retains semantic, location, route and intentional branding differences', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  const identical = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.equal(identical.differences.length, 0)

  generated.devices[0].model = 'DIFFERENT'
  generated.devices[0].planAt = { x: '11', y: '20' }
  generated.routes[0].vertices[1] = { x: '31', y: '40' }
  generated.sheet.identifier = 'SYNTHETIC-ALT'
  const result = await compareReferenceTarget({
    target, generated, intentionalTemplateFields: ['sheet.identifier'],
  })
  assert.ok(result.differences.some(d => d.field === 'device.model' && d.classification === 'implementation-mismatch'))
  assert.ok(result.differences.some(d => d.field === 'device.planAt'))
  assert.ok(result.differences.some(d => d.field === 'route.vertices[1]'))
  assert.ok(result.differences.some(d => d.field === 'sheet.identifier' && d.classification === 'intentional-template'))
  assert.equal(result.differences.filter(d => d.field === 'sheet.identifier').length, 1)
})
```

Add missing/extra devices and routes, same-model different candela/settings, duplicate IDs/addresses, changed symbols/rotation/EOL/keyplan/scale, unresolved evidence, all observed text differences, ambiguous/collinear landmarks and source hash/page mismatch. Create 85 independent changed observations and assert all 85 remain, proving no inherited raster cap. Verify report ordering/digest is deterministic and an intentional branding classification cannot hide a device difference.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/reference-comparison.test.mjs`
Expected: FAIL because the comparison module and independent synthetic target do not exist.

- [ ] **Step 3: Implement independent alignment and comparison**

Keep this module free of PDF generation, raster comparison and catalog/rule imports. Seal the target index and generated observation set before comparison. Produce stable difference IDs from category/observation/field and sort by category, observation ID, field and generated ID. No mismatch is converted to Pass or hidden because visual distance is small. Record any reference-only item without resolved generation evidence as `reference-not-reproducible` or `unresolved-evidence`, not as a supported requirement.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/reference-comparison.test.mjs tests/plan-generation-contracts.test.mjs`
Expected: all pass and every difference remains enumerable. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md`; commit `feat: add exhaustive reference plan comparison`; push/fetch/compare SHAs. Do not commit the ignored FA-5 index or owner reference PDF.

---
### Task 8: Traceable room requirements and exact reference-equipment evidence

**Files:**
- Modify: `shared/rules.ts`
- Create: `shared/generationRequirements.ts`
- Create: `tests/generation-requirements.test.mjs`
- Create: `tests/fixtures/reference-equipment.mjs`, `tests/fixtures/reference-equipment.d.mts`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`
- Create/update during evidence review: `evidence/plan-automation-sources.md`
- Ignore/local-only: `artifacts/source-research/plan-automation/` manufacturer originals and lawful code-source review material
- Reuse exactly: `shared/equipmentResolution.ts`, `shared/equipment.ts`, existing catalog publication/review gates

**Interfaces:**

```ts
// Additive in shared/rules.ts; old packages omit this field and retain their bytes/digests.
export type RoomRequirementDefinition = {
  id: string
  packageId: string
  revision: number
  digest: string
  title: string
  kind: 'adopted-code' | 'manufacturer-constraint' | 'studio-policy'
  operation: 'room-device-requirement'
  operationVersion: 1
  applicability: Applicability
  inputs: RuleDefinition['inputs']
  requirement: {
    scope: 'room' | 'system'
    family: 'S' | 'H' | 'F' | 'HS' | 'V' | 'M' | 'P'
    semantic: string
    mounting: 'wall' | 'ceiling' | 'floor' | 'not-applicable'
    quantity: 'coverage-derived' | 'one-per-room' | 'one-per-marked-exit' | 'one-per-system'
    configurationConstraints: Record<string, string>
  }
  exceptions: { description: string; resolved: boolean }[]
  unresolvedConditions: string[]
  explanation: string
  sources: SourceDocument[]
  sourceLocators: RuleDefinition['sourceLocators']
  professionalReview: 'none' | 'required'
  verification: RuleDefinition['verification']
  jurisdiction: string | null
  adoptedEdition: string | null
  amendments: string[]
  effectiveApplicability: string | null
}
// rulePackageSchema gains optional requirementDefinitions; ruleDraftContentSchema picks it too.

export type GenerationRequirement = {
  requirementId: string
  detectionId: string | null
  roomType: RoomType | null
  definition: RoomRequirementDefinition
  inputs: Record<string, RuleInput>
  applicabilityBasis: boolean | 'unknown'
  outcome: RuleOutcome
  finding: RuleFinding
  placementEligible: boolean
  digest: string
}
export async function evaluateGenerationRequirements(input: {
  pkg: RulePackage
  seed: GenerationSeed
  codeProfile: CodeProfile | null
  review: { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
  detection: RoomDetectionResult
  reviewState: RoomReviewState
  projectFacts: Record<string, unknown>
  inputsByRoom: Record<string, Record<string, RuleInput>>
  systemInputs: Record<string, RuleInput>
  sourceFacts: Fact[]
}): Promise<{ requirements: GenerationRequirement[]; findings: RuleFinding[]; digest: string }>

export type GenerationEquipmentSelection = {
  panel: ConfiguredEquipmentCandidate['panel']
  groups: ConfiguredEquipmentGroup[]
}
export async function resolveGenerationEquipment(input: {
  selection: GenerationEquipmentSelection
  packages: CatalogPackage[]
}): Promise<{
  panel: ResolvedPanelEvidence | null
  groups: ResolvedEquipmentGroup[]
  findings: ResolverFinding[]
  digest: string
}>
```

Do not add `room-device-requirement` to the four electrical `RuleDefinition.operation` values and do not call `evaluateRule()` as though it generated devices. The optional requirement definitions use the same strict package identity, tri-state `evaluateApplicability()`, `RuleInput`/`RuleFinding`, source/review and `CodeProfile` contracts, with a dedicated requirement evaluator. Existing `definitions`, `placementDefinitions`, `evaluateRulePackage()` and historical package digests remain unchanged when `requirementDefinitions` is absent.

A confirmed room is evaluated against every applicable requirement definition. Unknown applicability stays `unknown`; missing/conflicting/source-unchecked inputs, unresolved exceptions, unsupported operation versions and required professional review produce the corresponding non-Pass finding. Only a fully eligible `Pass` requirement has `placementEligible: true`. `Not Applicable` creates no device. Skipped/pending/custom-unresolved rooms produce a `room-review-unresolved` finding and no requirement, address or load contribution. System-scope requirements use the same evidence gates and receive no invented room anchor.

`requirementId` derives from the generation seed, room detection ID (or `system`) and exact definition ID/revision/digest. The generation record retains required inputs, evidence, source document revision and section/page/table locator, plain rationale and configuration constraints.

During this task, obtain and inspect official development-time documentation for the actual reference-needed Potter AFC-1000, PSN-1000(E), PAD300-PD/HD with PAD300-6DB, PAD100-PSDA/RM/SIM, PE-4XHS-FR, PE-HSW, PE-STW and PE-LFHNW. Record each acquired original's document number, revision/date, SHA-256 and exact page/table/position in `evidence/plan-automation-sources.md`; retain originals only in the ignored research directory. Transcribe only needed facts/configurations into `reference-equipment.mjs`, separating published current, derived current and allowances. Obtain exact panel/circuit/protocol/capacity and cross-brand compatibility evidence for the actual configuration. No live lookup occurs during generation.

The committed manifest must contain one explicit entry for every model above. Each entry is either complete and source-checked with independently reviewed citations or explicitly blocked with the missing/conflicting evidence named. Absence of a manual cannot be represented by an empty citation, copied FA value or M7 model substitution. Synthetic packages separately contain complete known values for successful workflow tests.

- [ ] **Step 1: Write failing requirement and real/synthetic evidence tests**

```js
test('a confirmed synthetic bedroom yields cited requirements; Skip yields none', async () => {
  const fixture = syntheticBedroomRequirementFixture()
  const result = await evaluateGenerationRequirements(fixture)
  const applicable = result.requirements.filter(requirement => requirement.detectionId === 'room-bedroom')
  assert.ok(applicable.some(requirement => requirement.definition.requirement.family === 'HS'))
  assert.ok(applicable.some(requirement => requirement.definition.requirement.configurationConstraints.tone === 'low-frequency-520hz'))
  for (const requirement of applicable) {
    assert.equal(requirement.outcome, 'Pass')
    assert.equal(requirement.placementEligible, true)
    assert.ok(requirement.definition.sourceLocators[0].page)
    assert.equal(requirement.finding.sourceReferences.length > 0, true)
  }
  const skipped = await evaluateGenerationRequirements({
    ...fixture,
    reviewState: await reviewRoom(fixture.reviewState, { type: 'skip' }),
  })
  assert.equal(skipped.requirements.some(requirement => requirement.detectionId === 'room-bedroom'), false)
  assert.ok(skipped.findings.some(finding => finding.code === 'room-review-unresolved'))
})

test('real reference manifest never substitutes the M7 fixture models', async () => {
  const manifest = referenceEquipmentManifest()
  for (const model of ['AFC-1000', 'PSN-1000(E)', 'PAD300-PD', 'PAD300-HD', 'PAD300-6DB',
    'PAD100-PSDA', 'PAD100-RM', 'PAD100-SIM', 'PE-4XHS-FR', 'PE-HSW', 'PE-STW', 'PE-LFHNW']) {
    assert.ok(manifest.some(entry => entry.model === model), model)
  }
  assert.equal(manifest.some(entry => ['IPA-4000', 'HS-24WR', 'P2RLED'].includes(entry.model)), false)
  for (const entry of manifest.filter(entry => entry.complete)) {
    assert.ok(entry.source.sha256 && entry.source.revision && entry.locator.page)
  }
})
```

Add all five outcomes, unknown/not-applicable distinction, exact code profile/jurisdiction/edition, G3/G4 operation/review matching, source revision/page retention, missing and conflicting inputs, required ceiling/obstruction data without defaults, skipped-room/shared-circuit dependencies and deterministic requirement IDs/digests. Equipment tests cover exact model/revision/configuration, complete settings, incompatible/prohibited/unknown pairings, unchecked facts, absent ratings/capacity/protocol and 15 ↔ 30 or other documented setting switching without stale values. Prove real incomplete records remain inspectable but cannot generate, while synthetic complete records succeed without enabling a real model.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/generation-requirements.test.mjs tests/rules.test.mjs tests/equipment-resolution.test.mjs`
Expected: existing rule/resolver controls pass; new tests FAIL because the requirement evaluator and reference manifest do not exist. Record real-evidence blockers explicitly rather than manufacturing citations to make tests green.

- [ ] **Step 3: Implement requirement evaluation and exact resolution**

Extend package schemas/publication additively and validate requirement definition ID/revision/digest uniqueness. Reuse tri-state applicability and existing verification/source-locator semantics. Validate exact G3/G4 evidence for `room-device-requirement@1`; no adopted-code requirement is enabled by reference notes. Resolve equipment through strict `resolvePanelEvidence()` and `resolveConfiguredGroup()`, never `inspectConfiguredGroup()` for generation. Seal only exact resolved evidence and separate findings; derived/allowance values never enter manufacturer `appliedFields` or source facts.

- [ ] **Step 4: Run focused green and regressions**

Run: `"$NODE" --test tests/generation-requirements.test.mjs tests/rules.test.mjs tests/catalog-configurations.test.mjs tests/equipment-resolution.test.mjs tests/placement-families.test.mjs`
Expected: all pass; historical packages and real Unknown/blocked controls remain intact. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` and `evidence/plan-automation-sources.md` with actual acquired sources, independent transcriptions and every remaining real-evidence block. Commit `feat: resolve cited plan generation requirements`; push/fetch/compare SHAs without source originals or proprietary text.

---
### Task 9: Requirements-driven version-3 placement and deterministic IDs/addresses

**Files:**
- Modify: `shared/placement.ts`, `shared/placementDecisions.ts`, `shared/design.ts`
- Create: `shared/generationPlacement.ts`, `shared/generationIdentity.ts`
- Create: `tests/generation-placement.test.mjs`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`, `tests/fixtures/placement-decision.mjs` only with separate v3 fixtures
- Preserve byte-identical: existing v1/v2 fixtures, `generatePlacement()` v1/v2 branches and standalone M6/M7 acceptance

**Interfaces:**

```ts
export type GenerationEquipmentBinding = {
  requirementId: string
  deviceId: string
  package: PackagePin
  modelId: string
  modelRevision: number
  configuration: ConfigurationPin
  resolverDigest: string
  sourceReferences: string[]
}
export type PlacementProposalV3 = Omit<PlacementProposalV2, 'algorithmVersion'> & {
  algorithmVersion: 3
  generation: {
    generationSeedDigest: string
    detection: DetectedRoom
    review: RoomReviewDecision & { state: 'confirmed' }
    scale: ConfirmedPlanScale
    requirementIds: string[]
    roomRouteId: string
  }
}
export type PlacementDecisionV3 = Omit<PlacementDecisionV2,
  'algorithmVersion' | 'equipmentSelections' | 'placementInputs'> & {
  algorithmVersion: 3
  placementInputs: PlacementProposalV3
  generation: PlacementProposalV3['generation']
  generationEquipment: GenerationEquipmentBinding[]
}
// AnyPlacementProposal/AnyPlacementDecision and their snapshot unions add v3 explicitly.
// PlacementReplayMode adds 'sealed-generation-evidence'; old mode strings are unchanged.

export type GeneratedPlacement = {
  proposal: PlacementProposalV3
  deviceIds: string[]
  decisionId: string
  bindings: GenerationEquipmentBinding[]
}
export async function generateRequirementPlacements(input: {
  project: Project
  floorId: string
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  requirements: GenerationRequirement[]
  equipment: Awaited<ReturnType<typeof resolveGenerationEquipment>>
  placementEvidence: PlacementPackageEvidence[]
  catalogPackages: CatalogPackage[]
  seed: GenerationSeed
  generatedBy: string
  generatedAt: string
}): Promise<{ placements: GeneratedPlacement[]; findings: PlacementFinding[]; digest: string }>
export async function prepareGenerationRoomGeometry(input: {
  floorId: string
  detection: DetectedRoom
  review: RoomReviewDecision & { state: 'confirmed' }
  scale: ConfirmedPlanScale
  roomRouteId: string
  generatedBy: string
  generatedAt: string
}): Promise<{ room: Route }>
export async function finalizeGenerationPlacement(
  prepared: PlacementIntermediate & { proposal: PlacementProposalV3 },
  bindings: GenerationEquipmentBinding[],
): Promise<{ project: Project; decision: SnapshotEnvelope<PlacementDecisionV3> }>
export async function materializeGenerationPlacements(input: {
  project: Project
  baseRevision: number
  placements: GeneratedPlacement[]
  generatedBy: string
  generatedAt: string
  catalogPackages: CatalogPackage[]
}): Promise<{ project: Project; decisions: SnapshotEnvelope<PlacementDecisionV3>[] }>

export type AddressAssignment = {
  deviceId: string
  address: number | null
  basis: 'documented-addressable' | 'documented-non-addressable' | 'unresolved'
  capacityEvidence: string[]
}
export async function allocateGenerationIdentities(input: {
  project: Project
  floorId: string
  placements: GeneratedPlacement[]
  template: CompanyTemplate
  panel: ResolvedPanelEvidence
  seed: GenerationSeed
}): Promise<{
  labels: Record<string, string>
  addresses: AddressAssignment[]
  findings: PlacementFinding[]
  digest: string
}>
```

Add `M` (module) to the existing device-kind/symbol contracts for exact monitor/relay/control modules; retain `S`, `H`, `F`, `HS`, `V` and `P` semantics. Existing editor glyphs may display the new generic editor letter, but generated sheets must resolve Task 6's exact module symbol. This is an additive schema-1 union extension, not a reclassification of historical devices.

V3 binds confirmed detection/review/scale, requirement IDs and exact resolved equipment to each proposal/decision. It does not call the existing separate `Confirm room geometry` save. A new `prepareGenerationRoomGeometry()` adapts a confirmed detected polygon directly, removes any repeated closing vertex and constructs the existing Room route/geometry confirmation only inside the final candidate. V3 placement remains explicitly limited to geometry accepted by `rectangleFrame()`. A nonrectangular detected room returns `generation-room-shape-unsupported` with its detection ID and no devices; it is never boxed into an invented rectangle. This limitation remains visible in the generated issue and comparison views.

Reuse the established grid, wall/ceiling coverage, pull-station and exact configuration evidence algorithms as pure helpers, but dispatch v3 through its own raw-version branch. Add support only where the requirement and exact model evidence supply the family's constraints. Sleeping-area low-frequency appliances require their own documented tone/mounting/coverage evidence; v2's existing blocked behavior and replay remain unchanged. Modules, panel/power supplies and other one-per-system/anchored requirements need documented geometry/association inputs; an arbitrary room center is not an acceptable anchor.

`buildPlacementIntermediate()` accepts v3 only for the generation builder and explicit IDs. Standalone placement rejects v3. `finalizeGenerationPlacement()` independently reconstructs accepted points/devices, verifies requirement/configuration/source equality and binds resolver digests; it does not require or create M7 Equipment selections and never creates a calculation run. V3 sealed replay uses `sealed-generation-evidence` and retained requirement/configuration/source evidence without installed catalogs. V1/v2 digest and replay fixtures must remain byte-identical.

Labels derive from the active template's floor/area tokens and semantic prefixes plus canonical room/device order. IDs derive from `generationSeedDigest` and stable requirement/device keys. Address allocation follows documented protocol/addressability, multi-address consumption and capacity, with deterministic room/device order and duplicate checks against the whole project. NAC/non-addressable status requires explicit evidence; otherwise `address` is null with basis `unresolved`, not zero or a plausible number. Template conventions cannot override manufacturer capacity or silently produce FA-5 identifiers.

- [ ] **Step 1: Write failing v3 placement and allocation tests**

```js
test('every generated device traces to requirements and exact equipment', async () => {
  const input = syntheticGenerationPlacementInput()
  const result = await generateRequirementPlacements(input)
  assert.equal(result.findings.length, 0)
  assert.ok(result.placements.length > 0)
  for (const placement of result.placements) {
    assert.equal(placement.proposal.algorithmVersion, 3)
    assert.equal(placement.proposal.generation.review.state, 'confirmed')
    assert.ok(placement.proposal.generation.requirementIds.length > 0)
    assert.equal(new Set(placement.deviceIds).size, placement.deviceIds.length)
    assert.equal(placement.bindings.length, placement.deviceIds.length)
    assert.ok(placement.bindings.every(binding => binding.resolverDigest && binding.configuration.digest))
  }
  const identities = await allocateGenerationIdentities({
    project: input.project, floorId: input.floorId, placements: result.placements,
    template: syntheticIdentityTemplate(), panel: input.equipment.panel, seed: input.seed,
  })
  assert.equal(identities.findings.length, 0)
  assert.equal(Object.values(identities.labels)[0], 'A-S-01')
  assert.notEqual(Object.values(identities.labels)[0], 'L1-S-01')
})

test('nonrectangular detection and unresolved address evidence block without guesses', async () => {
  const input = syntheticGenerationPlacementInput({ roomShape: 'l-shaped' })
  const result = await generateRequirementPlacements(input)
  assert.ok(result.findings.some(finding => finding.code === 'generation-room-shape-unsupported'))
  assert.equal(result.placements.length, 0)
})
```

Pin independent room/device coordinates and counts before implementation. Cover every required family/mounting, low-frequency sleeping areas, exact settings/coverage, missing anchors, unsupported polygons, changed room/scale/requirement/equipment invalidation, duplicate/capacity-exhausted/multi-address cases, documented non-addressable devices, existing-ID/address collisions, deterministic reordering and no FA-5 literal IDs. Finalization/replay tests reject forged coordinates, missing/extra bindings, resealed evidence drift and standalone v3 acceptance. Existing fixed v1 smoke/M6 and v2 M7 digests are passing characterization controls, not artificial reds.

- [ ] **Step 2: Run to verify red without historical drift**

Run: `"$NODE" --test tests/generation-placement.test.mjs tests/placement-decisions.test.mjs tests/placement-families.test.mjs`
Expected: v1/v2 controls pass; new tests FAIL because v3 generation types/builders/allocator do not exist.

- [ ] **Step 3: Implement v3 placement and identity allocation**

Add explicit strict v3 schemas and raw-version dispatch without widening v1/v2 literals. Share pure geometry/coverage helpers only where their exact evidence contracts apply. Generate proposals in stable requirement/room order and allocate all IDs up front from the sealed seed. Apply placements only to an in-memory candidate in Task 13. Keep source ratings and allowances separate in bindings; only published/applied values enter device loads.

Use integer cardinal angles derived from wall orientation; unsupported non-cardinal symbol rotation produces a finding rather than rounding into a misleading orientation. Check existing project-wide IDs/addresses and selected panel capacity before returning an eligible result.

- [ ] **Step 4: Run focused green and placement regressions**

Run: `"$NODE" --test tests/generation-placement.test.mjs tests/placement.test.mjs tests/placement-families.test.mjs tests/placement-decisions.test.mjs tests/projects.test.mjs tests/engineering.test.mjs`
Expected: all pass; fixed historical digests and replay modes remain unchanged. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with the explicit nonrectangular-placement limitation. Commit `feat: place traceable generated plan devices`; push/fetch/compare SHAs.

---
### Task 10: Geometry-constrained routing and authoritative electrical evaluation

**Files:**
- Create: `shared/generationRouting.ts`, `shared/generationElectrical.ts`
- Modify: `shared/wizardElectrical.ts`, `shared/design.ts`, `shared/geometry.ts`
- Create: `tests/generation-routing.test.mjs`, `tests/generation-electrical.test.mjs`
- Create: `tests/fixtures/generation-electrical.json`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`, `tests/wizard-electrical.test.mjs`

**Interfaces:**

```ts
export type GenerationRouteEvidence = {
  routeId: string
  sourceDeviceIds: string[]
  targetDeviceIds: string[]
  kind: 'NAC' | 'SLC' | 'P-Link'
  orderedVertices: PlanPoint[]
  crossedGeometry: {
    detectionId: string | null
    openingId: string | null
    segmentIndex: number
    crossing: PlanPoint
  }[]
  exactLengthFeet: string
  conductorInputs: {
    wire: string | null
    ohmsPerThousandFeet: string | null
    sourceVolts: string | null
    minimumVolts: string | null
    ampacityA: string | null
    limitA: string | null
    extraOhms: string | null
  }
  eolDeviceId: string | null
  assumptions: string[]
  digest: string
}
export async function routeGenerationCircuits(input: {
  project: Project
  floorId: string
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  placements: GeneratedPlacement[]
  identities: Awaited<ReturnType<typeof allocateGenerationIdentities>>
  equipment: Awaited<ReturnType<typeof resolveGenerationEquipment>>
  template: CompanyTemplate
  seed: GenerationSeed
  generatedBy: string
  generatedAt: string
}): Promise<{ project: Project; routes: GenerationRouteEvidence[]; findings: PlacementFinding[]; digest: string }>

export function evaluateWizardRoutes(
  project: Project,
  bindings: readonly NacRouteBinding[],
  selectedDeviceIdsByRoute: Readonly<Record<string, readonly string[]>>,
  panel: ResolvedPanelEvidence,
): {
  routes: Record<string, WizardRouteSummary>
  calculation: ReturnType<typeof calculate>
  findings: ResolverFinding[]
}
export type GenerationElectricalResult = {
  calculation: ReturnType<typeof calculate>
  routes: Record<string, WizardRouteSummary>
  findings: ResolverFinding[]
  inputDigest: string
  resultDigest: string
}
export async function evaluateGenerationElectrical(input: {
  project: Project
  floorId: string
  routeEvidence: GenerationRouteEvidence[]
  panel: ResolvedPanelEvidence
}): Promise<GenerationElectricalResult>
```

Add `P-Link` to `shared/geometry.ts` circuit contracts and add only the optional route/load fields required by `shared/design.ts`; do not disguise P-Link as SLC or NAC. Existing SLC/NAC behavior and old project bytes remain unchanged. Existing route `circuit` values are the numeric conductor/source inputs used by `calculate()`; unresolved values remain absent, never zero.

Construct an orthogonal visibility/path graph from device connection anchors, wall corners and recorded door/opening portals. Split candidate segments at every wall/opening intersection and reject any segment crossing a wall except through a recorded opening or crossing an unresolved/skipped room. Use exact Decimal length cost, stable node IDs and Dijkstra/A* with node-ID tie-breaking. Circuit allocation uses exact panel protocol, compatibility and capacity evidence plus template prefixes. Rebuild all generated assignments deterministically if another documented circuit is necessary; otherwise return a blocking finding. Preserve manually locked routes, their membership and unrelated existing design. Never silently add a member to a locked route.

Consume the in-memory project from `materializeGenerationPlacements()`. Route generation may update only generated circuit/member assignments and new route records. Persist every source/target, ordered vertex, crossing, exact length derivation, conductor input, EOL and assumption in `GenerationRouteEvidence`; an unresolved route has no passing full-route result.

Refactor `evaluateWizardRoute()` into a compatible delegate to `evaluateWizardRoutes()` with one binding. The multi-route adapter calls authoritative `calculate(project)` exactly once and gives every NAC summary the same calculation, while preserving selected-partial versus full-route meanings and unresolved unselected members. Generation passes the complete current member list for each generated NAC but displays only the full-route result, not a misleading partial subtotal. Do not create a calculation run or reimplement current, capacity or radial-drop formulas.

- [ ] **Step 1: Write failing routing and independent arithmetic tests**

```js
test('routes use openings, preserve locks and block unresolved rooms', async () => {
  const input = syntheticTwoRoomRoutingInput()
  const result = await routeGenerationCircuits(input)
  assert.equal(result.findings.length, 0)
  const route = result.routes.find(candidate => candidate.kind === 'NAC')
  assert.ok(route.crossedGeometry.some(crossing => crossing.openingId === 'door-alpha'))
  assert.equal(route.crossedGeometry.some(crossing => crossing.openingId === null &&
    crossing.detectionId === null), false)
  assert.equal(route.exactLengthFeet, '44')
  const lockedBefore = input.project.floors[0].routes.find(route => route.id === input.lockedRouteId)
  const lockedAfter = result.project.floors[0].routes.find(route => route.id === input.lockedRouteId)
  assert.deepEqual(lockedAfter, lockedBefore)

  const skipped = await routeGenerationCircuits({
    ...input,
    review: await reviewRoom(input.review, { type: 'skip' }), // fixture cursor is room-blocked
  })
  assert.ok(skipped.findings.some(finding => finding.code === 'generation-route-unresolved-room'))
  assert.equal(skipped.routes.some(candidate => candidate.targetDeviceIds.includes('device-in-skipped-room')), false)
})

test('independent four-appliance arithmetic matches the authoritative engine', async () => {
  const fixture = independentFourApplianceFixture()
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[fixture.routeEvidence[0].routeId]
  assert.equal(route.selectedDeviceContributionMa, '100')
  assert.equal(route.fullRoute.load.used, '0.1')
  assert.equal(route.fullRoute.loop, '1.6')
  assert.equal(route.fullRoute.drop, '0.16')
  assert.equal(route.fullRoute.end, '23.84')
  assert.equal(route.fullRoute.margin, '7.84')
})
```

Before consulting implementation output, hand-author `tests/fixtures/generation-electrical.json`: four 25 mA appliances, 100 ft, 8 Ω/1000 ft, 24 V source and 16 V minimum produce 100 mA, 1.6 Ω loop, 0.16 V drop, 23.84 V end and 7.84 V margin. Add independently calculated expected current/load/drop/end/margin for every complete exact real configuration emitted by Task 8. Missing real evidence stays null/unresolved; do not invent numbers to complete the fixture.

Cover wall-only crossing rejection, multiple openings, equal-cost stable tie-breaks, NAC/SLC/P-Link separation, capacity-triggered additional circuits, exhausted capacity, EOL selection, locked-route membership, unrelated existing routes/devices, duplicate Generate inputs, skipped-room/shared-circuit dependencies, unresolved unselected members, missing current/length/conductor/rating, overload versus unknown, and shared-supply aggregation. Add compatibility tests proving legacy `evaluateWizardRoute()` output and digest behavior are unchanged.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/generation-routing.test.mjs tests/generation-electrical.test.mjs tests/wizard-electrical.test.mjs`
Expected: existing wizard controls pass; new tests FAIL because routing, generation electrical evaluation and the multi-route adapter do not exist.

- [ ] **Step 3: Implement deterministic routing and the shared calculation adapter**

Represent graph coordinates and costs as normalized Decimal strings, converting to existing numeric project coordinates only after exact finite/range checks. Canonicalize each route's graph before pathfinding so input array order cannot change output. Record the complete path and every geometric crossing. Allocate IDs through Task 1 deterministic identities and Task 6 template conventions, never from reference route labels.

Calculate exact route length from ordered segments and the confirmed rational scale. Populate existing route/device fields only from resolved evidence, then invoke `calculate()` once for the whole candidate. Digest the strict route/electrical inputs and results with `contentDigest()`; no arbitrary fractional project object enters that canonical digest.

- [ ] **Step 4: Run focused green and engineering regressions**

Run: `"$NODE" --test tests/generation-routing.test.mjs tests/generation-electrical.test.mjs tests/wizard-electrical.test.mjs tests/electrical.test.mjs tests/equipment-resolution.test.mjs tests/placement-equipment.test.mjs tests/projects.test.mjs`
Expected: all pass; legacy wizard/electrical semantics and independent real/synthetic arithmetic remain intact. Run TypeScript.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with routing limitations and actual independent arithmetic results. Commit `feat: route and calculate generated plan circuits`; push/fetch/compare SHAs without committing owner plans or manual text.

---
### Task 11: Shared deterministic sheet scene and real vector PDF output

**Files:**
- Create: `shared/sheetScene.ts`, `shared/vectorPdf.ts`, `src/GeneratedSheet.tsx`
- Modify: `package.json`, `package-lock.json`
- Create: `tests/vector-pdf.test.mjs`, `tests/generated-sheet.spec.ts`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`

**Interfaces:**

```ts
export type SheetScene = {
  algorithm: 'studio-sheet-scene@1'
  widthPt: '2160'
  heightPt: '3024'
  viewport: { x: string; y: string; width: string; height: string; scaleDigest: string }
  layers: {
    id: 'architecture' | 'rooms-labels' | 'circuits' | 'devices' | 'keyplan-scale' | 'title-branding' | 'notes'
    elements: SheetElement[]
  }[]
  observations: ReferenceObservationSet
  digest: string
}
export type SheetElement =
  | { id: string; kind: 'path'; commands: SymbolPathCommand[]; stroke: string; widthPt: string; dashPt: string[]; fill: string | null; sourceId: string | null }
  | { id: string; kind: 'text'; text: string; at: PlanPoint; sizePt: string; rotationDegrees: string; sourceId: string | null }
  | { id: string; kind: 'logo'; at: PlanPoint; widthPt: string; heightPt: string; sha256: string; base64: string }
export function buildGenerationSheet(input: {
  project: Project
  floorId: string
  extraction: VectorExtraction
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  placements: GeneratedPlacement[]
  identities: Awaited<ReturnType<typeof allocateGenerationIdentities>>
  routes: GenerationRouteEvidence[]
  electrical: GenerationElectricalResult
  template: CompanyTemplate
  symbols: SheetSymbolRegistry
  sheet: { identifier: string; title: string }
  generatedAt: string
}): Promise<{ scene: SheetScene; findings: PlacementFinding[] }>
export function sceneToReferenceObservations(scene: SheetScene): ReferenceObservationSet
export type GeneratedVectorPdf = {
  bytes: Uint8Array
  sha256: string
  sceneDigest: string
  outputDigest: string
  generatorVersion: 'studio-vector-pdf@1'
  pdfLibVersion: '1.17.1'
}
export async function writeVectorPdf(scene: SheetScene, template: CompanyTemplate, generatedAt: string): Promise<GeneratedVectorPdf>
```

The scene uses quantized fixed-decimal coordinates and seven deterministic ordered layers for architecture, room labels, circuits, exact devices/settings/EOLs, keyplan/north/graphic scale, border/title/branding/revisions and applicable notes. Its displayed scale must equal the confirmed plan transform and output viewport. Build `observations` from the same resolved generation evidence and transforms, including generated source SHA/page, landmarks, semantic devices, routes and sheet fields; this is generated output metadata, not reference-target input. SVG preview and PDF consume this same scene; do not clone the interactive `.sheet` implementation or invoke browser print.

After recording Step 2's red, install exactly `pdf-lib@1.17.1` in Step 3 and verify its actual Node 24 and Chromium behavior before relying on it:

```bash
npm install --save-exact --ignore-scripts pdf-lib@1.17.1
"$NODE" -e "import('pdf-lib').then(({PDFDocument})=>PDFDocument.create().then(async d=>{d.addPage([2160,3024]);console.log((await d.save()).length>0})))"
```

Expected: package/lock pin `1.17.1`, no different installed version, and the Node smoke prints `true`. Add a real Chromium smoke that imports the production writer, creates one page and reads back its dimensions through PDF.js. If either runtime fails, stop this task and record the incompatibility rather than replacing it with a raster screenshot or an unapproved writer.

`writeVectorPdf()` emits vector path operators and searchable text. The active template logo is the only permitted raster element; no full-page raster is allowed. Pin Producer, Creator, Title, CreationDate and ModDate from explicit scene/template/generated-at inputs, emit no random document ID, and test two writes for byte equality. Preserve the scene digest separately from the raw PDF SHA-256 and `outputDigest`, which covers scene/output identity and generator/library versions.

`GeneratedSheet.tsx` renders the shared scene as accessible SVG, provides a real PDF download from the committed/generated bytes, and shows comparison/issues without mutating the project. `sceneToReferenceObservations()` validates and returns a structural clone of the scene's sealed generated `ReferenceObservationSet`; it never reads the reference target or invents missing observations.

Enforce generated PDF ≤ 4 MiB, serialized scene ≤ 2 MiB, extraction ≤ 2 MiB and logo ≤ 2 MiB. Add a complete-candidate test proving actual base64/JSON sizes fit the existing 24 MiB API limit and retained recovery ≤ 64 MiB; report measured sizes rather than assuming the sum proves every encoding path.

- [ ] **Step 1: Write failing scene/PDF tests**

```js
test('one scene deterministically drives a real searchable 30 by 42 inch PDF', async () => {
  const input = await syntheticCompletedSheetInput()
  const { scene, findings } = await buildGenerationSheet(input)
  assert.deepEqual(findings, [])
  assert.equal(scene.widthPt, '2160')
  assert.equal(scene.heightPt, '3024')
  assert.deepEqual(scene.layers.map(layer => layer.id), [
    'architecture', 'rooms-labels', 'circuits', 'devices', 'keyplan-scale', 'title-branding', 'notes',
  ])
  const first = await writeVectorPdf(scene, input.template, input.generatedAt)
  const second = await writeVectorPdf(scene, input.template, input.generatedAt)
  assert.deepEqual(first.bytes, second.bytes)
  assert.equal(first.pdfLibVersion, '1.17.1')
  assert.equal(first.sceneDigest, scene.digest)
  assert.ok(first.bytes.length <= 4 * 1024 * 1024)

  const pdf = await getDocument({ data: first.bytes.slice() }).promise
  assert.equal(pdf.numPages, 1)
  const page = await pdf.getPage(1)
  assert.deepEqual(page.view, [0, 0, 2160, 3024])
  const text = await page.getTextContent()
  assert.ok(text.items.some(item => item.str.includes(input.sheet.identifier)))
  const operators = await page.getOperatorList()
  assert.ok(operators.fnArray.some(fn => fn === OPS.constructPath))
})
```

Independently inspect the returned PDF through PDF.js: one page, MediaBox/page view 2160 × 3024 pt, vector operators, searchable configured title, exact symbol paths/rotations, line dashes, EOL marks, logo aspect ratio, and no First Response/reference-designer residue. Verify `sceneToReferenceObservations()` retains device/model/settings/ID/address/circuit/symbol/position, all route vertices/EOL/continuation data and sheet presentation fields.

Add tests for translated/rotated plan transforms, title/scale mismatch, clipping, symbol/label collisions, missing exact symbols, non-cardinal rotations, missing/corrupt/oversize logos, forbidden credentials/status, generic fallback rejection, architecture not copied from the reference, no full-page raster, deterministic metadata/time and output digest drift. Prove unrelated projects do not inherit the configurable FA-5 identifier/title. Chromium must render the same scene and download the exact bytes without a project revision.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/vector-pdf.test.mjs tests/reference-comparison.test.mjs tests/company-template.test.mjs tests/sheet-symbols.test.mjs`
Expected: existing comparison/template/symbol controls pass; new tests FAIL because the scene/writer do not exist and `pdf-lib` is not yet installed.

- [ ] **Step 3: Implement the scene, writer and preview**

Build the architectural layer from Task 2 extraction and recorded annotation exclusions, never from FA-5. Apply one explicit source→plan→sheet transform, exact symbol anchors/rotations and template layout. Quantize only at the documented scene boundary and retain exact calculation values separately. Detect and report collisions/clipping; do not silently move devices to make labels fit.

Serialize every path/text/vector element through pinned `pdf-lib`; embed only the validated logo PNG. Render React SVG from the same ordered elements. Download uses the exact generated or committed bytes and a sanitized configurable filename. No preview/export path calls save or creates a generation record.

- [ ] **Step 4: Run focused green and output regressions**

Run: `"$NODE" --test tests/vector-pdf.test.mjs tests/reference-comparison.test.mjs tests/sheet-symbols.test.mjs tests/company-template.test.mjs tests/generation-electrical.test.mjs`
Run: `"$NODE" node_modules/playwright/cli.js test tests/generated-sheet.spec.ts --workers=1`
Expected: Node and real Chromium pass with zero skips, including Node/Chromium `pdf-lib` smoke, vector readback, exact-byte download and no preview write. Run TypeScript and the production build/assets before Chromium.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with the pinned writer, measured output sizes, byte-determinism result and any font limitations. Commit `feat: generate branded vector plan sheets`; push/fetch/compare SHAs. Do not commit generated owner PDFs, source plans, logo bytes or the FA-5 target index.

---
### Task 12: Simple one-room wizard, cached analysis and one Generate action

**Files:**
- Create: `src/PlanGenerationWizard.tsx`, `src/planGenerationActions.ts`, `src/planGenerationCache.ts`
- Create: `tests/plan-generation.spec.ts`
- Extend: `tests/workflowHarness.tsx`, `tests/workflowHarness.ts` only to mount the real wizard with an instrumented commit delegate
- Extend: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`, `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`

**Interfaces:**

```ts
export type PlanGenerationBasic = {
  source: PlanSourceIdentity
  construction: 'New construction'
  use: 'Residential' | 'Commercial' | 'Mixed Use'
  panelManufacturer: string
  notificationManufacturer: string
  equipmentSelection: GenerationEquipmentSelection
  template: CompanyTemplate
  scale: ConfirmedPlanScale
  sheet: { identifier: string; title: string }
}
export type PlanGenerationDraft = {
  basic: Partial<PlanGenerationBasic>
  extraction: VectorExtraction | null
  detection: RoomDetectionResult | null
  review: RoomReviewState | null
  comparisonTarget: ReferenceTargetIndex | null
  result: PlanGenerationCommitResult | null
}
export type PlanGenerationCommitResult = {
  scene: SheetScene
  output: GeneratedVectorPdf
  comparison: Awaited<ReturnType<typeof compareReferenceTarget>> | null
  findings: (PlacementFinding | ResolverFinding)[]
}
export type ReadyPlanGenerationDraft = PlanGenerationDraft & {
  basic: PlanGenerationBasic
  extraction: VectorExtraction
  detection: RoomDetectionResult
  review: RoomReviewState
  result: null
}
export type PlanGenerationWizardProps = {
  base: Project
  baseRevision: number
  readOnly: boolean
  onClose: () => void
  onGenerate: (draft: ReadyPlanGenerationDraft) => Promise<PlanGenerationCommitResult>
}
export function PlanGenerationWizard(props: PlanGenerationWizardProps): React.JSX.Element

export type PlanAnalysisCache = {
  get(sourceSha256: string, page: number, algorithm: AlgorithmPin): Promise<VectorExtraction | null>
  put(sourceSha256: string, page: number, algorithm: AlgorithmPin, value: VectorExtraction): Promise<void>
  clear(sourceSha256?: string): Promise<void>
}
export function createPlanAnalysisCache(storage: Storage, maximumBytes?: number): PlanAnalysisCache
export function generationCacheKey(sourceSha256: string, page: number, algorithm: AlgorithmPin): string
export function invalidateGenerationDraft(
  draft: PlanGenerationDraft,
  change: 'source' | 'scale' | 'rooms' | 'equipment' | 'configuration' | 'template',
): PlanGenerationDraft
export function planGenerationStage(draft: PlanGenerationDraft | null): 'basic' | 'rooms' | 'result'
export function canGenerateDraft(draft: PlanGenerationDraft | null): draft is ReadyPlanGenerationDraft
```

Keep this task's real component behind the existing isolated test-workflow harness until Task 13 wires the production entry and strict server delegate. Do not add a dead production Generate button or a temporary save path. The harness supplies an instrumented `onGenerate`; production receives the real strict delegate only in Task 13.

The wizard has a basic page, one room page per detected room, and a result page. The basic page includes PDF/page selection, New Construction, Residential/Commercial/Mixed Use, panel and notification manufacturers, exact model/configuration when needed, active company template, and automatic exterior-dimension/scale confirmation. Company setup uses Task 6 `createCompanyTemplate()` for company name/logo/layout and selects the active reusable record; the existing explicit **Save source and company setup** action saves the original plus `engineering.companyTemplate` as the clean base, visibly separate from generated-design commit. It retains project name/address/jurisdiction/code profile from setup. It asks no ceiling-height or slope question; requirements needing them remain unresolved.

Each room page displays exactly one cached crop with its detected boundary highlighted, plan label/supporting observations and an editable catalogued type. **Next** confirms and advances, **Back** preserves earlier choices, and **Skip** leaves that room unresolved. No tracing or separate calibration exercise appears. Cancel, Escape, Back, Skip and preview/result navigation write no generated design.

`planGenerationStage()` returns `basic` until the complete basic inputs, extraction, detection and review exist, `rooms` while that review has no result, and `result` only after the strict delegate returns a committed result. `canGenerateDraft()` is the type guard for `ReadyPlanGenerationDraft`: it verifies matching source/page/extraction/scale identities, confirmed proposal/source digests, and that every detected room is either confirmed or skipped, with no pending decision or existing result. Skipped rooms do not disable Generate; they force the conspicuous incomplete result defined in Task 13. The component invokes `onGenerate` only when this guard succeeds.

The default cache limit is 2 MiB per source/page/algorithm entry. Key it with `studio-plan-analysis@1`, original source SHA-256, page and algorithm name/version. Reject oversized/corrupt cache entries and reparse only after an explicit miss; Back/Next reuse the same extraction, detection and crops. Worker progress and cancellation use the same identity. Any source, scale, room, equipment, configuration or template change invalidates all dependent candidates and output, not merely the visible field.

- [ ] **Step 1: Write failing real-Chromium wizard tests**

```ts
test('basic scale, one-room Back/Next/Skip and one Generate delegate call', async ({ page }) => {
  await mountPlanGenerationWizard(page, { readOnly: false })
  await page.getByTestId('plan-source-input').setInputFiles({
    name: 'synthetic-two-room.pdf', mimeType: 'application/pdf', buffer: syntheticTwoRoomPdf(),
  })
  await page.getByLabel('Building use').selectOption('Residential')
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic Panels')
  await page.getByLabel('Notification manufacturer').selectOption('Synthetic Notification')
  await page.getByTestId('plan-scale-proposal').getByRole('button', { name: 'Confirm scale' }).click()
  await page.getByRole('button', { name: 'Review rooms' }).click()

  await expect(page.getByTestId('room-crop')).toHaveCount(1)
  await expect(page.getByTestId('room-highlight')).toHaveCount(1)
  await expect(page.getByTestId('room-review-position')).toHaveText('1 of 2')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByTestId('room-review-position')).toHaveText('2 of 2')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('Room type')).toHaveValue('bedroom')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByTestId('room-resolution-summary')).toContainText('1 unresolved')

  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByTestId('generate-call-count')).toHaveText('1')
  await expect(page.getByTestId('saved-revision')).toHaveText('1')
})
```

Add explicit assertions for the initially empty basic draft, disabled Generate before every room is resolved, `planGenerationStage()` / `canGenerateDraft()` transitions, the selected exterior dimension and derived scale, conflict selection/correction, editable suggestions, exact crop identity, stable room order, Back/Next cache hits with one parse, skipped-room no-requirement/no-device/no-address/no-load behavior, changed-input invalidation, actionable issues only, and no specialist Accept chain. Test double-click/keyboard duplicate Generate suppression, read-only, Cancel, Escape, known pre-commit rejection and worker cancellation with byte-identical stored project/draft state. Sheet preview/export in the harness uses Task 11 without a save. Production entry/server proof belongs to Tasks 13 and 15.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" node_modules/playwright/cli.js test tests/plan-generation.spec.ts --workers=1`
Expected: FAIL because the real wizard, harness mount and cache do not exist. Build first so the failure is behavioral rather than a stale bundle.

- [ ] **Step 3: Implement the wizard and bounded cache**

Use React controlled state and Task 5 `reviewRoom()` as the only room-state transition function. Render `RoomCrop` directly as SVG and `GeneratedSheet` for results. Keep analysis in Task 2's worker, disable Generate while analysis/commit is pending, and make close/cancel abort only local work. Do not call project save, Equipment acceptance, placement acceptance or calculation-run creation from preview code.

Implement the cache with Storage-backed bytes/JSON validation and exact identity keys. `invalidateGenerationDraft()` sets `result` to null and discards any cached downstream candidate while retaining only still-valid basic/source inputs; the draft stores no separately editable requirements, placements, routes or electrical records. `comparisonTarget` is comparison-only data and is never included in the generation seed or passed to requirement, placement, routing or electrical functions. Surface missing evidence in ordinary language with room/device/circuit identity and next action.

- [ ] **Step 4: Run focused green and UI regressions**

Run: `"$NODE" node_modules/playwright/cli.js test tests/plan-generation.spec.ts tests/generated-sheet.spec.ts --workers=1`
Run: `"$NODE" --test tests/room-inference.test.mjs tests/plan-scale.test.mjs tests/vector-plan.test.mjs tests/vector-pdf.test.mjs`
Expected: all pass with zero skips; no preview/cancel/read-only path writes. Run TypeScript and production build/assets.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with the simplified workflow and the fact that strict production generation is wired in Task 13. Commit `feat: add one-room plan generation wizard`; push/fetch/compare SHAs.

---
### Task 13: Strict generation intent, independent server reconstruction and one atomic commit

**Files:**
- Create: `shared/generation.ts`, `shared/generationAcceptance.ts`, `server/generation.ts`
- Modify: `shared/design.ts`, `shared/engineering.ts`, `shared/acceptance.ts`, `server/acceptanceLedger.ts`, `server/engineering.ts`, `server/api.ts`, `src/acceptanceRecovery.ts`, `src/wizardRecoveryStore.ts`, `src/useProject.ts`, `src/planGenerationActions.ts`, `src/ui.tsx`, `src/main.tsx`, `src/Editor.tsx`
- Create: `tests/generation-acceptance.test.mjs`, `tests/generation-server.test.mjs`
- Extend: `tests/wizard-api.test.mjs`, `tests/acceptance-ledger.test.mjs`, `tests/acceptance-crash.test.mjs`, `tests/engineering.test.mjs`, `tests/plan-generation.spec.ts`

**Interfaces:**

```ts
export type GenerationRequest = {
  floorId: string
  source: PlanSourceIdentity
  extraction: VectorExtraction
  scale: ConfirmedPlanScale
  detection: RoomDetectionResult
  review: RoomReviewState
  construction: 'New construction'
  use: 'Residential' | 'Commercial' | 'Mixed Use'
  equipmentSelection: GenerationEquipmentSelection
  template: CompanyTemplate
  symbols: SheetSymbolRegistry
  sheet: { identifier: string; title: string }
  seed: GenerationSeed
}
export type GenerationRecord = {
  generationId: string
  acceptanceId: string
  baseRevision: number
  generatedBy: string
  generatedAt: string
  request: GenerationRequest
  requirements: GenerationRequirement[]
  equipment: Awaited<ReturnType<typeof resolveGenerationEquipment>>
  placements: GeneratedPlacement[]
  identities: Awaited<ReturnType<typeof allocateGenerationIdentities>>
  routes: GenerationRouteEvidence[]
  electrical: GenerationElectricalResult
  scene: SheetScene
  output: Omit<GeneratedVectorPdf, 'bytes'> & { base64: string }
  comparison: Awaited<ReturnType<typeof compareReferenceTarget>> | null
  decisionIds: string[]
  findings: (PlacementFinding | ResolverFinding)[]
  complete: boolean
  digest: string
}
export type GenerationIntent = {
  kind: 'generation'
  acceptanceId: string
  baseRevision: number
  candidateTimestamp: string
  candidate: Project
  floorId: string
  sourceSha256: string
  page: number
  extractionDigest: string
  scaleDigest: string
  roomReviewDigest: string
  codePackagePins: PackagePin[]
  catalogPackagePins: PackagePin[]
  configurationDigest: string
  templateDigest: string
  symbolRegistryDigest: string
  generationSeedDigest: string
  candidateStructuralDigest: string
  expectedSceneDigest: string
  expectedOutputDigest: string
  expectedPdfSha256: string
  generationId: string
  decisionIds: string[]
  comparison: { target: ReferenceTargetIndex; intentionalTemplateFields: string[] } | null
}
export async function buildGenerationCandidate(input: {
  base: Project
  baseRevision: number
  acceptanceId: string
  request: GenerationRequest
  comparison: GenerationIntent['comparison']
  generatedBy: string
  generatedAt: string
}): Promise<{ candidate: Project; intent: GenerationIntent; record: GenerationRecord }>
export async function reconstructGeneration(
  base: Project,
  intent: GenerationIntent,
): Promise<{ candidate: Project; record: GenerationRecord }>
export async function verifyGenerationRecord(record: GenerationRecord): Promise<IntegrityFinding[]>

// shared/generationAcceptance.ts
export const generationIntentSchema: z.ZodType<GenerationIntent>
export const generationSaveCommandSchema: z.ZodType<{ generation: GenerationIntent }>

// src/acceptanceRecovery.ts
export type WizardIntent = WizardEquipmentIntent | PlacementEquipmentIntent | GenerationIntent
// Both serialized recovery kind enums become ['equipment', 'placementEquipment', 'generation'].

// src/useProject.ts return contract
async function acceptGeneration(
  next: Project,
  intent: GenerationIntent,
  onAccepted?: (snapshot: Snapshot) => void,
): Promise<boolean>
// Directly return acceptWizard(next, intent, onAccepted); no second save/retry path.
```

Add optional `engineering.generations: GenerationRecord[]` while keeping project schema/database version `1`. The actual generated devices/routes and ordered v3 decisions remain the editable design. A generation record references those objects and seals source/extraction/scale/review/requirements/equipment/placement/identity/routing/electrical/scene/template/symbol evidence, comparison and generated PDF base64/SHA. It does not create M7 Equipment selections or calculation runs and never becomes a second independently editable device/route source.

`buildGenerationCandidate()` executes Tasks 2–11 in order against the saved base, derives explicit generation/decision IDs, seals exactly one additive record and constructs the complete candidate/intent. The request template must equal `base.engineering.companyTemplate`. The separate `comparison` input runs only after design/scene/electrical derivation through Task 7; no requirement, placement, identity, route, calculation or generation-seed function receives the target. It permits an explicitly incomplete resolved-scope record only when skipped/unresolved findings are conspicuous and `complete` is false; no complete/Pass claim is possible with unresolved scope. Missing scale, exact compatibility or another independently blocking condition rejects before commit when no permissible incomplete result exists.

Extend `AcceptanceKind` and `acceptanceIntentDigest()` with `generation`. For generation only, remove `candidate` from the object passed to `contentDigest()`; the remaining strict intent includes `candidateStructuralDigest` from Task 1. Thus fractional coordinates never enter canonical numeric digesting, while any candidate change changes the intent digest. Existing Equipment and placement+Equipment digest bytes remain unchanged. `shared/generationAcceptance.ts` owns the strict `generationIntentSchema` and `{generation: GenerationIntent}` command schema used by the API; it rejects unknown fields, invalid digests/IDs/revisions, mismatched candidate/record identities and extra command intents before reconstruction. Add `GenerationIntent` to `WizardIntent` and both serialized recovery kind enums in this task so the production delegate and transport type-check immediately; Task 14 adds the deeper interruption/restart behavior without introducing another union.

`server/generation.ts` loads the durable original bytes from `originals`, verifies source/page/algorithm identity, and independently runs the full deterministic pipeline with the server PDF.js adapter, installed exact catalogs/rules, requested review/equipment/template inputs and pinned `pdf-lib`. It regenerates scene/PDF and compares the complete expected candidate using existing `projectEqual()`, including array order, historical evidence, output bytes/digests and unrelated fields. Reject source substitution, changed original bytes, forged calculations/output, missing/extra devices, reordered arrays, unrelated edits and historical rewrites.

Extend engineering transition authority with exact ordered generation decision IDs and generation record identity. Ordinary saves cannot add/remove/reorder generation records. Add `generation` to the strict mutually exclusive save command, wizard routing, staging/positive-revision gates, role/lease/base transaction checks and historical-restore exclusion. Recheck Manager/Admin authority, visibility and edit lease at transaction time.

Create an additive integrated `identity.generation_acceptances` table with the same state/digest/recovery columns and a generation-only kind CHECK; leave existing `identity.acceptances` rows/CHECK unchanged. Extend the one `AcceptanceLedger` API so `begin()`, `get()`, `commit()`, `reject()` and `recoverInterrupted()` query both tables under the same identity transaction and reject same-ID kind/digest conflicts across both. This is one coordinated ledger, not a disconnected recovery sidecar. Project revision, audit and generation-ledger commit share the existing project transaction. Known pre-commit rejection preserves stored bytes; unexpected faults remain outcome-unknown.

Wire **Generate from plan** into New Project/start and workspace only after this strict path exists. `src/ui.tsx` emits `{ generation: intent }`. Add the production `acceptGeneration()` return member to `src/useProject.ts` now as a direct `return acceptWizard(next, intent, onAccepted)` delegate; do not wait for Task 14. `src/planGenerationActions.ts` converts a `ReadyPlanGenerationDraft` into the complete candidate input, builds one candidate and invokes that strict acceptance once. The wizard installs `result` only after the delegate returns true and the accepted snapshot arrives. No specialist Accept chain or fallback ordinary save is permitted.

- [ ] **Step 1: Write failing intent, ledger and server tests**

```js
test('generation digest pins fractional candidate without canonicalizing its numbers', async () => {
  const built = await buildGenerationCandidate(syntheticGenerationCandidateInput())
  assert.equal(built.intent.kind, 'generation')
  assert.equal(built.intent.baseRevision, 1)
  assert.equal(built.intent.candidateStructuralDigest, await structuralDigest(built.candidate))
  const first = await acceptanceIntentDigest(built.intent)
  const reorderedKeys = JSON.parse(JSON.stringify(built.intent))
  assert.equal(await acceptanceIntentDigest(reorderedKeys), first)
  const changed = structuredClone(built.intent)
  changed.candidate.floors[0].devices[0].at.x += 0.125
  changed.candidateStructuralDigest = await structuralDigest(changed.candidate)
  assert.notEqual(await acceptanceIntentDigest(changed), first)
})

test('server reconstructs once and rejects forged output or unrelated edits', async () => {
  const acceptedHarness = await generationServerHarness()
  const built = await buildGenerationCandidate(acceptedHarness.input)
  const saved = await acceptedHarness.save(built.candidate, built.intent)
  assert.equal(saved.revision, acceptedHarness.input.baseRevision + 1)
  assert.equal(saved.project.engineering.generations.length, 1)
  assert.equal(saved.project.engineering.generations[0].output.sha256, built.intent.expectedPdfSha256)
  assert.equal(saved.project.engineering.selections.length, acceptedHarness.base.engineering?.selections.length ?? 0)
  assert.equal(saved.project.engineering.calculationRuns.length, acceptedHarness.base.engineering?.calculationRuns.length ?? 0)

  const rejectedHarness = await generationServerHarness()
  const forged = await buildGenerationCandidate(rejectedHarness.input)
  forged.candidate.engineering.generations[0].electrical.calculation.circuits[0].drop = '0'
  forged.intent.candidate.engineering.generations[0].electrical.calculation.circuits[0].drop = '0'
  forged.intent.candidateStructuralDigest = await structuralDigest(forged.candidate)
  await assert.rejects(rejectedHarness.save(forged.candidate, forged.intent), /reconstruct|match/i)
  assert.deepEqual(await rejectedHarness.storedProject(), rejectedHarness.base)
})
```

Add a direct-delegate test proving `acceptGeneration()` invokes `acceptWizard()` once with the identical candidate, intent and callback and performs no other save. Add same-ID cross-table kind/digest conflicts, duplicate Generate, committed replay, pending/retryable/rejected states, interrupted recovery in both tables, stale base, lost lease, denied role/visibility, malformed intent, wrong original source/page/hash, missing catalog/manual evidence, nonrectangular placement, skipped-room incomplete commit, complete/Pass suppression, extra/missing/reordered devices/decisions/routes/generation records, modified old history, PDF/scene/output drift, and arbitrary server exceptions. Assert known rejection and unexpected failure leave project/history bytes unchanged; committed recovery never double-applies. Historical schema-1 parsing and all M6/M7 digest fixtures remain passing controls.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/generation-acceptance.test.mjs tests/generation-server.test.mjs tests/acceptance-ledger.test.mjs tests/wizard-api.test.mjs tests/engineering.test.mjs`
Expected: existing acceptance/engineering controls pass; new tests FAIL because generation records, intent, reconstruction, ledger integration and command routing do not exist.

- [ ] **Step 3: Implement strict shared/server generation**

Define strict Zod schemas and integrity verification before persistence. Recompute record/output/scene seals and validate referenced IDs/order. Keep generated output embedded in the optional generation record so normal revisions and archives carry it. Enforce actual request/record/API/recovery size limits with sanitized fixed errors.

Use the existing ledger transaction and project revision path, not a parallel project API. Store only allowlisted rejection metadata. Return existing committed/pending state before executing a duplicate request. Register durable pending state before expensive reconstruction and retain outcome-unknown on unexpected exceptions. Production UI opens the sheet only from the returned committed Snapshot.

- [ ] **Step 4: Run focused green and transaction regressions**

Run: `"$NODE" --test tests/generation-acceptance.test.mjs tests/generation-server.test.mjs tests/acceptance-ledger.test.mjs tests/acceptance-crash.test.mjs tests/wizard-api.test.mjs tests/engineering.test.mjs tests/projects.test.mjs tests/placement-decisions.test.mjs`
Run: `"$NODE" node_modules/playwright/cli.js test tests/plan-generation.spec.ts --workers=1`
Expected: all pass with zero skips; eligible Generate creates exactly one revision, known rejection creates none, and real missing evidence remains blocked. Run TypeScript and build/assets before Chromium.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` with the additive ledger/record design and actual transaction results. Commit `feat: commit generated plans atomically`; push/fetch/compare SHAs. Do not claim recovery, archive or reopen acceptance until Task 14 executes its tests.

---
### Task 14: Client recovery, exact reopen, Undo/Redo, archives and sealed replay

**Files:**
- Modify: `src/acceptanceRecovery.ts`, `src/wizardRecoveryStore.ts`, `src/useProject.ts`, `src/ui.tsx`, `src/Editor.tsx`, `src/Sheet.tsx`
- Create: `tests/generation-recovery.test.mjs`, `tests/generation-archives.test.mjs`
- Create: `tests/plan-generation-recovery.spec.ts`, `tests/plan-generation-offline.spec.ts`
- Extend: `tests/archives.test.mjs`, `tests/acceptance-recovery.test.mjs`, `tests/acceptance-recovery-store.test.mjs`, `tests/plan-generation.spec.ts`
- Extend: `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts` with `commitSyntheticGeneration()` archive/server helpers

**Interfaces:**

```ts
// Retain Task 13's WizardIntent generation union, both serialized kind enums and
// acceptGeneration() direct delegate unchanged; this task adds recovery behavior only.

// shared/generation.ts
export async function inspectCommittedGeneration(input: {
  project: Project
  generationId: string
  catalogPackages?: CatalogPackage[]
}): Promise<{
  record: GenerationRecord
  currentElectrical: GenerationElectricalResult | null
  integrity: IntegrityFinding[]
  replay: 'fresh-validation' | 'sealed-generation-evidence' | 'integrity-blocked'
}>
```

Retain Task 13's `acceptGeneration()` direct delegate, transport, `WizardIntent` union and both serialized kind enums unchanged. Extend bounded retained recovery so exact candidate/intent bytes, pending locks, outcome-unknown behavior, no automatic retry, committed snapshot adoption and one Undo entry work for generation without weakening existing kinds.

Reopen reads committed PDF bytes and recalculates current electrical results through `inspectCommittedGeneration()` without a new revision, calculation run or duplicate devices/routes/decisions/output. Fresh validation requires the pinned installed catalogs/manual evidence; without them, sealed replay uses retained evidence and is visibly labelled **sealed replay**, not fresh manufacturer/code validation. Corrupt/mismatched output or evidence produces integrity findings and read-only/exportable diagnosis, never silent regeneration.

Undo removes the complete generated revision as one existing history operation. Redo restores exact IDs, decisions, record, scene and output digests/bytes. While generation is pending or outcome-unknown, competing edits, Undo/Redo, autosave and other atomic actions remain locked. A committed recovery adopts the server snapshot once without adding another Undo entry or reapplying generation.

Because output/evidence is embedded under `engineering.generations`, existing `.fads` backups and encrypted `.fadsenc` SQLite archives should carry it automatically. Write focused export/restore/re-import tests first; modify archive production code only if a test demonstrates a real gap. Preserve original source bytes, logo bytes, citations, decisions and comparison through every archive path. Old schema-1 projects parse unchanged with no invented generation record.

Regeneration for diagnosis pins the same request and scene but records the actual PDF library version. Same library/scene must reproduce the committed bytes; a different library version reports byte difference separately from scene/design drift and never creates a project revision. Explicitly test how the previous application handles a synthetic generated project in Task 15; do not claim silent downgrade support.

- [ ] **Step 1: Write failing recovery, reopen and archive tests**

```js
test('generation uses retained outcome-unknown recovery and recovers one commit', async () => {
  const fixture = await generationRecoveryFixture()
  const controller = new WizardAcceptanceController()
  fixture.transport.save = async (...args) => {
    await fixture.commitExactlyOnce(...args)
    throw new TypeError('response connection dropped')
  }
  await assert.rejects(controller.accept(fixture.candidate, fixture.intent, fixture.context, fixture.transport))
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
  assert.equal(fixture.saveCalls, 1)

  fixture.transport.query = async () => ({ state: 'committed', revision: 2, updated: fixture.updated })
  fixture.transport.load = async () => fixture.committedSnapshot
  assert.equal(await controller.accept(fixture.candidate, fixture.intent, fixture.context, fixture.transport), true)
  assert.equal(fixture.saveCalls, 1)
  assert.equal(fixture.context.installedSnapshots.length, 1)
  assert.equal(fixture.context.undoEntries, 1)
})

test('encrypted archive restores exact generated output and sealed replay', async (t) => {
  const harness = await generationArchiveHarness(t)
  const committed = await commitSyntheticGeneration(harness.app)
  const backup = await harness.backupNow()
  const restored = await harness.restoreEncrypted(backup)
  const record = restored.project.engineering.generations[0]
  assert.equal(record.generationId, committed.generationId)
  assert.equal(record.output.sha256, committed.outputSha256)
  assert.equal(record.output.base64, committed.outputBase64)
  assert.deepEqual(record.scene, committed.scene)
  const reopened = await inspectCommittedGeneration({ project: restored.project, generationId: record.generationId, catalogPackages: [] })
  assert.equal(reopened.replay, 'sealed-generation-evidence')
  assert.ok(reopened.currentElectrical)
  assert.equal(reopened.currentElectrical.resultDigest, record.electrical.resultDigest)
})
```

Add real Chromium commit-then-dropped-response, restart with pending/retryable/absent/committed/ambiguous states, identical same-ID retry, changed old-ID conflict, explicit discard/new ID, asynchronous IndexedDB persistence failure, account cleanup and no automatic retry. Verify pending locks, exact retained bytes and no duplicate revision/device/route/decision/output.

Cover save/close/reopen, one Undo/Redo cycle, `.fads` export/re-import, encrypted archive/restore into a clean profile, damaged output base64/SHA/scene/record seals, missing catalogs/manual originals, changed installed catalog, stale electrical evidence and deterministic regeneration under same/different writer versions. Assert reopen/export/diagnosis create no revision and corrupt output never silently regenerates.

- [ ] **Step 2: Run to verify red**

Run: `"$NODE" --test tests/generation-recovery.test.mjs tests/generation-archives.test.mjs tests/acceptance-recovery.test.mjs tests/acceptance-recovery-store.test.mjs tests/archives.test.mjs`
Expected: existing recovery/archive controls pass; new tests FAIL because generation recovery behavior, generation inspection and archive coverage do not exist. Task 13's direct delegate and generation unions already exist and remain passing controls.

- [ ] **Step 3: Implement generation recovery and inspection**

Extend existing schemas/unions rather than forking a recovery controller. Keep durable initial-write completion before query/save and the 64 MiB retained-record ceiling. Return the accepted Snapshot through the wizard result so it opens only committed output. Add generation-specific integrity diagnostics to Editor/Sheet without making generation evidence independently editable.

Use stored route/member evidence and the generation record's sealed `equipment` resolver result, including its exact panel evidence, to recalculate authoritative current results. Fresh validation additionally compares that retained evidence with installed catalogs; sealed replay explicitly does not. Compare result/currentness digests and surface stale evidence. Archive code remains untouched unless the focused test proves data loss; any required fix must be minimal and covered for both plaintext and encrypted paths.

- [ ] **Step 4: Run focused green and recovery regressions**

Run: `"$NODE" --test tests/generation-recovery.test.mjs tests/generation-archives.test.mjs tests/acceptance-recovery.test.mjs tests/acceptance-recovery-store.test.mjs tests/archives.test.mjs tests/generation-server.test.mjs`
Run: `"$NODE" node_modules/playwright/cli.js test tests/plan-generation-recovery.spec.ts tests/plan-generation-offline.spec.ts tests/plan-generation.spec.ts --workers=1`
Expected: all pass with zero skips, exactly one recovered commit and byte-identical reopen/export/archive evidence. Run TypeScript and build/assets before Chromium.

- [ ] **Step 5: Commit and checkpoint**

Update `CHANGELOG.md` and `evidence/recovery.md` with actual generation recovery/archive results and remaining limitations. Commit `feat: recover and reopen generated plans`; push/fetch/compare SHAs. Do not commit recovery records containing owner source bytes or credentials.

---
### Task 15: Complete generalization, performance, owner comparison, hosted and recovery verification

**Files:**
- Create: `tests/plan-generation-performance.spec.ts`, `tests/generation-performance.test.mjs`
- Create: `tests/owner-plan-comparison.mjs`, `tests/owner-plan.spec.ts`, `playwright.owner.config.ts`, `scripts/verify-owner-plan.mjs`
- Modify: `playwright.config.ts`
- Create: `evidence/plan-automation.md`
- Update: `evidence/plan-automation-design.md`, `evidence/plan-automation-sources.md`, `evidence/recovery.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `CHANGELOG.md`
- Extend: `tests/fixtures/vectorDocuments.mjs`, `tests/fixtures/vectorDocuments.d.mts`, `tests/fixtures/plan-generation.mjs`, `tests/fixtures/plan-generation.d.mts`

**Interfaces and verification gates:**

```ts
export type OwnerSampleSet = {
  directory: string
  sourcePath: string
  targetPath: string
  logoPath: string
  sourceSha256: 'ded6edbf49f1734a190767671f28c016a23b96eb5435e937127fe2f773668be8'
  targetSha256: '50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa'
  logoSha256: '0c8bc8dbc68cc1d9dd5163669071c38eca42fedceb7da9af6a7ec7e512012468'
}
export function loadOwnerSamples(environment?: NodeJS.ProcessEnv): Promise<OwnerSampleSet & {
  source: Buffer
  target: Buffer
  logo: Buffer
}>
export function assertProductionHasNoOwnerFixtures(files: { path: string; text: string }[]): void
```

Default `playwright.config.ts` adds `testIgnore: '**/owner-*.spec.ts'`; its normal public suite must run every registered test with zero skips. `playwright.owner.config.ts` explicitly matches only `owner-*.spec.ts`. Default Node `tests/*.test.mjs` does not include `owner-plan-comparison.mjs`. Owner tests are not registered as skipped default tests.

`loadOwnerSamples()` requires `STUDIO_OWNER_SAMPLE_DIR`, resolves the three expected filenames inside that directory, validates all three exact SHA-256 values, confirms source is one-page E104 and target is 18 pages with FA-5 on PDF page 5, and validates the 1024 × 1024 PNG logo. If explicitly run without samples or with mismatched bytes, it fails clearly; it never substitutes public fixtures. Outputs and comparison reports stay in ignored owner-only paths.

At least two independently authored public synthetic plans must define known coordinates, room types, expected devices/routes and arithmetic before implementation output is consulted. Translate, scale, rotate and relabel both; expected semantics follow the transform while device/route identities derive from the new seed. Add static production-source scans rejecting E104, FA-5, all three owner hashes and customer/designer identifiers. Prove no production module imports the reference target index or owner comparison scripts. Generic sample constants may exist only in clearly synthetic public test fixtures.

Performance gates on the actual application runtime are:

- cold extraction of the public 500-path/150-text synthetic PDF: ≤ **2 seconds**;
- initial owner E104 analysis: ≤ **10 seconds**;
- complete owner Generate after confirmed inputs: ≤ **20 seconds**;
- worker heartbeat/progress at least every **500 ms** during long work; and
- no PDF operator extraction on the browser main thread, with pointer/keyboard responsiveness demonstrated during analysis.

Record measured values, hardware, OS, Node/Chromium versions and cold/warm conditions. An unexecuted budget is not a speed claim. Malformed/oversized inputs must hit their explicit bounds and cancellation without hanging the workspace.

- [ ] **Step 1: Write failing generalization, performance and exact-owner tests**

```js
test('two independently authored plans generalize without sample lookup tables', async () => {
  for (const fixture of [independentPlanGamma(), independentPlanDelta()]) {
    const original = await buildGenerationCandidate(fixture.input)
    assert.deepEqual(observedEngineering(original.candidate), fixture.expectedEngineering)
    for (const transform of fixture.transforms) {
      const transformed = await buildGenerationCandidate(transformGenerationCandidateInput(fixture.input, transform))
      assert.deepEqual(observedEngineering(transformed.candidate), transformExpected(fixture.expectedEngineering, transform))
      assert.equal(transformed.record.findings.length, 0)
      assert.notEqual(transformed.record.generationId, original.record.generationId)
    }
  }
  assert.doesNotThrow(() => assertProductionHasNoOwnerFixtures(productionSourceFiles()))
})

test('cold bounded extraction meets the measured synthetic budget', async () => {
  const fixture = await syntheticVectorDocument({ paths: 500, textItems: 150 })
  const started = performance.now()
  const result = await extractVectorPage({
    bytes: fixture.bytes, sourceId: fixture.source.sourceId,
    filename: fixture.source.filename, page: 1,
  })
  const elapsedMs = performance.now() - started
  assert.equal(result.paths.length, 500)
  assert.equal(result.text.length, 150)
  assert.ok(elapsedMs <= 2000, `Cold extraction took ${elapsedMs} ms`)
})
```

The owner Node comparison independently loads the ignored FA-5 target index, builds the real request from exact owner inputs, and checks every reference device/model/settings/ID/address/circuit/route/symbol/position/EOL/keyplan/scale/title difference remains listed. It independently checks source/scale arithmetic and exact real electrical fixtures. Missing evidence must produce actionable blocks, never copied FA-5 values.

The owner Chromium scenario performs the real upload/basic/scale/room/Generate/compare/export/reopen workflow using OnGuard setup and the supplied files. It verifies the one-page 2160 × 3024 PDF, actual symbols/layout, OnGuard name/logo, no First Response or copied personal credentials, all differences, and save/reopen without duplication. Record visual review separately from semantic assertions.

Add a previous-version compatibility test using a fresh disposable build/package of prior M7 commit `348e6ce85c4032b5e609ca55e2085b648e3c6538`, an isolated profile and a synthetic generated project. Launch the actual previous application package without installing it system-wide; verify generated-project behavior is explicit and non-destructive. Do not claim support for silent downgrade or claim a packaged-binary result from source-parser tests alone.

- [ ] **Step 2: Run public tests to verify red**

Run: `"$NODE" --test tests/generation-performance.test.mjs tests/plan-generation-contracts.test.mjs`
Run: `"$NODE" node_modules/playwright/cli.js test tests/plan-generation-performance.spec.ts --workers=1`
Expected: new tests FAIL because the independent transformed fixtures, production scan and measured performance coverage do not exist. Do not run owner tests until their exact inputs are explicitly supplied; an explicit missing-owner-input run must fail, not skip.

- [ ] **Step 3: Implement only demonstrated correctness/performance corrections**

Use `superpowers:systematic-debugging` for any failure. Establish root cause, add the narrowest regression, correct the responsible module and rerun its prior focused regressions. Do not weaken evidence checks, remove differences, add sample-specific lookup tables, raise resource limits without approval, or convert failures to skips. Performance corrections must preserve deterministic output/digests and run extraction off the main thread.

Implement the owner runner/config and evidence template without embedding owner data. `scripts/verify-owner-plan.mjs` invokes the exact Node owner comparison and Playwright owner config sequentially, writes ignored logs/renders, and returns nonzero on any failure. `evidence/plan-automation.md` records actual commands/results and leaves owner checkboxes Pending until observed by the owner.

- [ ] **Step 4: Run complete public and explicit owner verification**

From a clean install on the exact candidate, run and preserve logs for:

```bash
npm run status
npm run status -- --check
npm run check
npm run build
npm test
npm run e2e
git diff --check
git status --short --untracked-files=all
STUDIO_OWNER_SAMPLE_DIR="<owner-supplied-directory>" "$NODE" scripts/verify-owner-plan.mjs
```

Expected public result: TypeScript/build/assets, every Node test and every default real-Chromium test pass with zero skips; status/diff/repository checks pass. The owner runner executes both exact Node comparison and real Chromium only with the supplied directory and must pass or leave the affected implementation/acceptance item explicitly unresolved. Record actual totals, warnings, failures and environment limits; do not infer a full `npm run verify` pass from separate stages unless the combined command also completes.

Commit the implementation candidate normally, non-force push and verify both hosted Windows workflows on the exact final SHA. Clone that pushed branch into a fresh directory, compare independently obtained GitHub commit/tree IDs with `scripts/check-recovery.mjs`, inspect all untracked files, rerun the baseline, and compare the file tree. Exercise interrupted and disconnected recovery separately in disposable repositories, including reconnection/ancestry reconciliation before normal non-force push. Have a fresh maintainer independently identify the next task. No development service remains running after verification.

- [ ] **Step 5: Record evidence and owner acceptance handoff**

`evidence/plan-automation.md` must contain exactly these five primary owner steps, all initially **Pending**:

1. **Upload/answer — Pending:** select E104, choose New Construction and building use, choose panel/notification manufacturers, confirm OnGuard branding, and confirm the automatically detected exterior dimension/scale on the same basic page.
2. **Room review — Pending:** see each detected room on its own cropped/highlighted page; confirm or edit its type with Next, move with Back, and demonstrate that Skip leaves the room unresolved without invented requirements.
3. **Generate/compare — Pending:** click Generate once; inspect resulting devices, settings, IDs, circuits, routes and actionable issues; compare with PDF page 5 / FA-5 and review every listed difference.
4. **Export — Pending:** open the generated 30″ × 42″ vector PDF and verify reference symbols/layout, OnGuard Security Solutions logo/name, and absence of First Response or copied personal credentials.
5. **Save/reopen — Pending:** save, close and reopen; verify original plan, scale, room decisions, equipment/settings/citations, IDs/addresses/routes, calculations, generated sheet and comparison results persist without duplication.

Update `evidence/plan-automation-design.md` to distinguish design/planning approval from implementation verification. Update `evidence/plan-automation-sources.md` with actual official manual identities and every unresolved reference-equipment block. Update `evidence/recovery.md` and continuity/changelog/status with exact candidate IDs and observed outcomes.

Commit `test: verify one-floor plan automation` with documentation/evidence in the same commit; push/fetch/compare exact SHAs and confirm draft PR #15 remains open and unmerged. Owner interaction alone marks each of the five steps accepted. Merge, release, installation, professional/AHJ approval and the single release-candidate software/security review remain separate owner gates.

---

## Main-agent self-review

The main agent read all 18 specification sections and all 15 tasks / 75 numbered steps after drafting. This review was performed directly, without an independent reviewer or implementation agent.

### Specification coverage

| Specification section | Implementing plan tasks |
|---|---|
| §1 Purpose and priority | Global constraints; Tasks 1–15; M7 remains separate |
| §2 Owner-approved outcome | Tasks 6–15: exact evidence, generation, comparison, branding and five-step acceptance |
| §3 Supplied evidence and reference analysis | Tasks 6–8 and 15: reviewed symbols, actual reference-needed models, ignored exact samples |
| §4 Simple owner workflow | Tasks 3, 5 and 12–15: basic page, one-room review, one Generate, comparison/export/reopen |
| §5 Deterministic vector-plan intake | Tasks 1–5 and 12–13: bounded extraction, geometry, exterior scale, cache and server reconstruction |
| §6 Room inference and requirements | Tasks 5, 8, 9 and 12: editable evidence-assisted suggestions, cited requirements and unresolved Skip |
| §7 Equipment, placement, addressing, routing and calculations | Tasks 8–10 and 13–14: exact resolver, v3 placement, identities, routes, authoritative calculations and recalculation |
| §8 Exact symbols and company templates | Tasks 6 and 11–15: reviewed registry, active template, branded vector output and negative branding checks |
| §9 Vector-sheet generation and comparison | Tasks 6–7 and 11–15: one scene, pinned PDF writer, independent target and exhaustive differences |
| §10 Persistence, atomic generation and recovery | Tasks 1, 6 and 11–15: schema-1 records, no preview writes, strict intent, one transaction and retained recovery |
| §11 Failure behavior, security and responsiveness | Tasks 2–5 and 8–15: scoped findings, untrusted-input bounds, worker cancellation and measured responsiveness |
| §12 Errors and edge cases | Focused red-first cases in Tasks 2–15, including malformed input, conflicts, skipped rooms, stale authority and recovery |
| §13 Test strategy | Every task's red/green steps plus Task 15 public, exact-owner, Chromium, hosted and recovery gates |
| §14 Owner acceptance demonstration | Task 15 Step 5 contains exactly five initially Pending owner checks |
| §15 Implementation-complete criteria | Tasks 1–15 collectively; Task 15 requires actual evidence and owner observation rather than inference |
| §16 Later complete-package expansion | Shared source/evidence/scene contracts in Tasks 1–14; Task 15 generalization without adding unrequested sheets |
| §17 Explicit non-goals | Global constraints and per-task negative tests prohibit hard-coding, substitution, AI routing, migration and release claims |
| §18 Design-checkpoint baseline | Global constraints and Task 15 preserve the actual incomplete baseline and require new exact-candidate evidence |

No specification section is unmapped. The plan deliberately leaves real evidence blocked when source material is unavailable; synthetic success never enables real equipment or establishes engineering approval.

### Corrections and consistency checks

- Corrected requirement seeding, rule input typing, reference source/page retention, scale-conflict resolution, active company-template persistence, scene observations, candidate-input separation, retained panel evidence, recovery fixture independence and exact-owner test input shapes during drafting.
- Moved `acceptGeneration()` and the minimum generation recovery unions into Task 13 so the production strict path is complete when its UI is wired. Task 14 now retains that delegate and adds interruption/restart behavior rather than introducing the public handler.
- Assigned `shared/generationAcceptance.ts` the strict generation-intent and `{generation}` command schemas.
- Made wizard drafts explicitly partial until inputs are ready; added `ReadyPlanGenerationDraft`, stage/type-guard semantics and tests so a blank basic page cannot call Generate.
- Corrected `PlacementDecisionV3.placementInputs` to `PlacementProposalV3`; checked `PlacementProposalV3`, `prepareGenerationRoomGeometry()`, `materializeGenerationPlacements()`, `evaluateWizardRoutes()`, `GenerationIntent`, `ReferenceObservationSet`, `engineering.generations`, `engineering.companyTemplate`, `AcceptanceKind`, both serialized kind enums and every `buildGenerationCandidate()` call for matching producer/consumer contracts.
- Searched for placeholder markers and undefined later-task names; no placeholder implementation step remains. All candidate-builder examples use complete fixture-owned input objects rather than bare `GenerationRequest` values.

**Status:** planning and main-agent self-review are complete. The plan remains **awaiting explicit owner approval**. No production or test implementation has been written or authorized, and no proposed plan-automation behavior is claimed verified.
