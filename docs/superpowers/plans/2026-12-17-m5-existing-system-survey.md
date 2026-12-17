# M5 Existing-System Survey (0.7.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, inline, without subagents. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an on-plan existing-system survey workflow — structured device and pathway capture as additive sealed evidence records, with existing/new/relocated/demolished marking — that never enters design arrays or calculations.

**Architecture:** A new optional top-level `survey` section on the project document holds digest-sealed, revision-pinned device/pathway records (the placement-decisions precedent). Capture flows through a guarded server `survey` save intent with whole-project structural equality outside `survey`; the client uses the success-only `acceptSurvey` transaction (the `acceptEquipment` pattern). UI is a Survey canvas mode with a capture panel, gray existing-system markers, and an SVG legend.

**Tech Stack:** React + TypeScript + Vite + Zod + Node (`node --test`) + Playwright Chromium, SQLite-backed local service. No new dependencies.

**Approved specification:** `docs/superpowers/specs/2026-12-17-m5-existing-system-survey-design.md` (owner-approved December 17, 2026, "approved", above checkpoint `9fcb047`).

## Global Constraints

- Work only in `C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/worktrees/survey-0.7.0` on `dev/0.7.0-incomplete`. Fetch and compare the remote tip before each task checkpoint. Never touch the stale OneDrive main checkout or other worktrees.
- Inline execution only; **no subagents**. Red-first (test fails for the right reason before implementation). No production code without a failing test.
- Application/source specification/project schema remain `0.7.0` / `0.1.0` / `1`. No migration. `project.schema` stays literal `1`; the `survey` field is additive/optional.
- Run all verification with the recorded Node binary: `C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe` (v24.19.0). The session-default Node 24.21.0 shim lacks Argon2 and must not run tests. Rebuild `dist/` (`npm run build`) before any Playwright run after UI source changes; the test server serves `dist/`.
- The 2 `spawnSync pwsh ENOENT` failures in `tests/office.test.mjs` are a recorded environmental limitation (PowerShell 7 unavailable), not a regression.
- Surveyed data is evidence: it must never appear in design device/route arrays, calculations, coverage, BOM, or rule evaluation. Missing capture fields stay absent — never empty-string values, never zero.
- No photos, no deficiency capture (FAS-065), no reuse bridge, no merge, release, real-equipment enablement, or professional approval. `STUDIO_FACTOR=off` remains off by default and must not ship enabled.
- Update CHANGELOG.md in the same commit as each meaningful change. Commit message convention so far: `feat: …`, `test: …`, `docs: …`.

## File Structure

- Create `shared/survey.ts` — record/section/intent contracts, seal/verify helpers, supersede-chain reduction, `verifySurveyIntegrity`. No runtime import of `design.ts` (cycle: `design.ts` imports `surveySchema` from here); `placement.ts` and `engineering.ts` imports only.
- Create `shared/surveyAcceptance.ts` — client-side `buildSurveyAcceptance` (imports `design.ts`; mirrors `shared/placementDecisions.ts` position in the module graph).
- Modify `shared/design.ts` — optional `survey` field on the project record (line ~169, after `engineering`).
- Modify `server/engineering.ts` — add `validateSurveyAcceptance` (mirrors `validateEquipmentAcceptance`; reuses the existing `projectEqual`, `same`, `validation`, `CatalogError` helpers).
- Modify `server/api.ts` — `survey` command variant, at-most-one-of refinement, PUT wiring, intent-less-change guard, audit record.
- Modify `src/ui.tsx` — `save()` intent mapping (`surveyDigest` discriminator).
- Modify `src/useProject.ts` — `acceptSurvey` store transaction (clone of `acceptEquipment`).
- Create `src/Survey.tsx` — survey panel: capture form, pathway form, saved-record list, mark actions.
- Modify `src/Editor.tsx` — Survey toolbar entry, sub-tools, `place()`/`finish()` branches, staged state, Sheet wiring, panel render.
- Modify `src/Sheet.tsx` — `Tool` union extension, survey marker/pathway/legend rendering, staged-path preview.
- Modify `src/style.css` — survey panel and marker styles.
- Create `tests/fixtures/survey.mjs` — synthetic calibrated project and record builders.
- Create `tests/survey.test.mjs` — Node contract/server tests.
- Create `tests/survey.spec.ts` — Chromium scenarios.
- Modify continuity records at checkpoints: `CHANGELOG.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `evidence/current.json`, new `evidence/survey.md` (Task 7).

---

### Task 1: Survey contracts and synthetic fixtures

**Files:**
- Create: `shared/survey.ts`
- Create: `tests/fixtures/survey.mjs`
- Test: `tests/survey.test.mjs`

**Interfaces:**
- Consumes: `contentDigest` (`shared/canonical.ts`), `sha256Schema` (`shared/catalog.ts`), `canonicalPointSchema` (`shared/placement.ts`), `sealSnapshot`/`verifySnapshot`/`integrityFinding`/`IntegrityFinding`/`SnapshotEnvelope` (`shared/engineering.ts`).
- Produces (every later task relies on these exact names):
  - `surveyKinds: readonly ['S','H','F','HS','V','P']`, `type SurveyKind`
  - `surveyConfidenceSchema` (`'verified' | 'inferred'`), `surveyDeviceStatusSchema` (`'existing' | 'relocated' | 'demolished'`), `surveyPathwayStatusSchema` (`'existing' | 'demolished'`)
  - `surveyCatalogModelSchema` (`{ package: PackagePin; modelId: string; modelRevision: number }` — an exact installed-package pin plus the model identity within it)
  - `surveyDeviceRecordSchema` / `type SurveyDeviceRecord` — fields: `recordId` (uuid), `floorId` (uuid), `at` (CanonicalPoint), `kind` (SurveyKind), optional `model`/`address`/`circuitId` (≤240) and `notes` (≤1000), optional `catalogModel`, `confidence`, `status`, `capturedAt` (ISO datetime), `capturedBy` (≤240), `baseRevision` (positive int), `supersedes` (uuid | null)
  - `surveyPathwayRecordSchema` / `type SurveyPathwayRecord` — fields: `recordId`, `floorId`, `points` (2–500 CanonicalPoints), `label` (≤240), optional `capacityNote` (≤1000), `confidence`, `status`, same evidence fields
  - `surveyDeviceEnvelopeSchema` / `surveyPathwayEnvelopeSchema` (`{ content, digest }`), types `SurveyDeviceEnvelope`, `SurveyPathwayEnvelope`
  - `surveySchema` / `type Survey` — `{ devices: SurveyDeviceEnvelope[] (≤2000), pathways: SurveyPathwayEnvelope[] (≤500) }`, unique record IDs
  - `surveyIntentSchema` / `type SurveyIntent` — `{ baseRevision: number, surveyDigest: string }`
  - `sealSurveyDevice(record): Promise<SurveyDeviceEnvelope>`, `sealSurveyPathway(record): Promise<SurveyPathwayEnvelope>`
  - `surveyDigest(survey: Survey): Promise<string>`
  - `currentSurvey(survey: Survey): { devices: SurveyDeviceEnvelope[]; pathways: SurveyPathwayEnvelope[] }` — latest-per-ID reduction; throws on unknown/duplicate/self/cyclic supersedes
  - `verifySurveyIntegrity(value: unknown): Promise<IntegrityFinding[]>` — `undefined` → `[]`; bad schema → `survey-schema-invalid`; bad envelope digest → `snapshot-digest-mismatch`; bad chain → `survey-chain-invalid`

- [x] **Step 1: Write the failing fixture and tests**

Create `tests/fixtures/survey.mjs`:

```js
import { randomUUID } from 'node:crypto'

export const surveyFloorId = randomUUID()

export function surveyProject() {
  return {
    id: randomUUID(), schema: 1, name: 'Survey fixture', address: '', jurisdiction: '',
    occupancy: '', work: 'Existing system', sources: [],
    floors: [{
      id: surveyFloorId, name: 'Floor 1', base: 'blank', width: 1100, height: 680,
      scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 25, confirmed: true },
      devices: [], routes: [],
    }],
  }
}

export function surveyDeviceRecord(overrides = {}) {
  return {
    recordId: randomUUID(),
    floorId: surveyFloorId,
    at: { x: '220', y: '180' },
    kind: 'HS',
    model: 'Old Horn Strobe',
    address: 'D-101',
    circuitId: 'NAC-1',
    confidence: 'inferred',
    status: 'existing',
    capturedAt: '2026-12-17T00:00:00.000Z',
    capturedBy: 'fixture-actor',
    baseRevision: 1,
    supersedes: null,
    ...overrides,
  }
}

export function surveyPathwayRecord(overrides = {}) {
  return {
    recordId: randomUUID(),
    floorId: surveyFloorId,
    points: [{ x: '150', y: '400' }, { x: '450', y: '400' }],
    label: 'Corridor conduit',
    confidence: 'verified',
    status: 'existing',
    capturedAt: '2026-12-17T00:00:00.000Z',
    capturedBy: 'fixture-actor',
    baseRevision: 1,
    supersedes: null,
    ...overrides,
  }
}
```

Create `tests/survey.test.mjs` (first block; later tasks append more):

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import {
  currentSurvey, sealSurveyDevice, sealSurveyPathway, surveyDeviceRecordSchema,
  surveyDigest, surveyKinds, surveyPathwayRecordSchema, verifySurveyIntegrity,
} from '../shared/survey.ts'
import { symbols } from '../shared/design.ts'
import { surveyDeviceRecord, surveyPathwayRecord } from './fixtures/survey.mjs'

// Independent canonicalizer: sorted keys, JSON string values, no production imports.
function independentCanonical(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return '[' + value.map(independentCanonical).join(',') + ']'
  if (typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .map((key) => JSON.stringify(key) + ':' + independentCanonical(value[key])).join(',') + '}'
  }
  return JSON.stringify(value)
}
function independentDigest(content) {
  return createHash('sha256')
    .update(Buffer.from(independentCanonical({ content }), 'utf8')).digest('hex')
}

test('survey kind vocabulary matches the design device symbols', () => {
  assert.deepEqual([...surveyKinds].sort(), Object.keys(symbols).sort())
})

test('survey records reject unknown confidence, status, extra keys and bad required fields', () => {
  for (const bad of [
    { confidence: 'guessed' }, { status: 'missing' }, { extra: true },
    { recordId: 'not-a-uuid' }, { baseRevision: 0 }, { capturedBy: '  ' },
    { kind: 'X' }, { supersedes: 'not-a-uuid' },
  ]) {
    assert.equal(surveyDeviceRecordSchema.safeParse(surveyDeviceRecord(bad)).success, false)
  }
  for (const bad of [
    { status: 'relocated' }, { points: [{ x: '1', y: '1' }] }, { label: '' },
  ]) {
    assert.equal(surveyPathwayRecordSchema.safeParse(surveyPathwayRecord(bad)).success, false)
  }
})

test('sealed survey envelopes verify and match an independent digest; tampering is found', async () => {
  const record = surveyDeviceRecord()
  const envelope = await sealSurveyDevice(record)
  assert.equal(envelope.digest, independentDigest(record))
  const pathway = await sealSurveyPathway(surveyPathwayRecord())
  assert.equal(pathway.digest, independentDigest(pathway.content))
  const section = { devices: [envelope], pathways: [pathway] }
  assert.deepEqual(await verifySurveyIntegrity(section), [])
  assert.deepEqual(await verifySurveyIntegrity(undefined), [])
  const tampered = { ...envelope, content: { ...envelope.content, model: 'Swapped' } }
  const findings = await verifySurveyIntegrity({ devices: [tampered], pathways: [] })
  assert.equal(findings.length, 1)
  assert.equal(findings[0].code, 'snapshot-digest-mismatch')
})

test('survey section digest covers the whole parsed section', async () => {
  const section = {
    devices: [await sealSurveyDevice(surveyDeviceRecord())],
    pathways: [],
  }
  assert.match(await surveyDigest(section), /^[a-f0-9]{64}$/)
})

test('currentSurvey reduces supersede chains latest-per-ID and rejects bad chains', async () => {
  const original = await sealSurveyDevice(surveyDeviceRecord())
  const relocated = await sealSurveyDevice(surveyDeviceRecord({
    recordId: randomUUID(), status: 'relocated', supersedes: original.content.recordId,
    capturedAt: '2026-12-17T01:00:00.000Z',
  }))
  const section = { devices: [original, relocated], pathways: [] }
  const current = currentSurvey(section)
  assert.equal(current.devices.length, 1)
  assert.equal(current.devices[0].content.status, 'relocated')
  assert.equal(current.devices[0].content.recordId, relocated.content.recordId)

  const unknown = await sealSurveyDevice(surveyDeviceRecord({ supersedes: randomUUID() }))
  assert.throws(() => currentSurvey({ devices: [original, unknown], pathways: [] }), /unknown record/)
  const dupA = await sealSurveyDevice(surveyDeviceRecord({ supersedes: original.content.recordId }))
  assert.throws(() => currentSurvey({ devices: [original, relocated, dupA], pathways: [] }), /more than one/)
  const self = await sealSurveyDevice(surveyDeviceRecord())
  self.content.supersedes = self.content.recordId
  assert.throws(() => currentSurvey({ devices: [self], pathways: [] }), /itself/)
  const loopA = surveyDeviceRecord()
  const loopB = surveyDeviceRecord({ supersedes: loopA.recordId })
  loopA.supersedes = loopB.recordId
  const sealedA = await sealSurveyDevice(loopA)
  const sealedB = await sealSurveyDevice(loopB)
  assert.throws(() => currentSurvey({ devices: [sealedA, sealedB], pathways: [] }), /cycles/)
  const findings = await verifySurveyIntegrity({ devices: [sealedA, sealedB], pathways: [] })
  assert.equal(findings.length, 1)
  assert.equal(findings[0].code, 'survey-chain-invalid')
})
```

- [x] **Step 2: Run the tests to verify they fail**

Run: `C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe --test tests/survey.test.mjs`
Expected: FAIL — cannot find module `../shared/survey.ts`.

- [x] **Step 3: Implement `shared/survey.ts`**

```ts
import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import { packagePinSchema, sha256Schema } from './catalog.ts'
import { canonicalPointSchema } from './placement.ts'
import {
  integrityFinding,
  sealSnapshot,
  verifySnapshot,
  type IntegrityFinding,
} from './engineering.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

// Mirrors Object.keys(symbols) in design.ts. This module cannot import design.ts
// at runtime (design.ts imports surveySchema from here); a Node contract test
// pins this vocabulary against symbols so drift fails loudly.
export const surveyKinds = ['S', 'H', 'F', 'HS', 'V', 'P'] as const
export type SurveyKind = (typeof surveyKinds)[number]

export const surveyConfidenceSchema = z.enum(['verified', 'inferred'])
export type SurveyConfidence = z.infer<typeof surveyConfidenceSchema>
export const surveyDeviceStatusSchema = z.enum(['existing', 'relocated', 'demolished'])
export type SurveyDeviceStatus = z.infer<typeof surveyDeviceStatusSchema>
export const surveyPathwayStatusSchema = z.enum(['existing', 'demolished'])
export type SurveyPathwayStatus = z.infer<typeof surveyPathwayStatusSchema>

export const surveyCatalogModelSchema = z.strictObject({
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
})
export type SurveyCatalogModel = z.infer<typeof surveyCatalogModelSchema>

const evidenceFields = {
  capturedAt: z.iso.datetime(),
  capturedBy: requiredText(240),
  baseRevision: z.int().positive(),
  supersedes: z.uuid().nullable(),
}

export const surveyDeviceRecordSchema = z.strictObject({
  recordId: z.uuid(),
  floorId: z.uuid(),
  at: canonicalPointSchema,
  kind: z.enum(surveyKinds),
  model: requiredText(240).optional(),
  catalogModel: surveyCatalogModelSchema.optional(),
  address: requiredText(240).optional(),
  circuitId: requiredText(240).optional(),
  notes: requiredText(1000).optional(),
  confidence: surveyConfidenceSchema,
  status: surveyDeviceStatusSchema,
  ...evidenceFields,
})
export type SurveyDeviceRecord = z.infer<typeof surveyDeviceRecordSchema>

export const surveyPathwayRecordSchema = z.strictObject({
  recordId: z.uuid(),
  floorId: z.uuid(),
  points: z.array(canonicalPointSchema).min(2).max(500),
  label: requiredText(240),
  capacityNote: requiredText(1000).optional(),
  confidence: surveyConfidenceSchema,
  status: surveyPathwayStatusSchema,
  ...evidenceFields,
})
export type SurveyPathwayRecord = z.infer<typeof surveyPathwayRecordSchema>

const envelope = <T extends z.ZodType>(content: T) =>
  z.strictObject({ content, digest: sha256Schema })
export const surveyDeviceEnvelopeSchema = envelope(surveyDeviceRecordSchema)
export const surveyPathwayEnvelopeSchema = envelope(surveyPathwayRecordSchema)
export type SurveyDeviceEnvelope = z.infer<typeof surveyDeviceEnvelopeSchema>
export type SurveyPathwayEnvelope = z.infer<typeof surveyPathwayEnvelopeSchema>

export const surveySchema = z
  .strictObject({
    devices: z.array(surveyDeviceEnvelopeSchema).max(2000),
    pathways: z.array(surveyPathwayEnvelopeSchema).max(500),
  })
  .superRefine((survey, context) => {
    const ids = [...survey.devices, ...survey.pathways].map((item) => item.content.recordId)
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: 'custom', message: 'Survey record IDs must be unique' })
    }
  })
export type Survey = z.infer<typeof surveySchema>

export const surveyIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  surveyDigest: sha256Schema,
})
export type SurveyIntent = z.infer<typeof surveyIntentSchema>

export async function sealSurveyDevice(content: SurveyDeviceRecord): Promise<SurveyDeviceEnvelope> {
  return surveyDeviceEnvelopeSchema.parse(await sealSnapshot(surveyDeviceRecordSchema.parse(content)))
}

export async function sealSurveyPathway(content: SurveyPathwayRecord): Promise<SurveyPathwayEnvelope> {
  return surveyPathwayEnvelopeSchema.parse(await sealSnapshot(surveyPathwayRecordSchema.parse(content)))
}

export async function surveyDigest(survey: Survey): Promise<string> {
  return contentDigest(surveySchema.parse(survey))
}

type Chained = { content: { recordId: string; supersedes: string | null } }

function reduce<T extends Chained>(records: T[]): T[] {
  const byId = new Map(records.map((item) => [item.content.recordId, item]))
  const superseded = records
    .map((item) => item.content.supersedes)
    .filter((id): id is string => id !== null)
  if (new Set(superseded).size !== superseded.length) {
    throw new Error('A survey record is superseded by more than one record.')
  }
  for (const item of records) {
    const prior = item.content.supersedes
    if (prior === null) continue
    if (prior === item.content.recordId) throw new Error('A survey record cannot supersede itself.')
    if (!byId.has(prior)) throw new Error('A survey record supersedes an unknown record.')
  }
  for (const item of records) {
    const seen = new Set<string>([item.content.recordId])
    let cursor = item
    while (cursor.content.supersedes !== null) {
      cursor = byId.get(cursor.content.supersedes)!
      if (seen.has(cursor.content.recordId)) {
        throw new Error('Survey supersede chains cannot contain cycles.')
      }
      seen.add(cursor.content.recordId)
    }
  }
  return records.filter((item) => !superseded.includes(item.content.recordId))
}

export function currentSurvey(survey: Survey): {
  devices: SurveyDeviceEnvelope[]
  pathways: SurveyPathwayEnvelope[]
} {
  const parsed = surveySchema.parse(survey)
  return { devices: reduce(parsed.devices), pathways: reduce(parsed.pathways) }
}

export async function verifySurveyIntegrity(value: unknown): Promise<IntegrityFinding[]> {
  if (value === undefined) return []
  const parsed = surveySchema.safeParse(value)
  if (!parsed.success) {
    return [integrityFinding('survey-schema-invalid', 'Saved survey evidence does not match the strict schema.')]
  }
  const findings: IntegrityFinding[] = []
  for (const item of [...parsed.data.devices, ...parsed.data.pathways]) {
    const integrity = await verifySnapshot(item)
    if (integrity.finding) findings.push(integrity.finding)
  }
  if (findings.length) return findings
  try {
    currentSurvey(parsed.data)
  } catch (cause) {
    findings.push(integrityFinding(
      'survey-chain-invalid',
      cause instanceof Error ? cause.message : 'Survey supersede chains are invalid.',
    ))
  }
  return findings
}
```

- [x] **Step 4: Run the tests to verify they pass**

Run: `C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe --test tests/survey.test.mjs`
Expected: PASS, 5 tests. Then run the full suite to confirm nothing broke:
`... node.exe --test tests/*.test.mjs` → 217 pass / 2 environmental fail (the recorded `spawnSync pwsh ENOENT` cases), plus the 5 new tests.
Also `... node.exe ./node_modules/typescript/bin/tsc --noEmit` → clean.

- [x] **Step 5: Commit**

```bash
git add shared/survey.ts tests/survey.test.mjs tests/fixtures/survey.mjs CHANGELOG.md
git commit -m "feat: add sealed existing-system survey record contracts"
```
(CHANGELOG: 0.7.0 entry — Task 1 contracts implemented inline, test-first; spec/plan unchanged.)

---

### Task 2: Project document field and acceptance builder

**Files:**
- Modify: `shared/design.ts` (imports at lines 1–7; project record at lines 156–170)
- Create: `shared/surveyAcceptance.ts`
- Test: `tests/survey.test.mjs` (append)

**Interfaces:**
- Consumes: Task 1 contracts; `projectSchema`/`makeProject`/`symbols` (`shared/design.ts`); `surveyProject`/`surveyDeviceRecord`/`surveyPathwayRecord` (`tests/fixtures/survey.mjs`).
- Produces:
  - `Project` gains optional `survey?: Survey` — every later task reads `project.survey`.
  - `buildSurveyAcceptance(currentProject: Project, baseRevision: number, additions: { devices?: SurveyDeviceRecord[]; pathways?: SurveyPathwayRecord[] }): Promise<{ project: Project; intent: SurveyIntent }>` in `shared/surveyAcceptance.ts`. Throws on non-positive base revision, empty additions, unknown floor, mismatched record base revision, unknown supersede target.

- [x] **Step 1: Write the failing tests (append to `tests/survey.test.mjs`)**

```js
import { buildSurveyAcceptance } from '../shared/surveyAcceptance.ts'
import { projectSchema } from '../shared/design.ts'
import { surveyProject } from './fixtures/survey.mjs'

test('projects parse with or without a survey section; malformed sections are rejected', async () => {
  const project = surveyProject()
  assert.equal(projectSchema.safeParse(project).success, true)
  const withSurvey = {
    ...project,
    survey: { devices: [await sealSurveyDevice(surveyDeviceRecord())], pathways: [] },
  }
  assert.equal(projectSchema.safeParse(withSurvey).success, true)
  assert.equal(
    projectSchema.safeParse({ ...project, survey: { devices: [{}], pathways: [] } }).success,
    false,
  )
})

test('buildSurveyAcceptance appends sealed records and a matching intent digest', async () => {
  const project = surveyProject()
  const device = surveyDeviceRecord({ baseRevision: 1 })
  const pathway = surveyPathwayRecord({ baseRevision: 1 })
  const built = await buildSurveyAcceptance(project, 1, { devices: [device], pathways: [pathway] })
  assert.equal(built.project.survey!.devices.length, 1)
  assert.equal(built.project.survey!.pathways.length, 1)
  assert.equal(built.project.survey!.devices[0].digest, independentDigest(device))
  assert.equal(built.intent.baseRevision, 1)
  assert.equal(built.intent.surveyDigest, await surveyDigest(built.project.survey!))
  // Original project untouched (no input mutation).
  assert.equal(project.survey, undefined)
  // A superseding record appends and keeps history.
  const moved = surveyDeviceRecord({
    recordId: randomUUID(), status: 'demolished',
    supersedes: device.recordId, baseRevision: 2,
  })
  const second = await buildSurveyAcceptance(built.project, 2, { devices: [moved] })
  assert.equal(second.project.survey!.devices.length, 2)
  assert.equal(currentSurvey(second.project.survey!).devices[0].content.status, 'demolished')
})

test('buildSurveyAcceptance rejects bad bases, empty additions, unknown floors and supersedes', async () => {
  const project = surveyProject()
  const record = surveyDeviceRecord({ baseRevision: 1 })
  await assert.rejects(() => buildSurveyAcceptance(project, 0, { devices: [record] }), /positive base revision/)
  await assert.rejects(() => buildSurveyAcceptance(project, 1, {}), /at least one record/)
  await assert.rejects(
    () => buildSurveyAcceptance(project, 1, { devices: [surveyDeviceRecord({ floorId: randomUUID(), baseRevision: 1 })] }),
    /floor is not present/,
  )
  await assert.rejects(
    () => buildSurveyAcceptance(project, 1, { devices: [surveyDeviceRecord({ supersedes: randomUUID(), baseRevision: 1 })] }),
    /supersedes a record that is not in the project/,
  )
  await assert.rejects(
    () => buildSurveyAcceptance(project, 2, { devices: [record] }),
    /base revision does not match/,
  )
})
```

- [x] **Step 2: Run the tests to verify they fail**

Run: `... node.exe --test tests/survey.test.mjs`
Expected: FAIL — cannot find module `../shared/surveyAcceptance.ts`; the survey-section parse test also fails (strict project schema strips/rejects `survey`).

- [x] **Step 3: Implement**

Modify `shared/design.ts` — add the import after line 5 (`import { engineeringSchema, type Engineering } from './engineering.ts'`):

```ts
import { surveySchema } from './survey.ts'
```

and add the field to `projectRecord`, immediately after the `engineering: engineering.optional(),` line:

```ts
    survey: surveySchema.optional(),
```

Create `shared/surveyAcceptance.ts`:

```ts
import { projectSchema, type Project } from './design.ts'
import {
  sealSurveyDevice,
  sealSurveyPathway,
  surveyDigest,
  surveySchema,
  type Survey,
  type SurveyDeviceRecord,
  type SurveyIntent,
  type SurveyPathwayRecord,
} from './survey.ts'

export async function buildSurveyAcceptance(
  currentProject: Project,
  baseRevision: number,
  additions: { devices?: SurveyDeviceRecord[]; pathways?: SurveyPathwayRecord[] },
): Promise<{ project: Project; intent: SurveyIntent }> {
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 1) {
    throw new Error('A positive base revision is required.')
  }
  const project = projectSchema.parse(currentProject)
  const devices = additions.devices ?? []
  const pathways = additions.pathways ?? []
  if (!devices.length && !pathways.length) {
    throw new Error('A survey acceptance requires at least one record.')
  }
  const floors = new Map(project.floors.map((floor) => [floor.id, floor]))
  for (const record of [...devices, ...pathways]) {
    if (!floors.has(record.floorId)) throw new Error('A survey record floor is not present in the project.')
    if (record.baseRevision !== baseRevision) {
      throw new Error('A survey record base revision does not match this acceptance.')
    }
  }
  const existing = surveySchema.parse(project.survey ?? { devices: [], pathways: [] })
  const priorIds = new Set(
    [...existing.devices, ...existing.pathways].map((envelope) => envelope.content.recordId),
  )
  for (const record of [...devices, ...pathways]) {
    if (record.supersedes !== null && !priorIds.has(record.supersedes)) {
      throw new Error('A survey record supersedes a record that is not in the project.')
    }
  }
  const next: Survey = surveySchema.parse({
    devices: [...existing.devices, ...(await Promise.all(devices.map(sealSurveyDevice)))],
    pathways: [...existing.pathways, ...(await Promise.all(pathways.map(sealSurveyPathway)))],
  })
  return {
    project: projectSchema.parse({ ...project, survey: next }),
    intent: { baseRevision, surveyDigest: await surveyDigest(next) },
  }
}
```

- [x] **Step 4: Run the tests to verify they pass**

Run: `... node.exe --test tests/survey.test.mjs` → 8 tests PASS.
Then `... node.exe ./node_modules/typescript/bin/tsc --noEmit` → clean, and the full Node suite → previous totals + new tests, only the 2 recorded environmental failures.

- [x] **Step 5: Commit**

```bash
git add shared/design.ts shared/surveyAcceptance.ts tests/survey.test.mjs CHANGELOG.md
git commit -m "feat: add the project survey section and acceptance builder"
```

---

### Task 3: Server survey intent

**Files:**
- Modify: `server/engineering.ts` (append `validateSurveyAcceptance`; imports at lines 1–28)
- Modify: `server/api.ts` (command schema lines 37–54; PUT handler lines 620–800; historical-restore expression line 633–635; audit block after line 789)
- Modify: `src/ui.tsx` (`save()` intent union line 66–68 and mapping lines 70–76)
- Test: `tests/survey.test.mjs` (append)

**Interfaces:**
- Consumes: Tasks 1–2 (`surveyIntentSchema`, `surveySchema`, `surveyDigest`, `verifySurveyIntegrity`, `buildSurveyAcceptance`); existing `projectEqual`, `same`, `validation`, `CatalogError` in `server/engineering.ts`; `canonicalPoint` (`shared/placement.ts`); API test harness `start` (`../server/api.ts`) + `signedIn` (`./local-user.mjs`) as used in `tests/projects.test.mjs`.
- Produces:
  - `validateSurveyAcceptance(beforeValue: Project, afterValue: Project, intent: SurveyIntent, catalog: EngineeringCatalog, actor: string, revision: number): Promise<void>` — throws `CatalogError` (`revision-conflict` / `digest-conflict` / `source-unavailable` / `validation-failed`) on any violation; returns nothing on success.
  - Save command accepts `{ survey: SurveyIntent }`; at most one of `upgrade`/`placement`/`equipment`/`survey`.
  - Client `save(project, revision, editor, intent)` routes a `SurveyIntent` via the `'surveyDigest' in intent` discriminator.

- [x] **Step 1: Write the failing tests (append to `tests/survey.test.mjs`)**

```js
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'
import { validateSurveyAcceptance } from '../server/engineering.ts'
import { verifySurveyIntegrity as verifySurvey } from '../shared/survey.ts'

const stubCatalog = {
  getPackage: () => { throw new Error('unavailable') },
  listAttestations: () => [],
}

async function acceptedFixture(revision = 1) {
  const base = surveyProject()
  const record = surveyDeviceRecord({ baseRevision: revision, capturedBy: 'fixture-actor' })
  const built = await buildSurveyAcceptance(base, revision, { devices: [record] })
  return { base, record, built }
}

test('validateSurveyAcceptance accepts an exact appended capture and rejects every drift', async () => {
  const { base, built } = await acceptedFixture()
  await validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1)

  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 0),
    /positive existing-project revision/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, { ...built.intent, baseRevision: 2 }, stubCatalog, 'fixture-actor', 1),
    /revision-conflict/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, { ...built.intent, surveyDigest: '0'.repeat(64) }, stubCatalog, 'fixture-actor', 1),
    /digest-conflict/,
  )
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'someone-else', 1),
    /actor is not authoritative/,
  )
  // A change outside the survey section is rejected.
  const drifted = { ...built.project, name: 'Renamed elsewhere' }
  await assert.rejects(
    () => validateSurveyAcceptance(base, drifted, built.intent, stubCatalog, 'fixture-actor', 1),
    /differs from the exact server-derived survey acceptance/,
  )
})

test('validateSurveyAcceptance requires a calibrated floor and a known supersede target', async () => {
  const base = surveyProject()
  base.floors[0].scale = null
  const record = surveyDeviceRecord({ baseRevision: 1, capturedBy: 'fixture-actor' })
  const built = await buildSurveyAcceptance(base, 1, { devices: [record] })
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /calibrated floor/,
  )
  const base2 = surveyProject()
  base2.floors[0].scale = { ...base2.floors[0].scale!, confirmed: false }
  await assert.rejects(
    () => validateSurveyAcceptance(base2, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /calibrated floor/,
  )
})

test('validateSurveyAcceptance checks catalog model links against the exact installed package', async () => {
  const base = surveyProject()
  const record = surveyDeviceRecord({
    baseRevision: 1,
    capturedBy: 'fixture-actor',
    catalogModel: {
      package: { packageId: 'test.equipment', revision: 1, digest: 'f'.repeat(64) },
      modelId: 'test-hs-a',
      modelRevision: 1,
    },
  })
  const built = await buildSurveyAcceptance(base, 1, { devices: [record] })
  await assert.rejects(
    () => validateSurveyAcceptance(base, built.project, built.intent, stubCatalog, 'fixture-actor', 1),
    /source-unavailable/,
  )
})

test('the save API applies a survey intent, rejects intent-less survey edits and command mixing', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-survey-'))
  const api = await start(0, join(dir, 'projects.sqlite'))
  t.after(async () => {
    await api.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const fetch = await signedIn(api)
  const actor = (await (await fetch(api.url + '/api/v1/session')).json()).user.id
  const editor = randomUUID()
  const put = (revision, project, extra = {}) =>
    fetch(api.url + '/api/v1/projects/' + project.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin: api.url, 'x-studio-editor': editor },
      body: JSON.stringify({ revision, project, ...extra }),
    })

  const project = surveyProject()
  assert.equal((await put(0, project)).status, 200)
  const record = surveyDeviceRecord({ baseRevision: 1, capturedBy: actor })
  const built = await buildSurveyAcceptance(project, 1, { devices: [record] })
  assert.equal((await put(1, built.project, { survey: built.intent })).status, 200)
  const stored = await (await fetch(api.url + '/api/v1/projects/' + project.id)).json()
  assert.equal(stored.revision, 2)
  assert.equal(stored.project.survey.devices.length, 1)
  assert.deepEqual(await verifySurvey(stored.project.survey), [])

  // Intent-less survey change is rejected and nothing persists.
  const sneaked = {
    ...stored.project,
    survey: { devices: [], pathways: stored.project.survey.pathways },
  }
  const rejected = await put(2, sneaked)
  assert.equal(rejected.status, 400)
  const after = await (await fetch(api.url + '/api/v1/projects/' + project.id)).json()
  assert.equal(after.project.survey.devices.length, 1)

  // At most one engineering command per save.
  const mixed = await put(2, stored.project, {
    survey: built.intent,
    placement: {
      decisionId: randomUUID(), proposalId: 'x', baseRevision: 2,
      inputDigest: '0'.repeat(64), decisionDigest: '0'.repeat(64),
    },
  })
  assert.equal(mixed.status, 400)
})
```

- [x] **Step 2: Run the tests to verify they fail**

Run: `... node.exe --test tests/survey.test.mjs`
Expected: FAIL — `validateSurveyAcceptance` is not exported by `../server/engineering.ts`, and the API tests fail with 400 (`survey` is not an allowed command key; strict command schema strips it → intent-less guard also missing).

- [x] **Step 3: Implement the server validator**

Modify `server/engineering.ts` — add to the imports from `../shared/placement.ts` (line 19 already imports `canonicalPoint`) — no change needed there; add a new import block after line 23 (`../shared/placementDecisions.ts` import):

```ts
import {
  surveyIntentSchema,
  surveyDigest,
  verifySurveyIntegrity,
  type SurveyIntent,
} from '../shared/survey.ts'
```

Append at the end of the file:

```ts
export async function validateSurveyAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intent: SurveyIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<void> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Survey acceptance requires a positive existing-project revision')
  }
  const parsedIntent = surveyIntentSchema.safeParse(intent)
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!parsedIntent.success || !beforeResult.success || !afterResult.success) {
    return validation('Survey acceptance requires strict valid intent and projects')
  }
  if (parsedIntent.data.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Survey base revision changed')
  }
  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Survey acceptance cannot change project identity')
  if (await verifySurveyIntegrity(before.survey).then((items) => items.length)) {
    return validation('Survey acceptance requires a clean stored survey base')
  }
  if (await verifySurveyIntegrity(after.survey).then((items) => items.length)) {
    return validation('Submitted survey evidence failed integrity verification')
  }
  const beforeDevices = before.survey?.devices ?? []
  const beforePathways = before.survey?.pathways ?? []
  const afterDevices = after.survey?.devices ?? []
  const afterPathways = after.survey?.pathways ?? []
  for (const [index, record] of beforeDevices.entries()) {
    if (!same(afterDevices[index], record)) {
      return validation('Historical survey device records are immutable and must remain ordered')
    }
  }
  for (const [index, record] of beforePathways.entries()) {
    if (!same(afterPathways[index], record)) {
      return validation('Historical survey pathway records are immutable and must remain ordered')
    }
  }
  const newDevices = afterDevices.slice(beforeDevices.length)
  const newPathways = afterPathways.slice(beforePathways.length)
  if (!newDevices.length && !newPathways.length) {
    return validation('Survey acceptance must append at least one record')
  }
  const floors = new Map(before.floors.map((floor) => [floor.id, floor]))
  const numeric = (value: { x: string; y: string }, floor: { width: number; height: number }) => {
    const at = { x: Number(value.x), y: Number(value.y) }
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y) ||
        at.x < 0 || at.y < 0 || at.x > floor.width || at.y > floor.height ||
        !same(canonicalPoint(at), value)) {
      return validation('Survey coordinates cannot be converted exactly')
    }
    return at
  }
  const catalogModelChecks: { package: PackagePin; modelId: string; modelRevision: number }[] = []
  for (const envelope of newDevices) {
    const record = envelope.content
    if (record.capturedBy !== actor) return validation('Survey record actor is not authoritative')
    if (record.baseRevision !== revision) return validation('Survey record base revision is not current')
    const floor = floors.get(record.floorId)
    if (!floor) return validation('Survey record floor is not present in the stored project')
    if (!floor.scale || floor.scale.confirmed === false) {
      return validation('Survey capture requires a calibrated floor')
    }
    numeric(record.at, floor)
    if (record.supersedes !== null &&
        !beforeDevices.some((prior) => prior.content.recordId === record.supersedes)) {
      return validation('Survey record supersedes a record that is not in the stored project')
    }
    if (record.catalogModel) catalogModelChecks.push(record.catalogModel)
  }
  for (const envelope of newPathways) {
    const record = envelope.content
    if (record.capturedBy !== actor) return validation('Survey record actor is not authoritative')
    if (record.baseRevision !== revision) return validation('Survey record base revision is not current')
    const floor = floors.get(record.floorId)
    if (!floor) return validation('Survey record floor is not present in the stored project')
    if (!floor.scale || floor.scale.confirmed === false) {
      return validation('Survey capture requires a calibrated floor')
    }
    for (const point of record.points) numeric(point, floor)
    if (record.supersedes !== null &&
        !beforePathways.some((prior) => prior.content.recordId === record.supersedes)) {
      return validation('Survey record supersedes a record that is not in the stored project')
    }
  }
  for (const link of catalogModelChecks) {
    let published: PublishedPackage
    try {
      published = catalog.getPackage('catalog', link.package.packageId, link.package.revision)
    } catch {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact survey catalog package is unavailable')
    }
    if (published.kind !== 'catalog' || published.digest !== link.package.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Survey catalog package pin differs from the installed package')
    }
    // Mirrors the equipment validator: package digests are computed over
    // digest-less content, so the digest field is stripped before recomputation.
    const { digest, ...withoutDigest } = published
    if (await contentDigest(withoutDigest) !== digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Survey catalog package content does not match its digest')
    }
    if (!published.models.some((model) =>
      model.id === link.modelId && model.revision === link.modelRevision)) {
      return validation('Survey catalog model revision is not in the installed package')
    }
  }
  const afterSurvey = after.survey ?? { devices: [], pathways: [] }
  if (await surveyDigest(afterSurvey) !== parsedIntent.data.surveyDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Survey section digest does not match the survey intent')
  }
  const expected = projectSchema.parse({ ...before, survey: after.survey })
  if (!projectEqual(expected, after)) {
    return validation('Submitted project differs from the exact server-derived survey acceptance')
  }
}
```

(`contentDigest` is already imported at line 26 of `server/engineering.ts`; `PublishedPackage` and `PackagePin` at line 28.)

- [x] **Step 4: Wire the API command**

Modify `server/api.ts`:

1. Add the import near the other shared imports (alongside `equipmentIntentSchema`):

```ts
import { surveyIntentSchema } from '../shared/survey.ts'
```

2. Extend the command schema (lines 44–54) — add the field and the refinement:

```ts
const command = z.strictObject({
  revision: z.int().nonnegative(),
  project: projectSchema,
  upgrade: upgradeIntent.optional(),
  placement: placementIntent.optional(),
  equipment: equipmentIntentSchema.optional(),
  survey: surveyIntentSchema.optional(),
}).superRefine((input, context) => {
  if ([input.upgrade, input.placement, input.equipment, input.survey].filter(Boolean).length > 1) {
    context.addIssue({ code: 'custom', message: 'A project save permits at most one engineering command' })
  }
})
```

3. In the PUT handler, where `upgrade`/`placement`/`equipment` are destructured from the parsed command, add `survey` to that destructure. Then extend the historical-restore expression (lines 633–635) to:

```ts
          const historicalRestore = !upgrade && !placement && !equipment && !survey && baseRow &&
            (canonicalize(baseProject?.engineering ?? null) !== canonicalize(project.engineering ?? null) ||
              canonicalize(baseProject?.survey ?? null) !== canonicalize(project.survey ?? null)) &&
            exactHistoricalRestore(id, revision, project)
```

4. Add the survey acceptance block immediately after the `if (equipment) { ... }` block (after line 686):

```ts
          if (survey) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Survey acceptance base revision changed')
            }
            await validateSurveyAcceptance(
              projectSchema.parse(baseProject), project, survey, exactCatalog, actor.id, revision,
            )
          }
          if (canonicalize(baseProject?.survey ?? null) !== canonicalize(project.survey ?? null) &&
              !survey && !historicalRestore) {
            throw new CatalogError('validation-failed', 'Survey evidence can only change through a survey acceptance intent')
          }
```

(Add `validateSurveyAcceptance` to the existing `server/engineering.ts` import block in `server/api.ts`.)

5. Add the audit record next to the `if (placement) { auth.audit(...) }` block (after line 798 area):

```ts
          if (survey) {
            auth.audit(actor.id, 'Project survey evidence captured', id, JSON.stringify({
              before: revision,
              after: revision + 1,
              surveyDigest: survey.surveyDigest,
            }))
          }
```

Modify `src/ui.tsx` — extend the `save()` signature and mapping (lines 62–81):

```ts
export function save(
  project: import('../shared/design.ts').Project,
  revision: number,
  editor?: string,
  intent?: import('../shared/upgrades.ts').ProjectUpgradeIntent |
    import('../shared/placementDecisions.ts').PlacementAcceptanceIntent |
    import('../shared/equipment.ts').EquipmentIntent |
    import('../shared/survey.ts').SurveyIntent,
) {
  const command = intent && 'candidateDigest' in intent
    ? { equipment: intent }
    : intent && 'surveyDigest' in intent
      ? { survey: intent }
      : intent && 'decisionId' in intent
        ? { placement: intent }
        : intent
          ? { upgrade: intent }
          : {}
  return api('/' + project.id, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...(editor ? { 'x-studio-editor': editor } : {}) },
    body: JSON.stringify({ project, revision, ...command }),
  })
}
```

- [x] **Step 5: Run the tests to verify they pass**

Run: `... node.exe --test tests/survey.test.mjs` → all tests PASS (11).
Then `... node.exe ./node_modules/typescript/bin/tsc --noEmit` → clean; full Node suite → previous totals + new tests, only the 2 recorded environmental failures; focused regression `... node.exe --test tests/projects.test.mjs tests/engineering.test.mjs tests/equipment.test.mjs` → all pass.

- [x] **Step 6: Commit**

```bash
git add server/engineering.ts server/api.ts src/ui.tsx tests/survey.test.mjs CHANGELOG.md
git commit -m "feat: accept existing-system survey evidence through a guarded server intent"
```

---

### Task 4: Client transaction, survey mode and capture UI

**Files:**
- Modify: `src/useProject.ts` (add `acceptSurvey` after `acceptEquipment`, lines 199–233; export in the return object after line 256)
- Create: `src/Survey.tsx`
- Modify: `src/Editor.tsx` (imports lines 1–10; staged state near line 97; `choose()` line 314; `place()` line 357; `canFinish`/`finish()` lines 397–410; toolbar after the Equipment button lines 613–620; Sheet usage lines 871–900; panel render near the Sheet)
- Modify: `src/Sheet.tsx` (`Tool` union line 6; `Props` lines 15–31; render block before `{layers.devices && ...}` line 327; drawing preview line 347)
- Modify: `src/style.css` (append)
- Test: `tests/survey.spec.ts` (create, scenario 1)

**Interfaces:**
- Consumes: `buildSurveyAcceptance` (Task 2), `currentSurvey`/record types (Task 1), `save()` mapping (Task 3), `canonicalPoint` (`shared/placement.ts`), `symbols`/`uid` (`shared/design.ts`), existing Editor/Sheet patterns.
- Produces:
  - `acceptSurvey(next: Project, intent: SurveyIntent): Promise<boolean>` on the project store — success-only, staged-preserving clone of `acceptEquipment`.
  - `Tool` gains `'Survey' | 'Survey pathway'`.
  - Sheet props `surveyDevices?: SurveyDeviceMark[]`, `surveyPathways?: SurveyPathwayMark[]`, `stagedSurveyPath?: Point[]` with exported types:
    `type SurveyDeviceMark = { id: string; at: Point; kind: Device['kind']; status: 'existing' | 'relocated' | 'demolished'; confidence: 'verified' | 'inferred'; label: string; title: string }`
    `type SurveyPathwayMark = { id: string; points: Point[]; label: string; status: 'existing' | 'demolished'; confidence: 'verified' | 'inferred' }`
  - `Survey` panel component props:
    `{ project: Project; floor: Floor; rev: number; actor: string; readOnly: boolean; staged: Point | null; stagedPath: Point[]; clearStaged: () => void; accept: (next: Project, intent: SurveyIntent) => Promise<boolean> }`

- [x] **Step 1: Write the failing browser scenario**

Create `tests/survey.spec.ts`:

```ts
import { test, expect, type Page } from './signedIn.ts'
import { verifySurveyIntegrity } from '../shared/survey.ts'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function waitForSave(page: Page) {
  const saving = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  return saving
}

async function calibratedProject(page: Page) {
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Survey example')
  await button(page, 'Create project').click()
  await button(page, 'Calibrate').click()
  await button(page, 'Use another dimension').click()
  await page.getByTestId('sheet').click({ position: { x: 100, y: 120 } })
  await page.getByTestId('sheet').click({ position: { x: 300, y: 120 } })
  await page.getByLabel('Known distance (inches)').fill('1200')
  await page.getByLabel('I confirmed this dimension').check()
  const saving = waitForSave(page)
  await button(page, 'Set scale').click()
  const saved = await saving
  if (!saved.ok()) throw Error(`calibration save failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
}

async function storedProject(page: Page) {
  const id = page.url().split('#')[1]
  return (await page.request.get(`/api/v1/projects/${id}`)).json()
}

test('Survey mode captures existing devices and a pathway that persist across reload', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  // First device: full capture, verified on-site.
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Device kind').selectOption('HS')
  await page.getByLabel('Model').fill('Old Horn Strobe')
  await page.getByLabel('Address').fill('D-101')
  await page.getByLabel('Circuit ID').fill('NAC-1')
  await page.getByLabel('Verified on-site').check()
  let saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('first capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  // Fast re-entry: form values are retained for the next tap.
  await page.getByTestId('sheet').click({ position: { x: 300, y: 180 } })
  await expect(page.getByLabel('Model')).toHaveValue('Old Horn Strobe')
  saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('second capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(2)
  // Pathway.
  await button(page, 'Survey pathway').click()
  await page.getByTestId('sheet').click({ position: { x: 150, y: 400 } })
  await page.getByTestId('sheet').click({ position: { x: 450, y: 400 } })
  await button(page, 'Finish').click()
  await page.getByLabel('Pathway label').fill('Corridor conduit')
  saving = waitForSave(page)
  await button(page, 'Save pathway').click()
  if (!(await saving).ok()) throw Error('pathway save failed')
  await expect(page.getByTestId('survey-pathway')).toHaveCount(1)
  // Evidence is sealed, persisted and never enters the design arrays.
  const stored = await storedProject(page)
  expect(stored.project.survey.devices).toHaveLength(2)
  expect(stored.project.survey.pathways).toHaveLength(1)
  expect(stored.project.floors[0].devices).toHaveLength(0)
  expect(stored.project.floors[0].routes).toHaveLength(0)
  expect(await verifySurveyIntegrity(stored.project.survey)).toEqual([])
  await page.reload()
  await expect(page.getByTestId('survey-device')).toHaveCount(2)
  await expect(page.getByTestId('survey-pathway')).toHaveCount(1)
})
```

- [x] **Step 2: Run the scenario to verify it fails**

Rebuild first (test server serves `dist/`): `... node.exe ./node_modules/vite/bin/vite.js build` — or run the npm scripts via the m4 npm if configured; the established session pattern is invoking each verify step with the m4 node binary directly, e.g. `... node.exe ./node_modules/typescript/bin/tsc --noEmit`, `... node.exe ./node_modules/vite/bin/vite.js build ...`. Then:
`... node.exe ./node_modules/@playwright/test/cli.js test tests/survey.spec.ts`
Expected: FAIL — no `Survey` button exists.

- [x] **Step 3: Implement the client transaction**

Modify `src/useProject.ts` — insert after `acceptEquipment` (after line 233):

```ts
  async function acceptSurvey(
    next: Project,
    intent: import('../shared/survey.ts').SurveyIntent,
  ): Promise<boolean> {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
      throw new Error('Save the current project and resolve editing access before saving survey evidence.')
    }
    if (intent.baseRevision !== rev || !projectSchema.safeParse(next).success) {
      throw new Error('This survey capture is no longer current. Restage it from the saved project.')
    }
    blocked.current = true
    atomic.current = true
    setAtomicSave(true)
    setSaving(true)
    try {
      const result = await save(next, rev, lease.editor, intent)
      setPast([...past.slice(-39), project])
      setFuture([])
      set(next)
      setStored(next)
      setRev(result.revision)
      setSavedAt(Date.now())
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Survey save failed. The staged capture is still available.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
```

and add `acceptSurvey,` to the returned object (after `acceptEquipment,` line 256).

- [x] **Step 4: Implement the Survey panel**

Create `src/Survey.tsx`:

```tsx
import { useState } from 'react'
import type { Floor, Point, Project } from '../shared/design.ts'
import { symbols, uid } from '../shared/design.ts'
import { canonicalPoint } from '../shared/placement.ts'
import { buildSurveyAcceptance } from '../shared/surveyAcceptance.ts'
import {
  currentSurvey,
  type SurveyDeviceRecord,
  type SurveyDeviceStatus,
  type SurveyIntent,
  type SurveyKind,
  type SurveyPathwayRecord,
} from '../shared/survey.ts'

type Props = {
  project: Project
  floor: Floor
  rev: number
  actor: string
  readOnly: boolean
  staged: Point | null
  stagedPath: Point[]
  clearStaged: () => void
  accept: (next: Project, intent: SurveyIntent) => Promise<boolean>
}

const kindOptions = Object.entries(symbols) as [SurveyKind, string][]

export function Survey({ project, floor, rev, actor, readOnly, staged, stagedPath, clearStaged, accept }: Props) {
  const [kind, setKind] = useState<SurveyKind>('HS')
  const [model, setModel] = useState('')
  const [address, setAddress] = useState('')
  const [circuitId, setCircuitId] = useState('')
  const [notes, setNotes] = useState('')
  const [verified, setVerified] = useState(false)
  const [pathLabel, setPathLabel] = useState('')
  const [pathNote, setPathNote] = useState('')
  const [pathVerified, setPathVerified] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const section = (() => {
    try {
      return project.survey ? currentSurvey(project.survey) : { devices: [], pathways: [] }
    } catch {
      return { devices: [], pathways: [] }
    }
  })()
  const devices = section.devices.filter((item) => item.content.floorId === floor.id)
  const pathways = section.pathways.filter((item) => item.content.floorId === floor.id)

  async function run(additions: { devices?: SurveyDeviceRecord[]; pathways?: SurveyPathwayRecord[] }) {
    setBusy(true)
    setError('')
    try {
      const built = await buildSurveyAcceptance(project, rev, additions)
      const ok = await accept(built.project, built.intent)
      if (ok) clearStaged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Survey save failed. The staged capture is still available.')
    } finally {
      setBusy(false)
    }
  }

  function saveDevice() {
    if (!staged) return
    const record: SurveyDeviceRecord = {
      recordId: uid(),
      floorId: floor.id,
      at: canonicalPoint(staged),
      kind,
      ...(model.trim() ? { model: model.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(circuitId.trim() ? { circuitId: circuitId.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      confidence: verified ? 'verified' : 'inferred',
      status: 'existing',
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
      supersedes: null,
    }
    void run({ devices: [record] })
  }

  function savePathway() {
    if (stagedPath.length < 2) return
    const record: SurveyPathwayRecord = {
      recordId: uid(),
      floorId: floor.id,
      points: stagedPath.map(canonicalPoint),
      label: pathLabel.trim(),
      ...(pathNote.trim() ? { capacityNote: pathNote.trim() } : {}),
      confidence: pathVerified ? 'verified' : 'inferred',
      status: 'existing',
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
      supersedes: null,
    }
    void run({ pathways: [record] })
  }

  function markDevice(recordId: string, status: SurveyDeviceStatus) {
    const prior = devices.find((item) => item.content.recordId === recordId)
    if (!prior) return
    const record: SurveyDeviceRecord = {
      ...prior.content,
      recordId: uid(),
      status,
      supersedes: prior.content.recordId,
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
    }
    void run({ devices: [record] })
  }

  function demolishPathway(recordId: string) {
    const prior = pathways.find((item) => item.content.recordId === recordId)
    if (!prior) return
    const record: SurveyPathwayRecord = {
      ...prior.content,
      recordId: uid(),
      status: 'demolished',
      supersedes: prior.content.recordId,
      capturedAt: new Date().toISOString(),
      capturedBy: actor,
      baseRevision: rev,
    }
    void run({ pathways: [record] })
  }

  return (
    <aside className="surveyPanel" aria-label="Existing system survey">
      <h3>Existing system survey</h3>
      {error && <p role="alert">{error}</p>}
      {staged && (
        <form
          aria-label="Survey capture"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) saveDevice()
          }}
        >
          <label>
            Device kind
            <select value={kind} onChange={(event) => setKind(event.target.value as SurveyKind)}>
              {kindOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Model
            <input value={model} onChange={(event) => setModel(event.target.value)} maxLength={240} />
          </label>
          <label>
            Address
            <input value={address} onChange={(event) => setAddress(event.target.value)} maxLength={240} />
          </label>
          <label>
            Circuit ID
            <input value={circuitId} onChange={(event) => setCircuitId(event.target.value)} maxLength={240} />
          </label>
          <label>
            Notes
            <input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} />
          </label>
          <label>
            <input type="radio" checked={!verified} onChange={() => setVerified(false)} />
            Drawing-inferred
          </label>
          <label>
            <input type="radio" checked={verified} onChange={() => setVerified(true)} />
            Verified on-site
          </label>
          <button type="submit" disabled={busy}>Save capture</button>
          <button type="button" disabled={busy} onClick={clearStaged}>Cancel</button>
        </form>
      )}
      {stagedPath.length > 0 && (
        <form
          aria-label="Survey pathway"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy && pathLabel.trim()) savePathway()
          }}
        >
          <label>
            Pathway label
            <input value={pathLabel} onChange={(event) => setPathLabel(event.target.value)} maxLength={240} />
          </label>
          <label>
            Capacity note
            <input value={pathNote} onChange={(event) => setPathNote(event.target.value)} maxLength={1000} />
          </label>
          <label>
            <input type="radio" checked={!pathVerified} onChange={() => setPathVerified(false)} />
            Drawing-inferred
          </label>
          <label>
            <input type="radio" checked={pathVerified} onChange={() => setPathVerified(true)} />
            Verified on-site
          </label>
          <button type="submit" disabled={busy || !pathLabel.trim()}>Save pathway</button>
          <button type="button" disabled={busy} onClick={clearStaged}>Cancel</button>
        </form>
      )}
      {!staged && !stagedPath.length && !devices.length && !pathways.length && (
        <p>Tap the plan to capture an existing device. Use Survey pathway to draw an existing pathway.</p>
      )}
      {devices.length > 0 && (
        <ul aria-label="Surveyed devices">
          {devices.map((item) => (
            <li key={item.content.recordId}>
              <strong>{symbols[item.content.kind]}</strong> · {item.content.model ?? 'Model unknown'} ·{' '}
              {item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'} ·{' '}
              <em>{item.content.status}</em>
              {!readOnly && item.content.status === 'existing' && (
                <>
                  <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'relocated')}>
                    Mark relocated
                  </button>
                  <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'demolished')}>
                    Mark demolished
                  </button>
                </>
              )}
              {!readOnly && item.content.status === 'relocated' && (
                <button type="button" disabled={busy} onClick={() => markDevice(item.content.recordId, 'demolished')}>
                  Mark demolished
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {pathways.length > 0 && (
        <ul aria-label="Surveyed pathways">
          {pathways.map((item) => (
            <li key={item.content.recordId}>
              <strong>{item.content.label}</strong> ·{' '}
              {item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'} ·{' '}
              <em>{item.content.status}</em>
              {!readOnly && item.content.status === 'existing' && (
                <button type="button" disabled={busy} onClick={() => demolishPathway(item.content.recordId)}>
                  Mark demolished
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
```

- [x] **Step 5: Wire the Editor**

Modify `src/Editor.tsx`:

1. Imports — add:

```ts
import { ClipboardList, Route as RouteIcon } from 'lucide-react'
import { Survey } from './Survey.tsx'
import { currentSurvey, type SurveyDeviceEnvelope, type SurveyPathwayEnvelope } from '../shared/survey.ts'
```

(Confirm the lucide icon names against the existing import block; if `Route` conflicts with the design `Route` type import, import `Waypoints` instead and record the deviation.)

2. Staged state — next to the `tool` state (line 97):

```ts
  const [stagedSurveyPoint, setStagedSurveyPoint] = useState<Point | null>(null)
  const [stagedSurveyPath, setStagedSurveyPath] = useState<Point[]>([])
```

3. `choose()` (line 314) — clear staged survey state on any tool change; add as the first two lines of the function body:

```ts
    setStagedSurveyPoint(null)
    setStagedSurveyPath([])
```

4. `place()` (line 357) — insert immediately after `if (readOnly) return`:

```ts
    if (tool === 'Survey') {
      setStagedSurveyPoint(at)
      return
    }
    if (tool === 'Survey pathway') {
      if (points.length && distance(at, points.at(-1)!) < 1) return
      mark([...points, at])
      return
    }
```

5. `canFinish`/`finish()` (lines 397–410) — replace with:

```ts
  const canFinish = validShape(tool, points) || (tool === 'Survey pathway' && points.length >= 2)
  function finish() {
    if (tool === 'Survey pathway') {
      if (points.length >= 2 && !readOnly) {
        setStagedSurveyPath(points)
        mark([])
      }
      return
    }
    if (!drawingTool || !canFinish || readOnly) return
    const route = {
      id: uid(),
      points,
      kind: drawingTool,
      label: tool + '-' + (f.routes.length + 1),
      locked: false,
    }
    if (!change({ ...f, routes: [...f.routes, route] })) return
    choose()
    pick(route.id)
  }
```

6. Survey view model — near the other derived values (before the toolbar JSX):

```ts
  const surveying = tool === 'Survey' || tool === 'Survey pathway'
  const floorCalibrated = !!f.scale && f.scale.confirmed !== false
  const surveyView = (() => {
    try {
      return p.survey ? currentSurvey(p.survey) : { devices: [] as SurveyDeviceEnvelope[], pathways: [] as SurveyPathwayEnvelope[] }
    } catch {
      return { devices: [] as SurveyDeviceEnvelope[], pathways: [] as SurveyPathwayEnvelope[] }
    }
  })()
  const surveyDeviceMarks = surveyView.devices
    .filter((item) => item.content.floorId === f.id)
    .map((item, index) => ({
      id: item.content.recordId,
      at: { x: Number(item.content.at.x), y: Number(item.content.at.y) },
      kind: item.content.kind,
      status: item.content.status,
      confidence: item.content.confidence,
      label: `${item.content.kind}-E${index + 1}`,
      title: `${item.content.model ?? 'Model unknown'} · ${
        item.content.confidence === 'verified' ? 'Verified on-site' : 'Drawing-inferred'}`,
    }))
  const surveyPathwayMarks = surveyView.pathways
    .filter((item) => item.content.floorId === f.id)
    .map((item) => ({
      id: item.content.recordId,
      points: item.content.points.map((point) => ({ x: Number(point.x), y: Number(point.y) })),
      label: item.content.label,
      status: item.content.status,
      confidence: item.content.confidence,
    }))
```

7. Toolbar — immediately after the Equipment `</button>` (line 620):

```tsx
        <button
          title={floorCalibrated ? 'Survey existing system' : 'Import and calibrate a floor plan before surveying'}
          aria-label="Survey"
          disabled={readOnly || !floorCalibrated}
          className={tool === 'Survey' ? 'active' : ''}
          onClick={() => choose(tool === 'Survey' ? 'Select' : 'Survey')}
        >
          <ClipboardList />
          <span>Survey</span>
        </button>
        {surveying && (
          <button
            title="Survey pathway"
            aria-label="Survey pathway"
            disabled={readOnly}
            className={tool === 'Survey pathway' ? 'active' : ''}
            onClick={() => choose(tool === 'Survey pathway' ? 'Survey' : 'Survey pathway')}
          >
            <RouteIcon />
            <span>Pathway</span>
          </button>
        )}
```

8. Sheet usage (lines 871–900) — add the three props:

```tsx
                surveyDevices={surveyDeviceMarks}
                surveyPathways={surveyPathwayMarks}
                stagedSurveyPath={stagedSurveyPath}
```

9. Panel render — immediately after the Sheet element closes:

```tsx
        {surveying && (
          <Survey
            project={p}
            floor={f}
            rev={rev}
            actor={actor}
            readOnly={readOnly}
            staged={stagedSurveyPoint}
            stagedPath={stagedSurveyPath}
            clearStaged={() => {
              setStagedSurveyPoint(null)
              setStagedSurveyPath([])
            }}
            accept={store.acceptSurvey}
          />
        )}
```

(Confirm the exact prop sources `p`, `f`, `rev`, `actor`, `readOnly`, `store` against the surrounding Editor code — mirror the Equipment usage at lines 1090–1098. If the revision or actor bindings have different local names, use those and record the deviation.)

- [x] **Step 6: Implement the Sheet rendering**

Modify `src/Sheet.tsx`:

1. `Tool` union (line 6):

```ts
export type Tool = 'Select' | 'Detail' | 'Pan' | 'Scale' | 'Survey' | 'Survey pathway' | Route['kind'] | keyof typeof symbols
```

2. Props (lines 15–31) — add the exported mark types and props:

```ts
export type SurveyDeviceMark = {
  id: string
  at: Point
  kind: Device['kind']
  status: 'existing' | 'relocated' | 'demolished'
  confidence: 'verified' | 'inferred'
  label: string
  title: string
}
export type SurveyPathwayMark = {
  id: string
  points: Point[]
  label: string
  status: 'existing' | 'demolished'
  confidence: 'verified' | 'inferred'
}
```

```ts
  surveyDevices?: SurveyDeviceMark[]
  surveyPathways?: SurveyPathwayMark[]
  stagedSurveyPath?: Point[]
```

Destructure with defaults `surveyDevices = []`, `surveyPathways = []`, `stagedSurveyPath = []`.

3. Rendering — insert immediately before `{layers.devices && floor.devices.map(device)}` (line 327):

```tsx
        {surveyPathways.map((pathway) => (
          <g data-testid="survey-pathway" data-survey-id={pathway.id} key={pathway.id} pointerEvents="none">
            <polyline
              points={pathway.points.map((point) => `${point.x},${point.y}`).join(' ')}
              fill="none"
              stroke={pathway.status === 'demolished' ? '#b91c1c' : '#6b7280'}
              strokeWidth={3}
              strokeDasharray="8 5"
            />
            <text x={pathway.points[0].x + 6} y={pathway.points[0].y - 8} fontSize={11} fill="#4b5563">
              {pathway.label}
              {pathway.status === 'demolished' ? ' · Demolished' : ''}
            </text>
          </g>
        ))}
        {surveyDevices.map((mark) => (
          <g
            data-testid="survey-device"
            data-survey-id={mark.id}
            key={mark.id}
            transform={`translate(${mark.at.x} ${mark.at.y})`}
            opacity={mark.status === 'demolished' ? 0.45 : 0.85}
          >
            <title>{mark.title}</title>
            <g style={{ filter: 'grayscale(1)' }}>
              <SymbolMark kind={mark.kind} />
            </g>
            <circle
              r="21"
              fill="none"
              stroke={mark.status === 'existing' ? '#6b7280' : mark.status === 'relocated' ? '#b45309' : '#b91c1c'}
              strokeWidth="2"
              strokeDasharray={mark.confidence === 'verified' ? undefined : '4 3'}
            />
            {mark.status === 'demolished' && (
              <line x1={-16} y1={-16} x2={16} y2={16} stroke="#b91c1c" strokeWidth="3" />
            )}
            <text x="17" y="-12" fontSize="10" fontWeight="600" fill="#4b5563" stroke="white" strokeWidth="3" paintOrder="stroke">
              {mark.label}
            </text>
          </g>
        ))}
        {stagedSurveyPath.length > 0 && (
          <polyline
            data-testid="survey-path-staged"
            points={stagedSurveyPath.map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke="#6b7280"
            strokeWidth={3}
            strokeDasharray="4 4"
          />
        )}
```

4. Drawing preview (line 347) — the in-progress pathway draws gray instead of an SLC-styled route:

```tsx
        {drawing && tool !== 'Survey pathway' && <Line route={path} active />}
        {drawing && tool === 'Survey pathway' && (
          <polyline
            data-testid="survey-path-drawing"
            points={(cursor ? [...points, cursor] : points).map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke="#6b7280"
            strokeWidth={3}
            strokeDasharray="4 4"
          />
        )}
```

(Remove the original `{drawing && <Line route={path} active />}` line this replaces.)

- [x] **Step 7: Styles**

Append to `src/style.css`:

```css
.surveyPanel {
  position: absolute;
  top: 56px;
  right: 12px;
  width: 300px;
  max-height: calc(100% - 140px);
  overflow: auto;
  background: white;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  padding: 12px;
  box-shadow: 0 6px 24px #15284722;
  z-index: 5;
}
.surveyPanel h3 {
  margin: 0 0 8px;
  font-size: 14px;
}
.surveyPanel form label {
  display: block;
  font-size: 12px;
  margin: 6px 0;
}
.surveyPanel input,
.surveyPanel select {
  width: 100%;
  box-sizing: border-box;
}
.surveyPanel input[type='radio'] {
  width: auto;
  margin-right: 6px;
}
.surveyPanel ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  font-size: 12px;
}
.surveyPanel li {
  border-top: 1px solid #e5e7eb;
  padding: 6px 0;
}
.surveyPanel li button {
  margin: 4px 6px 0 0;
  font-size: 12px;
}
.surveyPanel p[role='alert'] {
  color: #b91c1c;
  font-size: 12px;
}
```

- [x] **Step 8: Build and run the scenario to verify it passes**

Run: `... node.exe ./node_modules/typescript/bin/tsc --noEmit` → clean; rebuild `dist/`; then
`... node.exe ./node_modules/@playwright/test/cli.js test tests/survey.spec.ts`
Expected: scenario 1 PASS. Then the full Chromium suite → previous 59 scenarios + 1 new, zero skips; full Node suite unchanged except prior totals; `git diff --check`.

- [x] **Step 9: Commit**

```bash
git add src/useProject.ts src/Survey.tsx src/Editor.tsx src/Sheet.tsx src/style.css tests/survey.spec.ts CHANGELOG.md
git commit -m "feat: capture existing devices and pathways in survey mode"
```

---

### Task 5: Status marking and the survey legend

**Files:**
- Modify: `src/Sheet.tsx` (add the SVG legend group; reuse the Task 4 mark types)
- Test: `tests/survey.spec.ts` (append scenario)

**Interfaces:**
- Consumes: Task 4 `SurveyDeviceMark`/`SurveyPathwayMark`, the Task 4 `Mark relocated`/`Mark demolished` panel actions (already in `src/Survey.tsx`), supersede chains (Task 1).
- Produces: an SVG `survey-legend` group inside the Sheet (therefore present in both canvas and print/SVG export) whenever the floor has survey marks: four rows — **Existing** (gray ring), **New** (red design symbol note), **Relocated** (amber ring), **Demolished** (red strike).

- [x] **Step 1: Write the failing scenario (append to `tests/survey.spec.ts`)**

```ts
test('marking relocated and demolished supersedes records and the legend shows all statuses', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Device kind').selectOption('HS')
  await page.getByLabel('Model').fill('Old Horn Strobe')
  let saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('first capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await page.getByTestId('sheet').click({ position: { x: 320, y: 180 } })
  saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('second capture save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()

  const list = page.getByRole('list', { name: 'Surveyed devices' })
  saving = waitForSave(page)
  await list.getByRole('button', { name: 'Mark relocated' }).first().click()
  if (!(await saving).ok()) throw Error('relocate save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  saving = waitForSave(page)
  await list.getByRole('button', { name: 'Mark demolished' }).last().click()
  if (!(await saving).ok()) throw Error('demolish save failed')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()

  const stored = await storedProject(page)
  // Two original captures plus two superseding records; nothing is erased.
  expect(stored.project.survey.devices).toHaveLength(4)
  const { currentSurvey } = await import('../shared/survey.ts')
  const current = currentSurvey(stored.project.survey)
  expect(current.devices.map((item) => item.content.status).sort()).toEqual(['demolished', 'relocated'])
  expect(await verifySurveyIntegrity(stored.project.survey)).toEqual([])

  // The sheet carries the consistent marking legend (canvas and print share this SVG).
  const legend = page.getByTestId('survey-legend')
  await expect(legend).toBeVisible()
  await expect(legend.getByText('Existing')).toBeVisible()
  await expect(legend.getByText('New')).toBeVisible()
  await expect(legend.getByText('Relocated')).toBeVisible()
  await expect(legend.getByText('Demolished')).toBeVisible()
})
```

- [x] **Step 2: Run the scenario to verify it fails**

Rebuild `dist/`, then `... node.exe ./node_modules/@playwright/test/cli.js test tests/survey.spec.ts`
Expected: FAIL — `survey-legend` does not exist.

- [x] **Step 3: Implement the SVG legend**

Modify `src/Sheet.tsx` — insert immediately after the `stagedSurveyPath` polyline block from Task 4:

```tsx
        {(surveyDevices.length > 0 || surveyPathways.length > 0) && (
          <g data-testid="survey-legend" pointerEvents="none" transform={`translate(10 ${f.height - 92})`}>
            <rect width="196" height="82" fill="white" stroke="#9ca3af" strokeWidth="1" opacity="0.94" rx="4" />
            <text x="10" y="16" fontSize="10" fontWeight="700" fill="#374151">
              System status
            </text>
            <circle cx="17" cy="30" r="6" fill="none" stroke="#6b7280" strokeWidth="2" />
            <text x="30" y="34" fontSize="10" fill="#374151">Existing (surveyed)</text>
            <circle cx="17" cy="47" r="6" fill="#d62432" />
            <text x="30" y="51" fontSize="10" fill="#374151">New (this design)</text>
            <circle cx="17" cy="64" r="6" fill="none" stroke="#b45309" strokeWidth="2" />
            <text x="30" y="68" fontSize="10" fill="#374151">Relocated</text>
            <g transform="translate(17 78)">
              <circle r="6" fill="none" stroke="#b91c1c" strokeWidth="2" />
              <line x1={-5} y1={-5} x2={5} y2={5} stroke="#b91c1c" strokeWidth="2" />
            </g>
            <text x="30" y="82" fontSize="10" fill="#374151">Demolished</text>
          </g>
        )}
```

- [x] **Step 4: Run the scenario to verify it passes**

Rebuild `dist/`; `... node.exe ./node_modules/@playwright/test/cli.js test tests/survey.spec.ts` → both scenarios PASS. Full Chromium suite → previous totals + 2, zero skips; `git diff --check`.

- [x] **Step 5: Commit**

```bash
git add src/Sheet.tsx tests/survey.spec.ts CHANGELOG.md
git commit -m "feat: mark surveyed devices relocated or demolished with a sheet legend"
```

---

### Task 6: Edge and failure browser coverage

**Files:**
- Test: `tests/survey.spec.ts` (append five scenarios)

**Interfaces:**
- Consumes: everything from Tasks 1–5; the read-only account pattern from `tests/equipment.spec.ts` (account creation + `access` grant + factor confirmation via `confirmFactor` from `./signedIn.ts`); the failed-Apply retry pattern (`page.route` abort) from the same file.

- [x] **Step 1: Write the scenarios (append to `tests/survey.spec.ts`)**

```ts
test('survey mode requires a calibrated floor', async ({ page }) => {
  test.setTimeout(60000)
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Uncalibrated survey')
  await button(page, 'Create project').click()
  await expect(button(page, 'Survey')).toBeDisabled()
})

test('cancel and Escape discard a staged capture without writing', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  const puts: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().includes('/api/v1/projects/')) puts.push(request.url())
  })
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await expect(page.getByLabel('Model')).toBeVisible()
  await button(page, 'Cancel').click()
  await expect(page.getByTestId('survey-device')).toHaveCount(0)
  await page.getByTestId('sheet').click({ position: { x: 260, y: 180 } })
  await expect(page.getByLabel('Model')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  expect(puts).toHaveLength(0)
  await expect(page.getByTestId('survey-device')).toHaveCount(0)
  const stored = await storedProject(page)
  expect(stored.project.survey ?? null).toBeNull()
})

test('a failed capture save keeps the staged form so it can be retried', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  await page.route('**/api/v1/projects/*', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue())
  await button(page, 'Save capture').click()
  await expect(page.locator('.surveyPanel p[role="alert"]')).toBeVisible()
  await expect(page.getByLabel('Model')).toHaveValue('Old Horn Strobe')
  await page.unroute('**/api/v1/projects/*')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('retry save failed')
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
})

test('a read-only user sees survey evidence without controls and a direct replay is rejected', async ({ page }) => {
  test.setTimeout(120000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  const id = page.url().split('#')[1]
  const stored = await storedProject(page)

  const username = 'viewer-' + Math.random().toString(36).slice(2, 10)
  const password = 'Viewer-pass-' + Math.random().toString(36).slice(2, 10)
  const created = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/accounts', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: { username, password, role: 'User', create: false, edit: false },
  })
  expect(created.status()).toBe(201)
  const accounts = await (await page.request.get(process.env.STUDIO_TEST_URL + '/api/v1/accounts')).json()
  const account = accounts.find((entry: any) => entry.username === username)
  const access = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/access', {
    method: 'POST',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({ id: account.id, disabled: false, role: 'User', create: false, edit: false, projects: [id] }),
  })
  expect(access.status()).toBe(200)
  await button(page, 'My account').click()
  await button(page, 'Sign out').click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Sign in').click()
  await confirmFactor(page, true)
  await page.goto('/#' + id)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  await expect(button(page, 'Survey')).toBeDisabled()

  // Replay a real survey save directly against the API as the read-only user.
  const { buildSurveyAcceptance } = await import('../shared/surveyAcceptance.ts')
  const { randomUUID } = await import('node:crypto')
  const record = {
    recordId: randomUUID(),
    floorId: stored.project.floors[0].id,
    at: { x: '300', y: '180' },
    kind: 'HS' as const,
    confidence: 'inferred' as const,
    status: 'existing' as const,
    capturedAt: new Date().toISOString(),
    capturedBy: username,
    baseRevision: stored.revision,
    supersedes: null,
  }
  const built = await buildSurveyAcceptance(stored.project, stored.revision, { devices: [record] })
  const replay = await page.request.fetch(process.env.STUDIO_TEST_URL + '/api/v1/projects/' + id, {
    method: 'PUT',
    headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
    data: JSON.stringify({ project: built.project, revision: stored.revision, survey: built.intent }),
  })
  expect(replay.status()).toBe(403)
})

test('exported backup carries sealed survey evidence that verifies independently', async ({ page }) => {
  test.setTimeout(90000)
  await calibratedProject(page)
  await button(page, 'Survey').click()
  await page.getByTestId('sheet').click({ position: { x: 220, y: 180 } })
  await page.getByLabel('Model').fill('Old Horn Strobe')
  const saving = waitForSave(page)
  await button(page, 'Save capture').click()
  if (!(await saving).ok()) throw Error('capture save failed')
  await expect(page.getByTestId('survey-device')).toHaveCount(1)
  await button(page, 'Export').click()
  const download = page.waitForEvent('download')
  await button(page, 'Project backup').click()
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.survey.devices).toHaveLength(1)
  expect(await verifySurveyIntegrity(data.survey)).toEqual([])
})
```

Add `confirmFactor` to the `signedIn.ts` import at the top of the file:

```ts
import { test, expect, confirmFactor, type Page } from './signedIn.ts'
```

- [x] **Step 2: Run the scenarios to verify they fail then pass**

These scenarios are new behavior coverage for already-implemented paths; run them and investigate any failure as a real defect before changing production code (test-first applies to the missing behaviors; if a scenario fails because of a genuine gap — e.g. the Survey button is enabled read-only — fix the production code minimally and record it). Rebuild `dist/` first:
`... node.exe ./node_modules/@playwright/test/cli.js test tests/survey.spec.ts`
Expected: all 7 scenarios PASS. Full Chromium suite → previous totals + 7, zero skips; full Node suite unchanged; `... node.exe ./node_modules/typescript/bin/tsc --noEmit` clean; `git diff --check`.

- [x] **Step 3: Commit**

```bash
git add tests/survey.spec.ts CHANGELOG.md
git commit -m "test: verify survey edge cases and failure paths"
```

---

### Task 7: Complete verification, hosted checks, recovery and handoff

**Files:**
- Create: `evidence/survey.md`
- Modify: `evidence/current.json`, `evidence/recovery.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `CHANGELOG.md`
- Logs: `artifacts/diagnostics/survey-local.log`, `survey-e2e.log`, `survey-recovery.log`

**Interfaces:**
- Consumes: all prior tasks; the recorded Node 24.19.0 binary; the `evidence/recovery.md` rehearsal procedure; `scripts/check-recovery.mjs`.

- [ ] **Step 1: Complete local verification**

Run each step with the m4 Node binary, capturing output to `artifacts/diagnostics/survey-local.log` and `survey-e2e.log`:

1. `... node.exe ./node_modules/typescript/bin/tsc --noEmit` → clean
2. Production build (vite + icons + ocr-assets + cache scripts, as `npm run build` composes them) → clean
3. `... node.exe --test tests/*.test.mjs` → all pass except the 2 recorded `spawnSync pwsh ENOENT` environmental failures in `tests/office.test.mjs`
4. `... node.exe ./node_modules/@playwright/test/cli.js test` → all scenarios pass with zero skips
5. `... node.exe scripts/status.mjs` and `git diff --check` → clean

- [ ] **Step 2: Evidence and continuity records**

Create `evidence/survey.md` containing: the per-task red/green record, every deviation from this plan (expected candidates: lucide icon choice, Editor prop binding names, catalog-package pin shape), the environmental limits, and the **owner synthetic acceptance checklist** (all Pending):

1. Create a project, calibrate a floor, capture three existing devices (mixed verified/inferred, one with model/address/circuit/notes, one with no optional fields — confirm it shows "Model unknown").
2. Capture a pathway with a label; confirm the gray dashed rendering and label.
3. Confirm surveyed items never appear as design devices/routes and the Calculations results are unchanged by capture.
4. Mark one device relocated, one demolished; confirm marker styles, the four-row legend, and that the history trail (4 sealed records) survives reload.
5. Confirm Cancel/Escape writes nothing.
6. Confirm the Survey button is disabled before calibration and for a read-only user.
7. Export a backup and confirm it reopens with the survey layer intact.

Update `CHANGELOG.md` (Task 7 verification results), `PROGRESS.md`, `TASKS.md`, `HANDOFF.md` and `evidence/current.json` (checkpoint = this head; FAS-063/064/117 status text updated to implemented-pending-acceptance).

- [ ] **Step 3: Commit and push; compare remote SHA**

```bash
git add -A
git commit -m "test: verify existing-system survey locally"
git push
git fetch origin
git rev-parse HEAD
git rev-parse origin/dev/0.7.0-incomplete
```

Expected: identical SHAs.

- [ ] **Step 4: Hosted Windows checks**

Open the draft 0.7.0 PR (separate from all prior PRs, kept draft) and confirm both hosted Windows runs (push + PR) succeed at the pushed head. Record run IDs in `evidence/survey.md`. A failed run without a retrievable log is recorded as non-reproducing only if the identical step passes on a sibling run at the same head and locally.

- [ ] **Step 5: Fresh-clone recovery rehearsal**

Per `evidence/recovery.md`: clone `dev/0.7.0-incomplete` into a fresh disposable directory, verify the remote head by commit and compare the tree with independently obtained GitHub IDs (`node scripts/check-recovery.mjs COMMIT_SHA TREE_SHA`), `npm ci --ignore-scripts`, run the same verification totals, exercise the interrupted and disconnected recovery probes separately, end with a clean tree and `git fsck --full`. Log to `artifacts/diagnostics/survey-recovery.log`; record in `evidence/recovery.md`.

- [ ] **Step 6: Final handoff checkpoint**

Update `HANDOFF.md` (new top section: verified head, totals, pending gates — owner synthetic acceptance, independent software/security review; merge, release, migration, real-equipment enablement and professional approval remain unauthorized), commit as `docs: record 0.7.0 survey implementation and verification`, push, fetch and compare exact SHAs.

---

## Self-review record

- **Spec coverage:** on-plan capture (Tasks 4, 6 gating) · structured fields + confidence (Tasks 1, 4) · pathway capture as evidence (Tasks 1, 4) · separate sealed layer, never in calculations (Tasks 1–3, scenario assertions on empty design arrays) · supersede marking (Tasks 1–2, 4–5) · server intent with structural equality (Task 3) · success-only client (Tasks 3–4, 6) · read-only enforcement (Task 6) · archive/integrity coverage (Task 6 export scenario) · legend in canvas and SVG/print (Task 5) · photos/FAS-065/reuse bridge — excluded per spec. Every spec section maps to at least one task.
- **Placeholder scan:** no TBD/TODO; every code step contains complete code. The two "confirm against surrounding code" instructions (Editor prop bindings, lucide icon name) are recorded as expected deviations to log in `evidence/survey.md`, not open design questions.
- **Type consistency:** `surveyDigest`/`SurveyIntent`/`SurveyDeviceMark`/`SurveyPathwayMark`/`buildSurveyAcceptance`/`acceptSurvey` signatures match across Tasks 1–6; `currentSurvey` returns envelopes (Tasks 4–5 consume `.content`); the `catalogModel` link uses `PackagePin` consistently (Tasks 1, 3).
