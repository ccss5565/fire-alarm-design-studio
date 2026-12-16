# Catalog-First Equipment Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, inline and without subagents (owner directive). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a guided **Review → Equipment** workflow that selects an exact panel from installed catalog packages, suggests documented-compatible device models, assigns models/settings to explicit project device IDs, auto-populates sourced electrical values, previews unsaved estimates, and saves the whole equipment action as one atomic, server-validated project revision.

**Architecture:** New pure module `shared/equipment.ts` owns candidate contracts, shortlist/settings/fact resolution, and deterministic candidate application, reused by the client preview and by server validation. `shared/engineering.ts` gains an additive optional `settingGroups` run-context representation plus a deterministic `settingsContext` derivation so multi-group runs never inherit whichever selection is last. The server gains an `equipment` save intent validated in `server/engineering.ts` (installed-package authority, per-group final compatibility, structural diff equality). The UI adds `src/Equipment.tsx` inside a tabbed Review surface, saving through a placement-style success-only `acceptEquipment` client transaction.

**Tech Stack:** TypeScript strict + zod 4, React 19, Node 24 built-in test runner, Playwright Chromium, decimal.js, existing `shared/catalog.ts` / `shared/engineering.ts` / `shared/electrical.ts` contracts.

**Approved specification:** `docs/superpowers/specs/2026-12-16-catalog-first-equipment-review-design.md` (owner-approved December 16, 2026, including the corrected §12.2 supply fixture: engine-consistent supply used 264 mA / remaining 1,536 mA, deselected variant 194 mA / 1,606 mA, explicit worksheet `other` = 0 mA).

## Global Constraints

- Work only in `artifacts/worktrees/equipment-0.6.0` on `dev/0.6.0-incomplete`. Never retarget PR #7 or touch `dev/0.5.0-incomplete`.
- Application/source specification/project schema remain `0.6.0` / `0.1.0` / `1`. No project or catalog database migration. `runContextSchema` may gain **optional** fields only, so historical runs keep parsing.
- Invoke tools directly with the recorded Node 24.19.0 binary; the session-default Node 24.21.0 shim lacks Argon2 and its npm CLI is bound to the managed runtime. Prefix every command with:
  `NODE="C:/Users/ccss5/OneDrive/Documents/ChatGPT/Fire Alarm Design Studio/artifacts/runtime/m4-node/node_modules/node/bin/node.exe"` and run `"$NODE" <script>`. `npm test` = `"$NODE" --test tests/*.test.mjs`; type check = `"$NODE" node_modules/typescript/bin/tsc --noEmit`; build = `"$NODE" node_modules/vite/bin/vite.js build && "$NODE" scripts/icons.mjs && "$NODE" scripts/ocr-assets.mjs && "$NODE" scripts/cache.mjs`; e2e = `"$NODE" node_modules/@playwright/test/cli.js test [file]`.
- `pwsh` (PowerShell 7) is unavailable this session: the two `tests/office.test.mjs` cases fail environmentally with `spawnSync pwsh ENOENT`. Record this as a pre-existing environmental limitation, never as a code failure caused by this work. All other tests must pass with zero failures and zero skips.
- All catalog data in tests is invented synthetic fixture content. Do not enable any real manufacturer candidate. No production NFPA content. No web research in this feature.
- Missing facts never become zero; explicit sourced zero stays zero. A shortlist entry is never presented as final compatibility. One failed required group rejects the entire Apply and writes nothing. Cancel/close/Escape write nothing.
- DRY, YAGNI, TDD: every task is red-first, then minimal green, then focused verification, then commit. Keep CHANGELOG.md current in each task commit.
- Commit message prefixes: `test:`/`feat:`/`fix:`/`docs:` as in existing history. Push privately after each task checkpoint and confirm `git rev-parse HEAD origin/dev/0.6.0-incomplete` match.

## Existing code this plan relies on (verified against source)

- `src/engineeringActions.ts:48-106` `buildSelectionSnapshot`, `:149-254` `applyCatalogGroup`, `:348-387` `currentRunBasis` (latest-selection bleed), `:108-120` local `aliases`/`allowedPaths` (to be moved to `shared/equipment.ts` in Task 3).
- `shared/engineering.ts:47-81` `selectionContentSchema`; `:83-97` `runContextSchema` (flat `settings` record); `sealSnapshot`/`verifySnapshot`; `validateCalculationRun` fact-condition check lives in `server/engineering.ts:422-426`.
- `src/useProject.ts:160-194` `acceptPlacement` success-only pattern; `:120-159` `acceptUpgrade` candidate-before-success pattern (do not copy).
- `src/ui.tsx:62-79` `save()` intent plumbing; `server/api.ts:27-52` command schema, `:590-720` PUT save handler with origin/content-type/auth/lease/revision/409 guards.
- `shared/catalog.ts` `evaluateCompatibility`, `modelGate`, `assertionGate`, `compatibilityQuerySchema` (settings is a strict six-key object: `waveform`, `candela`, `tone`, `mode`, `sync`, `voltage`).
- `shared/electrical.ts` `calculate(project)`: supply used = `aux.used + worksheet.other + Σ(device.other + device.nacMa + device.slcMa)`; `sum()` returns `null` if any term is missing (so worksheet `other` must be explicit).
- `tests/fixtures/catalog.mjs` fixture builders; `tests/catalog-worksheet.spec.ts` browser seeding pattern (`POST /api/v1/catalog/packages/import` via `page.request.fetch` with `origin` header); `tests/signedIn.ts` synthetic admin session.

---

### Task 1: Equipment contracts, setting-group context, and synthetic fixtures

**Files:**
- Create: `shared/equipment.ts`
- Modify: `shared/engineering.ts:83-97` (add optional `settingGroups` to `runContextSchema`; add `selectionSettings` and `settingsContext` exports)
- Create: `tests/fixtures/equipment.mjs`, `tests/fixtures/equipment.d.mts`
- Test: `tests/equipment.test.mjs`

**Interfaces:**
- Consumes: `packagePinSchema`, `sha256Schema`, `EquipmentModel`, `CatalogPackage`, `SelectionContent`, `canonicalize` from existing shared modules.
- Produces:
  - `equipmentGroupSchema`, `equipmentCandidateSchema`, `equipmentIntentSchema`, types `EquipmentGroup`, `EquipmentCandidate`, `EquipmentIntent`
  - `fieldAliases: Record<string, string>`, `allowedTargetPaths: Record<'device' | 'worksheet' | 'route', Set<string>>`
  - `candidateDigest(candidate: EquipmentCandidate): Promise<string>`
  - `settingGroupSchema`, `SettingGroup`, `selectionSettings(selection: SelectionContent): Record<string, string>`, `settingsContext(selections: SelectionContent[]): { settings: Record<string, string>; settingGroups?: SettingGroup[] }` (from `shared/engineering.ts`)
  - Fixtures: `equipmentCatalog()` (panel TEST-P1, horn-strobes TEST-HS-A/TEST-HS-B/TEST-HS-P, SLC TEST-SLC-1, assertions), `equipmentProject()` (3 HS + 2 S devices, worksheet hours 24 / minutes 30 / factor 1.2 / battery 7 / aux 50 / other 0)

- [ ] **Step 1: Write the failing contract tests**

Create `tests/equipment.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  candidateDigest,
  equipmentCandidateSchema,
  equipmentIntentSchema,
} from '../shared/equipment.ts'
import { selectionSettings, settingsContext, sealSnapshot } from '../shared/engineering.ts'
import { runContextSchema } from '../shared/engineering.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'

test('equipment candidate and intent schemas enforce strict shapes', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const group = {
    id: 'group-hs-a',
    package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
    settings: {
      waveform: 'filtered-dc', candela: '15', tone: 'continuous',
      mode: 'audible-visual', sync: 'off', voltage: '24',
    },
    modules: [], endOfLineConditions: [],
    deviceIds: project.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id),
  }
  const candidate = {
    baseRevision: 1,
    panel: { package: group.package, modelId: 'test-panel-1', modelRevision: 1 },
    groups: [group],
  }
  assert.ok(equipmentCandidateSchema.safeParse(candidate).success)
  const intent = { baseRevision: 1, candidateDigest: await candidateDigest(candidate), candidate }
  assert.ok(equipmentIntentSchema.safeParse(intent).success)
  assert.ok(!equipmentCandidateSchema.safeParse({ ...candidate, extra: true }).success)
  assert.ok(!equipmentCandidateSchema.safeParse({ ...candidate, groups: [{ ...group, deviceIds: [] }] }).success)
  assert.ok(!equipmentIntentSchema.safeParse({ ...intent, candidateDigest: 'z'.repeat(64) }).success)
})

test('run contexts accept optional setting groups and historical runs still parse', () => {
  const base = {
    catalogPackages: [], rulePackages: [], selections: [], models: [], facts: [],
    sources: [], assertions: [], settings: {}, assignments: [], routes: [],
    calibration: [], codeProfile: null, operationVersions: ['continuous-capacity@1'],
  }
  assert.ok(runContextSchema.safeParse(base).success, 'legacy flat context remains valid')
  const grouped = {
    ...base,
    settingGroups: [{
      id: 'group-1', modelId: 'test-hs-a', modelRevision: 1,
      settings: { candela: '15' },
    }],
  }
  assert.ok(runContextSchema.safeParse(grouped).success)
  assert.ok(!runContextSchema.safeParse({
    ...base, settingGroups: [{ id: 'group-1', modelId: 'm', modelRevision: 1, settings: {}, unknown: 1 }],
  }).success)
})

test('settingsContext groups selections deterministically without latest-selection bleed', async () => {
  const catalog = await equipmentCatalog()
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const assertion = catalog.compatibility.find((a) => a.id === 'test-nac-hs-a')
  const make = async (selectionId, model, compat, conditions) => (await sealSnapshot({
    selectionId, package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    model, sources: catalog.sources, compatibility: compat,
    target: { kind: 'device', id: selectionId }, appliedFields: [],
    appliedAt: '2026-12-16T00:00:00.000Z', appliedBy: 'Fixture',
  })).content
  const hsA15 = await make('s1', { ...hsA, facts: hsA.facts.map((f) => ({ ...f, conditions })) }, [assertion], { candela: '15' })
  const hsA30 = await make('s2', { ...hsA, facts: hsA.facts.map((f) => ({ ...f, conditions })) }, [
    { ...assertion, settings: { ...assertion.settings, candela: '30' } },
  ], { candela: '30' })
  const single = settingsContext([hsA15])
  assert.deepEqual(single.settingGroups, undefined)
  assert.equal(single.settings.candela, '15')
  const multi = settingsContext([hsA15, hsA30])
  assert.deepEqual(multi.settings, {})
  assert.equal(multi.settingGroups.length, 2)
  assert.deepEqual(settingsContext([hsA30, hsA15]), multi, 'order-independent grouping')
  assert.deepEqual(settingsContext([]), { settings: {} })
})
```

- [ ] **Step 2: Write the failing fixture module**

Create `tests/fixtures/equipment.mjs`. All identifiers and values are invented synthetic test data. Values implement the owner-approved §12.2 fixture: panel base 120/180 mA with supply limit 2000 mA and auxiliary limit 500 mA; horn-strobe group of 3 at 10 mA standby / 70 mA alarm / 70 mA NAC; SLC group of 2 at 2 mA standby / 2 mA alarm / 2 mA SLC / 1 address; explicit sourced zeros for aux/other.

```js
import { contentDigest } from '../../shared/canonical.ts'

const doc = (overrides = {}) => ({
  id: 'test-doc', packageId: 'test.equipment', publisher: 'Synthetic Publisher',
  title: 'Synthetic Equipment Ratings', documentNumber: 'TEST-DOC', revision: 'A',
  publishedAt: null, effectiveAt: null, ecn: null,
  landingUrl: 'https://example.invalid/equipment', downloadUrl: null, region: 'Test',
  applicability: ['Synthetic test panel and devices'],
  originalSha256: 'd'.repeat(64), mediaType: 'application/pdf', byteCount: 100,
  attachmentId: null, retrievedAt: '2026-12-16T00:00:00.000Z',
  retrievalMethod: 'synthetic-fixture', lawfulCacheBasis: 'Synthetic test data only',
  currentnessCheckedAt: '2026-12-16', currentness: 'current',
  verification: 'source-checked', reviewer: 'Reviewer A', reviewReference: 'Synthetic review 1',
  ...overrides,
})

const locator = { pageLabel: '1', pdfPageIndex: 1, section: null, table: 'Ratings', figure: null, row: null, column: null, note: null }

const fact = (subjectId, id, fieldPath, value, unit, conditions, sourceDigest, overrides = {}) => ({
  id, revision: 1, subjectId, fieldPath, value, unit, conditions,
  source: { documentId: 'test-doc', revision: 'A', digest: sourceDigest },
  locator, excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [],
  extraction: 'manual-transcription', verification: 'source-checked',
  verifier: 'Reviewer A', verifiedAt: '2026-12-16T00:00:00.000Z',
  reviewNote: 'Compared synthetic row', supersedes: null, supersededBy: null,
  ...overrides,
})

const model = (id, modelName, deviceClass, facts, overrides = {}) => ({
  id, revision: 1, manufacturer: 'Synthetic', family: 'Test Family', model: modelName,
  deviceClass, lifecycle: 'unknown', region: 'Test',
  hardwareRevisions: [], firmwareRevisions: [], manualRevisions: ['TEST-DOC A'],
  listingFactIds: [], factIds: facts.map((f) => f.id), facts,
  customOrigin: null, verification: 'source-checked', ...overrides,
})

const six = { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' }

export async function equipmentCatalog() {
  const source = doc()
  const sd = await contentDigest(source)
  const panel = model('test-panel-1', 'TEST-P1', 'panel', [
    fact('test-panel-1', 'p-standby', 'standbyCurrent', '120', 'mA', {}, sd),
    fact('test-panel-1', 'p-alarm', 'alarmCurrent', '180', 'mA', {}, sd),
    fact('test-panel-1', 'p-supply', 'supplyLimit', '2000', 'mA', {}, sd),
    fact('test-panel-1', 'p-aux', 'auxLimit', '500', 'mA', {}, sd),
  ])
  const hsA = model('test-hs-a', 'TEST-HS-A', 'notification-appliance', [
    fact('test-hs-a', 'a-standby', 'standbyCurrent', '10', 'mA', {}, sd),
    fact('test-hs-a', 'a-alarm', 'alarmCurrent', '70', 'mA', six, sd),
    fact('test-hs-a', 'a-nac', 'nacCurrent', '70', 'mA', six, sd),
    fact('test-hs-a', 'a-slc', 'slcCurrent', '0', 'mA', {}, sd),
    fact('test-hs-a', 'a-aux', 'auxiliaryCurrent', '0', 'mA', {}, sd),
    fact('test-hs-a', 'a-other', 'otherCurrent', '0', 'mA', {}, sd),
  ])
  const hsB = model('test-hs-b', 'TEST-HS-B', 'notification-appliance', [
    fact('test-hs-b', 'b-standby', 'standbyCurrent', '12', 'mA', {}, sd),
    fact('test-hs-b', 'b-nac', 'nacCurrent', '95', 'mA', six, sd),
  ])
  // Partial-facts model: only standby is documented; every other supported field stays unavailable.
  const hsP = model('test-hs-p', 'TEST-HS-P', 'notification-appliance', [
    fact('test-hs-p', 'p2-standby', 'standbyCurrent', '9', 'mA', {}, sd),
  ])
  const slc = model('test-slc-1', 'TEST-SLC-1', 'initiating-device', [
    fact('test-slc-1', 's-standby', 'standbyCurrent', '2', 'mA', {}, sd),
    fact('test-slc-1', 's-alarm', 'alarmCurrent', '2', 'mA', {}, sd),
    fact('test-slc-1', 's-slc', 'slcCurrent', '2', 'mA', {}, sd),
    fact('test-slc-1', 's-addr', 'addresses', '1', 'count', {}, sd),
    fact('test-slc-1', 's-nac', 'nacCurrent', '0', 'mA', {}, sd),
    fact('test-slc-1', 's-aux', 'auxiliaryCurrent', '0', 'mA', {}, sd),
    fact('test-slc-1', 's-other', 'otherCurrent', '0', 'mA', {}, sd),
  ])
  const pair = (id, appliance, revision, extras = {}) => ({
    id, revision: 1, circuitType: extras.circuitType ?? 'NAC', settings: { ...six },
    prohibition: extras.prohibition ?? false,
    participants: [
      { role: 'panel', manufacturer: 'Synthetic', model: 'TEST-P1', modelRevision: 1 },
      { role: 'appliance', manufacturer: 'Synthetic', model: appliance, modelRevision: 1 },
    ],
    requiredModules: [], endOfLineConditions: [],
    countLimit: extras.countLimit ?? 8,
    currentLimit: extras.currentLimit ?? { value: '1000', unit: 'mA' },
    factIds: extras.factIds ?? ['a-alarm'],
    verification: 'source-checked', conflicts: [],
  })
  const compatibility = [
    pair('test-nac-hs-a', 'TEST-HS-A', 1, { factIds: ['a-nac'] }),
    pair('test-nac-hs-b-prohibited', 'TEST-HS-B', 1, { prohibition: true, factIds: ['b-nac'] }),
    pair('test-slc-slc-1', 'TEST-SLC-1', 1, {
      circuitType: 'SLC', countLimit: 16, currentLimit: { value: '500', unit: 'mA' }, factIds: ['s-slc'],
    }),
  ]
  const withoutDigest = {
    kind: 'catalog', id: 'test.equipment', revision: 1,
    sources: [source], models: [panel, hsA, hsB, hsP, slc], compatibility,
    createdAt: '2026-12-16T00:00:00.000Z', createdBy: 'Fixture',
    reason: 'Synthetic equipment fixture', rollbackOf: null,
  }
  return { ...withoutDigest, digest: await contentDigest(withoutDigest) }
}

export function equipmentProject() {
  const device = (kind, label, x) => ({
    id: crypto.randomUUID(), kind, label, at: { x, y: 10 }, angle: 0, locked: false,
  })
  return {
    id: crypto.randomUUID(), schema: 1, name: 'Equipment fixture', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{
      id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1100, height: 680,
      scale: null,
      devices: [
        device('HS', 'HS-01', 10), device('HS', 'HS-02', 20), device('HS', 'HS-03', 30),
        device('S', 'S-01', 40), device('S', 'S-02', 50),
      ],
      routes: [],
    }],
    worksheet: { hours: 24, minutes: 30, factor: 1.2, battery: 7, aux: 50, other: 0 },
  }
}
```

Create `tests/fixtures/equipment.d.mts` (mirror of `catalog.d.mts` style):

```ts
import type { CatalogPackage } from '../../shared/catalog.ts'
import type { Project } from '../../shared/design.ts'

export function equipmentCatalog(): Promise<CatalogPackage>
export function equipmentProject(): Project
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: FAIL with `Cannot find module '../shared/equipment.ts'` and `Cannot find package './fixtures/equipment.mjs'` resolution errors.

- [ ] **Step 4: Implement `shared/engineering.ts` additions**

In `shared/engineering.ts` after `settingValueSchema` (line 37) add:

```ts
export const settingGroupSchema = z.strictObject({
  id: requiredText(160),
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  settings: z.record(z.string(), settingValueSchema),
})
export type SettingGroup = z.infer<typeof settingGroupSchema>
```

In `runContextSchema` add one optional field (keeps historical runs valid):

```ts
  settingGroups: z.array(settingGroupSchema).optional(),
```

At the end of `shared/engineering.ts` add (import `canonicalize` from `./canonical.ts` alongside the existing `contentDigest` import):

```ts
export function selectionSettings(selection: SelectionContent): Record<string, string> {
  const settings: Record<string, string> = { ...(selection.compatibility.at(-1)?.settings ?? {}) }
  for (const fact of selection.model.facts) Object.assign(settings, fact.conditions ?? {})
  return settings
}

export function settingsContext(selections: SelectionContent[]): {
  settings: Record<string, string>
  settingGroups?: SettingGroup[]
} {
  const groups = new Map<string, { modelId: string; modelRevision: number; settings: Record<string, string> }>()
  for (const selection of selections) {
    const settings = selectionSettings(selection)
    const key = canonicalize({ modelId: selection.model.id, modelRevision: selection.model.revision, settings })
    if (!groups.has(key)) {
      groups.set(key, { modelId: selection.model.id, modelRevision: selection.model.revision, settings })
    }
  }
  const ordered = [...groups.values()].sort((a, b) => {
    const left = canonicalize(a)
    const right = canonicalize(b)
    return left < right ? -1 : left > right ? 1 : 0
  })
  if (ordered.length <= 1) return { settings: ordered[0]?.settings ?? {} }
  return {
    settings: {},
    settingGroups: ordered.map((group, index) => ({ id: `group-${index + 1}`, ...group })),
  }
}
```

- [ ] **Step 5: Implement `shared/equipment.ts` contracts**

Create `shared/equipment.ts`:

```ts
import { z } from 'zod'
import { packagePinSchema, sha256Schema } from './catalog.ts'
import { contentDigest } from './canonical.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

export const fieldAliases: Record<string, string> = {
  nacCurrent: 'nacMa',
  slcCurrent: 'slcMa',
  standbyCurrent: 'standby',
  alarmCurrent: 'alarm',
  auxiliaryCurrent: 'aux',
  otherCurrent: 'other',
}

export const allowedTargetPaths: Record<'device' | 'worksheet' | 'route', Set<string>> = {
  device: new Set(['standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses']),
  worksheet: new Set(['standby', 'alarm', 'aux', 'other', 'hours', 'minutes', 'factor', 'battery', 'charger', 'supplyLimit', 'auxLimit']),
  route: new Set(['ampacity', 'limit', 'extra', 'ohms', 'volts', 'minimum', 'addresses']),
}

export const equipmentGroupSchema = z.strictObject({
  id: requiredText(160),
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  intendedUse: requiredText(80),
  settings: z.record(z.string(), requiredText(80)),
  modules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  deviceIds: z.array(z.uuid()).min(1).max(1000),
})
export type EquipmentGroup = z.infer<typeof equipmentGroupSchema>

export const equipmentCandidateSchema = z.strictObject({
  baseRevision: z.int().positive(),
  panel: z.strictObject({
    package: packagePinSchema,
    modelId: requiredText(160),
    modelRevision: z.int().positive(),
  }).nullable(),
  groups: z.array(equipmentGroupSchema).max(100),
})
export type EquipmentCandidate = z.infer<typeof equipmentCandidateSchema>

export const equipmentIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: equipmentCandidateSchema,
})
export type EquipmentIntent = z.infer<typeof equipmentIntentSchema>

export async function candidateDigest(candidate: EquipmentCandidate): Promise<string> {
  return contentDigest(equipmentCandidateSchema.parse(candidate))
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: pass 3/3.

- [ ] **Step 7: Type check, regression, commit**

Run: `"$NODE" node_modules/typescript/bin/tsc --noEmit` then `"$NODE" --test tests/*.test.mjs`
Expected: type check passes; all Node tests pass except the 2 pre-existing `spawnSync pwsh ENOENT` environmental failures in `tests/office.test.mjs` (198 + 3 new = 201 pass, 2 environmental fail).

```bash
git add shared/equipment.ts shared/engineering.ts tests/equipment.test.mjs tests/fixtures/equipment.mjs tests/fixtures/equipment.d.mts CHANGELOG.md
git commit -m "feat: add equipment candidate contracts and setting-group run context"
```

---

### Task 2: Shortlist, setting choices, and condition-resolved fact mapping

**Files:**
- Modify: `shared/equipment.ts`
- Test: `tests/equipment.test.mjs`

**Interfaces:**
- Consumes: Task 1 contracts; `evaluateCompatibility`, `modelGate`, `assertionGate`, `CatalogPackage`, `EquipmentModel`, `Fact`, `CompatibilityAssertion` from `shared/catalog.ts`.
- Produces:
  - `panelOptions(packages: CatalogPackage[]): { package: CatalogPackage; model: EquipmentModel }[]`
  - `shortlistModels(pkg: CatalogPackage, panel: EquipmentModel, intendedUse: string): { model: EquipmentModel; assertions: CompatibilityAssertion[] }[]`
  - `settingChoices(pkg: CatalogPackage, panel: EquipmentModel, model: EquipmentModel, intendedUse: string): Record<string, string[]>`
  - `resolveModelFacts(model: EquipmentModel, settings: Record<string, string>, targetKind: 'device' | 'worksheet'): { fact: Fact; path: string }[]`
  - `evaluateGroup(pkg: CatalogPackage, panel: EquipmentModel, group: EquipmentGroup): { state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'; assertionIds: string[]; mappings: { fact: Fact; path: string }[] }`

- [ ] **Step 1: Write the failing tests**

Append to `tests/equipment.test.mjs`:

```js
import {
  panelOptions, shortlistModels, settingChoices, resolveModelFacts, evaluateGroup,
} from '../shared/equipment.ts'

test('panel options and shortlists come only from installed packages', async () => {
  const catalog = await equipmentCatalog()
  const panels = panelOptions([catalog])
  assert.equal(panels.length, 1)
  assert.equal(panels[0].model.id, 'test-panel-1')
  const nac = shortlistModels(catalog, panels[0].model, 'NAC')
  assert.deepEqual(nac.map((r) => r.model.id).sort(), ['test-hs-a', 'test-hs-b', 'test-hs-p'])
  const slc = shortlistModels(catalog, panels[0].model, 'SLC')
  assert.deepEqual(slc.map((r) => r.model.id), ['test-slc-1'])
  assert.deepEqual(shortlistModels(catalog, panels[0].model, 'IDC'), [])
})

test('setting choices are documented catalog values only', async () => {
  const catalog = await equipmentCatalog()
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const choices = settingChoices(catalog, panel, hsA, 'NAC')
  assert.deepEqual(Object.keys(choices).sort(), ['candela', 'mode', 'sync', 'tone', 'voltage', 'waveform'])
  assert.deepEqual(choices.candela, ['15'])
})

test('fact resolution honors setting conditions, aliases, zeros and partial facts', async () => {
  const catalog = await equipmentCatalog()
  const hsA = catalog.models.find((m) => m.id === 'test-hs-a')
  const mapped = resolveModelFacts(hsA, {
    waveform: 'filtered-dc', candela: '15', tone: 'continuous',
    mode: 'audible-visual', sync: 'off', voltage: '24',
  }, 'device')
  const byPath = Object.fromEntries(mapped.map((m) => [m.path, m.fact.value]))
  assert.deepEqual(byPath, { standby: '10', alarm: '70', nacMa: '70', slcMa: '0', aux: '0', other: '0' })
  const wrongSetting = resolveModelFacts(hsA, {
    waveform: 'filtered-dc', candela: '30', tone: 'continuous',
    mode: 'audible-visual', sync: 'off', voltage: '24',
  }, 'device')
  assert.deepEqual(Object.fromEntries(wrongSetting.map((m) => [m.path, m.fact.value])), {
    standby: '10', slcMa: '0', aux: '0', other: '0',
  }, 'conditioned facts never apply to another setting')
  const hsP = catalog.models.find((m) => m.id === 'test-hs-p')
  assert.deepEqual(resolveModelFacts(hsP, {}, 'device').map((m) => m.path), ['standby'])
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  assert.deepEqual(
    Object.fromEntries(resolveModelFacts(panel, {}, 'worksheet').map((m) => [m.path, m.fact.value])),
    { standby: '120', alarm: '180', supplyLimit: '2000', auxLimit: '500' },
  )
})

test('final group evaluation distinguishes compatible, prohibited and unknown', async () => {
  const catalog = await equipmentCatalog()
  const panel = catalog.models.find((m) => m.id === 'test-panel-1')
  const project = equipmentProject()
  const hsIds = project.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id)
  const group = {
    id: 'g1', package: { packageId: catalog.id, revision: 1, digest: catalog.digest },
    modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
    settings: {
      waveform: 'filtered-dc', candela: '15', tone: 'continuous',
      mode: 'audible-visual', sync: 'off', voltage: '24',
    },
    modules: [], endOfLineConditions: [], deviceIds: hsIds,
  }
  const ok = evaluateGroup(catalog, panel, group)
  assert.equal(ok.state, 'compatible')
  assert.deepEqual(ok.assertionIds, ['test-nac-hs-a'])
  const prohibited = evaluateGroup(catalog, panel, { ...group, modelId: 'test-hs-b' })
  assert.equal(prohibited.state, 'prohibited')
  const overCount = evaluateGroup(catalog, panel, {
    ...group, deviceIds: [...hsIds, ...hsIds, ...hsIds],
  })
  assert.equal(overCount.state, 'prohibited', 'count above the documented limit fails final validation')
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: FAIL with `panelOptions is not a function` / module export errors.

- [ ] **Step 3: Implement the functions**

Append to `shared/equipment.ts` (add imports: `evaluateCompatibility`, `modelGate`, types `CatalogPackage`, `CompatibilityAssertion`, `EquipmentModel`, `Fact` from `./catalog.ts`):

```ts
const checkedFact = (fact: Fact) =>
  ['source-checked', 'engineering-reviewed'].includes(fact.verification)

export function panelOptions(packages: CatalogPackage[]): { package: CatalogPackage; model: EquipmentModel }[] {
  const result: { package: CatalogPackage; model: EquipmentModel }[] = []
  for (const pkg of packages) {
    for (const model of pkg.models) {
      if (model.deviceClass !== 'panel') continue
      if (modelGate(model, model.facts.filter(checkedFact).map((fact) => fact.id)) >= 2) {
        result.push({ package: pkg, model })
      }
    }
  }
  return result
}

export function shortlistModels(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  intendedUse: string,
): { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] {
  const result: { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] = []
  for (const model of pkg.models) {
    if (model.deviceClass === 'panel' || model.id === panel.id) continue
    const assertions = pkg.compatibility.filter((assertion) =>
      assertion.circuitType === intendedUse &&
      assertion.participants.some((participant) =>
        participant.role === 'panel' && participant.manufacturer === panel.manufacturer &&
        participant.model === panel.model && participant.modelRevision === panel.revision) &&
      assertion.participants.some((participant) =>
        participant.role !== 'panel' && participant.manufacturer === model.manufacturer &&
        participant.model === model.model && participant.modelRevision === model.revision))
    if (assertions.length) result.push({ model, assertions })
  }
  return result
}

export function settingChoices(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  model: EquipmentModel,
  intendedUse: string,
): Record<string, string[]> {
  const choices = new Map<string, Set<string>>()
  const add = (key: string, value: string) => {
    const set = choices.get(key) ?? new Set<string>()
    set.add(value)
    choices.set(key, set)
  }
  const entry = shortlistModels(pkg, panel, intendedUse).find((candidate) => candidate.model.id === model.id)
  for (const assertion of entry?.assertions ?? []) {
    for (const [key, value] of Object.entries(assertion.settings)) add(key, value)
  }
  for (const fact of model.facts) {
    for (const [key, value] of Object.entries(fact.conditions ?? {})) add(key, value)
  }
  return Object.fromEntries([...choices.entries()].map(([key, set]) => [key, [...set].sort()]))
}

export function resolveModelFacts(
  model: EquipmentModel,
  settings: Record<string, string>,
  targetKind: 'device' | 'worksheet',
): { fact: Fact; path: string }[] {
  const seen = new Map<string, { fact: Fact; path: string }>()
  for (const fact of model.facts) {
    if (!checkedFact(fact)) continue
    if (!Object.entries(fact.conditions ?? {}).every(([key, value]) => settings[key] === value)) continue
    const path = fieldAliases[fact.fieldPath] ?? fact.fieldPath
    if (!allowedTargetPaths[targetKind].has(path)) continue
    if (seen.has(path)) throw Error(`Duplicate catalog mapping for ${path}`)
    seen.set(path, { fact, path })
  }
  return [...seen.values()]
}

export function evaluateGroup(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  group: EquipmentGroup,
): {
  state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'
  assertionIds: string[]
  mappings: { fact: Fact; path: string }[]
} {
  const model = pkg.models.find((candidate) =>
    candidate.id === group.modelId && candidate.revision === group.modelRevision)
  if (!model) return { state: 'unknown', assertionIds: [], mappings: [] }
  const mappings = resolveModelFacts(model, group.settings, 'device')
  const currentFact = mappings.find((mapping) =>
    mapping.path === (group.intendedUse === 'SLC' ? 'slcMa' : 'nacMa'))
  const result = evaluateCompatibility(pkg.compatibility, {
    circuitType: group.intendedUse,
    settings: group.settings as CompatibilityQuery['settings'],
    participants: [
      { role: 'panel', manufacturer: panel.manufacturer, model: panel.model, modelRevision: panel.revision },
      { role: 'appliance', manufacturer: model.manufacturer, model: model.model, modelRevision: model.revision },
    ],
    modules: group.modules,
    endOfLineConditions: group.endOfLineConditions,
    count: group.deviceIds.length,
    current: currentFact?.fact.value && currentFact.fact.unit
      ? { value: currentFact.fact.value, unit: currentFact.fact.unit }
      : null,
  })
  return { state: result.state, assertionIds: result.assertionIds, mappings }
}
```

(Also import `type CompatibilityQuery` from `./catalog.ts`.)

- [ ] **Step 4: Run tests to verify they pass**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: pass 7/7.

- [ ] **Step 5: Type check, regression, commit**

Run: `"$NODE" node_modules/typescript/bin/tsc --noEmit` and `"$NODE" --test tests/catalog.test.mjs tests/compatibility.test.mjs tests/equipment.test.mjs`
Expected: all pass.

```bash
git add shared/equipment.ts tests/equipment.test.mjs CHANGELOG.md
git commit -m "feat: add catalog shortlist, setting choices and group evaluation"
```

---

### Task 3: Deterministic candidate application with independent arithmetic fixtures

**Files:**
- Modify: `shared/equipment.ts`
- Modify: `src/engineeringActions.ts:108-120` (delete local `aliases`/`allowedPaths`; import `fieldAliases`/`allowedTargetPaths` from `../shared/equipment.ts` and bind `const aliases = fieldAliases`, `const allowedPaths = allowedTargetPaths`)
- Test: `tests/equipment.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–2; `sealSnapshot`, `selectionContentSchema`, `SelectionContent`, `SnapshotEnvelope` from `shared/engineering.ts`; `projectSchema`, `Device`, `Project` from `shared/design.ts`; `calculate` from `shared/electrical.ts`.
- Produces:
  - `applyEquipmentCandidate(input: { project: Project; candidate: EquipmentCandidate; packages: CatalogPackage[]; actor: string }): Promise<{ project: Project; selections: SnapshotEnvelope<SelectionContent>[] }>`
  - `previewEquipment(result: Project): ReturnType<typeof calculate>` (thin wrapper so the UI never recomputes ad hoc)
  - Behavior contract: throws on unknown device ID, duplicate device membership, empty group, failed group evaluation, missing package/model, duplicate field mapping; never mutates the input project; missing optional facts leave existing device values untouched.

- [ ] **Step 1: Write the failing arithmetic and validation tests**

Append to `tests/equipment.test.mjs`:

```js
import { applyEquipmentCandidate, previewEquipment } from '../shared/equipment.ts'

const pin = (catalog) => ({ packageId: catalog.id, revision: 1, digest: catalog.digest })
const six = {
  waveform: 'filtered-dc', candela: '15', tone: 'continuous',
  mode: 'audible-visual', sync: 'off', voltage: '24',
}

async function candidate(catalog, project, { dropHs = false, modelId = 'test-hs-a' } = {}) {
  const devices = project.floors[0].devices
  const hs = devices.filter((d) => d.kind === 'HS').map((d) => d.id)
  const slc = devices.filter((d) => d.kind === 'S').map((d) => d.id)
  return {
    baseRevision: 1,
    panel: { package: pin(catalog), modelId: 'test-panel-1', modelRevision: 1 },
    groups: [
      {
        id: 'group-hs', package: pin(catalog), modelId, modelRevision: 1, intendedUse: 'NAC',
        settings: { ...six }, modules: [], endOfLineConditions: [],
        deviceIds: dropHs ? hs.slice(1) : hs,
      },
      {
        id: 'group-slc', package: pin(catalog), modelId: 'test-slc-1', modelRevision: 1,
        intendedUse: 'SLC', settings: { ...six }, modules: [], endOfLineConditions: [],
        deviceIds: slc,
      },
    ],
  }
}

test('candidate application matches the independently derived fixture arithmetic', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const result = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const out = previewEquipment(result.project)
  // Independent reference values from the approved specification §12.2.
  assert.equal(out.standby, 154)
  assert.equal(out.alarm, 394)
  assert.equal(out.raw, 3.893)
  assert.equal(out.adjusted, 4.6716)
  assert.equal(out.required, 5.13876)
  assert.equal(out.batteryRemaining, 1.86124)
  assert.equal(out.aux.used, 50)
  assert.equal(out.aux.remaining, 400)
  assert.equal(out.supply.used, 264)
  assert.equal(out.supply.remaining, 1536)
  // One sealed selection per affected device plus one panel worksheet selection.
  assert.equal(result.selections.length, 6)
  const targets = result.selections.map((s) => `${s.content.target.kind}:${s.content.target.id}`)
  assert.equal(new Set(targets).size, 6)
  const hs = result.project.floors[0].devices[0]
  assert.deepEqual(
    (({ standby, alarm, nacMa, slcMa, aux, other }) => ({ standby, alarm, nacMa, slcMa, aux, other }))(hs.load),
    { standby: 10, alarm: 70, nacMa: 70, slcMa: 0, aux: 0, other: 0 },
  )
  assert.match(hs.load.source, /TEST-HS-A rev 1 · TEST-DOC A/)
  assert.equal(result.project.worksheet.standby, 120)
  assert.equal(result.project.worksheet.supplyLimit, 2000)
  assert.equal(result.project.worksheet.aux, 50, 'existing manual auxiliary base load retained')
  // Previous-value evidence.
  const deviceSelection = result.selections.find((s) => s.content.target.id === hs.id)
  assert.equal(deviceSelection.content.appliedFields.length, 6)
  assert.equal(deviceSelection.content.appliedFields[0].previousValue, null)
  // The input project is never mutated.
  assert.equal(project.worksheet.standby, undefined)
  assert.equal(project.floors[0].devices[0].load, undefined)
})

test('deselecting one horn-strobe matches the independent deselection arithmetic', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const result = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project, { dropHs: true }), packages: [catalog], actor: 'admin',
  })
  const out = previewEquipment(result.project)
  assert.equal(out.standby, 144)
  assert.equal(out.alarm, 324)
  assert.equal(out.raw, 3.618)
  assert.equal(out.required, 4.77576)
  assert.equal(out.batteryRemaining, 2.22424)
  assert.equal(out.supply.used, 194)
  assert.equal(out.supply.remaining, 1606)
  assert.equal(result.selections.length, 5)
  assert.equal(result.project.floors[0].devices[0].load, undefined, 'deselected device untouched')
})

test('failed required group validation rejects the whole candidate and writes nothing', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const prohibited = await candidate(catalog, project, { modelId: 'test-hs-b' })
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: prohibited, packages: [catalog], actor: 'admin' }),
    /compatible|prohibited/i,
  )
  const c = await candidate(catalog, project)
  const duplicated = { ...c, groups: [c.groups[0], { ...c.groups[1], deviceIds: [c.groups[0].deviceIds[0]] }] }
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: duplicated, packages: [catalog], actor: 'admin' }),
    /one group|already/i,
  )
  const missing = { ...c, groups: [{ ...c.groups[0], deviceIds: [crypto.randomUUID()] }] }
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: missing, packages: [catalog], actor: 'admin' }),
    /not found|unknown/i,
  )
  await assert.rejects(
    applyEquipmentCandidate({ project, candidate: c, packages: [], actor: 'admin' }),
    /package|unavailable/i,
  )
  assert.equal(project.engineering, undefined)
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: FAIL with `applyEquipmentCandidate is not a function`.

- [ ] **Step 3: Implement `applyEquipmentCandidate` and `previewEquipment`**

Append to `shared/equipment.ts` (add imports: `selectionContentSchema`, `sealSnapshot`, types `SelectionContent`, `SnapshotEnvelope` from `./engineering.ts`; `projectSchema`, types `Device`, `Project` from `./design.ts`; `calculate` from `./electrical.ts`; `contentDigest` already imported):

```ts
function sourceLabel(
  pkg: CatalogPackage,
  model: EquipmentModel,
  fact: Fact,
): string {
  const source = pkg.sources.find((candidate) =>
    candidate.id === fact.source?.documentId && candidate.revision === fact.source.revision)
  if (!source || !fact.locator) throw Error('Selected fact source is unavailable')
  const pinpoint = Object.entries(fact.locator)
    .filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`).join(';')
  return `${model.manufacturer} ${model.model} rev ${model.revision} · ${source.documentNumber} ${source.revision} · ${pinpoint}`
}

async function exactPackage(packages: CatalogPackage[], pin: EquipmentGroup['package']): Promise<CatalogPackage> {
  const pkg = packages.find((candidate) => candidate.id === pin.packageId && candidate.revision === pin.revision)
  if (!pkg) throw Error('Exact catalog package is unavailable')
  const parsed = catalogPackageSchema.parse(pkg)
  const { digest, ...withoutDigest } = parsed
  if (await contentDigest(withoutDigest) !== parsed.digest) {
    throw Error('Catalog package digest does not match its content')
  }
  if (parsed.digest !== pin.digest) throw Error('Catalog package pin does not match the installed package')
  return parsed
}

function exactModel(pkg: CatalogPackage, modelId: string, modelRevision: number): EquipmentModel {
  const model = pkg.models.find((candidate) => candidate.id === modelId && candidate.revision === modelRevision)
  if (!model) throw Error('Selected model revision was not found')
  if (modelGate(model, model.facts.filter(checkedFact).map((fact) => fact.id)) < 2) {
    throw Error('The selected model does not meet the G2 source gate')
  }
  return model
}

async function buildTargetSelection(input: {
  pkg: CatalogPackage
  model: EquipmentModel
  compatibilityIds: string[]
  target: SelectionContent['target']
  mappings: { fact: Fact; path: string }[]
  current: Record<string, unknown> | undefined
  actor: string
}): Promise<{ selection: SnapshotEnvelope<SelectionContent>; values: Record<string, unknown> }> {
  const compatibility = input.pkg.compatibility.filter((assertion) =>
    input.compatibilityIds.includes(assertion.id))
  const nextValues: Record<string, unknown> = { ...input.current }
  const appliedFields: SelectionContent['appliedFields'] = []
  const paths = new Set<string>()
  let source: string | undefined
  for (const { fact, path } of input.mappings) {
    if (paths.has(path)) throw Error('A field can only be applied once per target')
    paths.add(path)
    const previous = input.current?.[path]
    appliedFields.push({
      path,
      factId: fact.id,
      previousValue: previous === undefined || previous === null ? null : String(previous),
      previousSource: (input.current as { source?: string } | undefined)?.source ?? null,
    })
    nextValues[path] = new Decimal(fact.value!).toNumber()
    source = sourceLabel(input.pkg, input.model, fact)
  }
  if (source !== undefined) nextValues.source = source
  const selection = await sealSnapshot(selectionContentSchema.parse({
    selectionId: crypto.randomUUID(),
    package: { packageId: input.pkg.id, revision: input.pkg.revision, digest: input.pkg.digest },
    model: input.model,
    sources: input.pkg.sources.filter((source) => input.model.facts.some((fact) =>
      fact.source?.documentId === source.id && fact.source.revision === source.revision)),
    compatibility,
    target: input.target,
    appliedFields,
    appliedAt: new Date().toISOString(),
    appliedBy: input.actor,
  }))
  return { selection, values: nextValues }
}

export async function applyEquipmentCandidate(input: {
  project: Project
  candidate: EquipmentCandidate
  packages: CatalogPackage[]
  actor: string
}): Promise<{ project: Project; selections: SnapshotEnvelope<SelectionContent>[] }> {
  const candidate = equipmentCandidateSchema.parse(input.candidate)
  const project = projectSchema.parse(input.project)
  const devices = new Map(project.floors.flatMap((floor) => floor.devices.map((device) => [device.id, device])))
  const membership = new Set<string>()
  for (const group of candidate.groups) {
    for (const id of group.deviceIds) {
      if (!devices.has(id)) throw Error(`Selected device ${id} was not found in the project`)
      if (membership.has(id)) throw Error(`Device ${id} already belongs to one group in this action`)
      membership.add(id)
    }
  }

  const selections: SnapshotEnvelope<SelectionContent>[] = []
  const loads = new Map<string, Record<string, unknown>>()
  let worksheet = project.worksheet ? { ...project.worksheet } as Record<string, unknown> : undefined

  const panelModelByPin = new Map<string, EquipmentModel>()
  if (candidate.panel) {
    const pkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = exactModel(pkg, candidate.panel.modelId, candidate.panel.modelRevision)
    panelModelByPin.set(`${pkg.id}:${pkg.revision}`, panel)
    const mappings = resolveModelFacts(panel, {}, 'worksheet')
    const built = await buildTargetSelection({
      pkg, model: panel, compatibilityIds: [], target: { kind: 'worksheet', id: project.id },
      mappings, current: worksheet, actor: input.actor,
    })
    selections.push(built.selection)
    worksheet = built.values
  }

  for (const group of candidate.groups) {
    const pkg = await exactPackage(input.packages, group.package)
    if (!candidate.panel) throw Error('Device groups require a selected exact panel')
    const panelPkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = panelModelByPin.get(`${panelPkg.id}:${panelPkg.revision}`)!
    const model = exactModel(pkg, group.modelId, group.modelRevision)
    const evaluation = evaluateGroup(pkg, panel, group)
    if (evaluation.state !== 'compatible' || !evaluation.assertionIds.length) {
      throw Error(`Group ${group.id} failed final compatibility validation (${evaluation.state})`)
    }
    for (const id of group.deviceIds) {
      const device = devices.get(id)!
      const built = await buildTargetSelection({
        pkg, model, compatibilityIds: evaluation.assertionIds,
        target: { kind: 'device', id }, mappings: evaluation.mappings,
        current: device.load as Record<string, unknown> | undefined, actor: input.actor,
      })
      selections.push(built.selection)
      loads.set(id, built.values)
    }
  }

  const next: Project = {
    ...project,
    worksheet: worksheet as Project['worksheet'],
    floors: project.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((device) =>
        loads.has(device.id) ? { ...device, load: loads.get(device.id) as Device['load'] } : device),
    })),
  }
  const existing = project.engineering as Engineering | undefined
  const engineering: Engineering = existing ?? {
    catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
  }
  const pins = [...engineering.catalogPackages]
  for (const selection of selections) {
    if (!pins.some((pin) => pin.packageId === selection.content.package.packageId)) {
      pins.push(selection.content.package)
    }
    const pinned = pins.find((pin) => pin.packageId === selection.content.package.packageId)!
    if (await contentDigest(pinned) !== await contentDigest(selection.content.package)) {
      throw Error('The project already pins a different revision of this catalog package')
    }
  }
  return {
    project: projectSchema.parse({
      ...next,
      engineering: { ...engineering, catalogPackages: pins, selections: [...engineering.selections, ...selections] },
    }),
    selections,
  }
}

export function previewEquipment(project: Project): ReturnType<typeof calculate> {
  return calculate(project)
}
```

(Additional imports needed at top of `shared/equipment.ts`: `catalogPackageSchema`, `modelGate`; `Decimal` from `decimal.js`; type `Engineering` from `./engineering.ts`.)

- [ ] **Step 4: Refactor `src/engineeringActions.ts` to share the mapping tables**

Replace lines 108-120 of `src/engineeringActions.ts` (the local `aliases` and `allowedPaths` definitions) with:

```ts
import { fieldAliases, allowedTargetPaths } from '../shared/equipment.ts'
const aliases = fieldAliases
const allowedPaths = allowedTargetPaths
```

(Merge the import into the existing import block at the top of the file; keep all other behavior identical.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs tests/engineering.test.mjs`
Expected: all pass (equipment 10/10, existing engineering suites unchanged).

- [ ] **Step 6: Type check, full Node regression, commit**

Run: `"$NODE" node_modules/typescript/bin/tsc --noEmit` and `"$NODE" --test tests/*.test.mjs`
Expected: type check passes; Node tests pass except the 2 environmental `pwsh` failures.

```bash
git add shared/equipment.ts src/engineeringActions.ts tests/equipment.test.mjs CHANGELOG.md
git commit -m "feat: apply equipment candidates deterministically with sealed per-target selections"
```

---

### Task 4: Multi-group run context and group-aware staleness

**Files:**
- Modify: `shared/equipment.ts` (add `equipmentRunContext`)
- Modify: `src/engineeringActions.ts:348-387` (`currentRunBasis` group-aware rewrite), `src/CatalogSelection.tsx:154-177` (context built via `settingsContext`)
- Modify: `server/engineering.ts:422-426` (group-aware fact-condition check)
- Test: `tests/equipment.test.mjs`, `tests/engineering-actions.test.mjs`

**Interfaces:**
- Consumes: `settingsContext`/`selectionSettings` (Task 1), `applyEquipmentCandidate` (Task 3), `createCalculationRun`, `projectRuleInputs`, `calibrationReference` (existing).
- Produces:
  - `equipmentRunContext(input: { project: Project; selections: SnapshotEnvelope<SelectionContent>[]; rulePackages: { packageId: string; revision: number; digest: string }[]; definitions: RuleDefinition[]; sourceFacts: Fact[] }): Promise<RunContext>` — builds the complete multi-group run context with `settingGroups` when groups differ.
  - Revised `currentRunBasis(project, envelope)` — reconstructs settings/group context from the selections the run actually references; no latest-selection merge.
  - Server condition check: group-aware for runs with `settingGroups`, flat for legacy runs.

- [ ] **Step 1: Write the failing tests**

Append to `tests/equipment.test.mjs`:

```js
import { applyEquipmentCandidate, equipmentRunContext, candidateDigest } from '../shared/equipment.ts'
import { createCalculationRun, currentRunBasis, calculationStaleness } from '../src/engineeringActions.ts'

async function ruleFixture() {
  const withoutDigest = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity',
    operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: [],
  }
  const definition = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  const pkgWithoutDigest = {
    kind: 'rules', id: 'studio.electrical', revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-16T00:00:00.000Z', createdBy: 'Fixture', reason: 'Synthetic rules', rollbackOf: null,
  }
  return { definition, pkg: { ...pkgWithoutDigest, digest: await contentDigest(pkgWithoutDigest) } }
}

test('equipment run context records every group without latest-selection bleed', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const { definition, pkg } = await ruleFixture()
  const applied = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const engineering = applied.project.engineering
  const sourceFacts = engineering.selections.flatMap((s) =>
    s.content.model.facts.filter((f) => ['source-checked', 'engineering-reviewed'].includes(f.verification)))
  const context = await equipmentRunContext({
    project: applied.project,
    selections: engineering.selections,
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    definitions: [definition],
    sourceFacts,
  })
  assert.ok(context.settingGroups, 'multi-group run carries setting groups')
  const candelaValues = context.settingGroups.map((g) => g.settings.candela).sort()
  assert.deepEqual(candelaValues, ['15', '15'], 'panel plus device groups retain their own settings')
  assert.equal(context.selections.length, engineering.selections.length)
  assert.equal(context.assignments.length, 5)
  const run = await createCalculationRun({
    project: applied.project, actor: 'admin', context,
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  const basis = await currentRunBasis(applied.project, run)
  assert.equal(await calculationStaleness(run, basis), 'current')
})

test('staleness reconstructs per-group settings and legacy runs are untouched', async () => {
  const catalog = await equipmentCatalog()
  const project = equipmentProject()
  const { definition, pkg } = await ruleFixture()
  const applied = await applyEquipmentCandidate({
    project, candidate: await candidate(catalog, project), packages: [catalog], actor: 'admin',
  })
  const engineering = applied.project.engineering
  const sourceFacts = engineering.selections.flatMap((s) =>
    s.content.model.facts.filter((f) => ['source-checked', 'engineering-reviewed'].includes(f.verification)))
  const context = await equipmentRunContext({
    project: applied.project, selections: engineering.selections,
    rulePackages: [{ packageId: pkg.id, revision: 1, digest: pkg.digest }],
    definitions: [definition], sourceFacts,
  })
  const run = await createCalculationRun({
    project: applied.project, actor: 'admin', context,
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  const edited = {
    ...applied.project,
    floors: applied.project.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((d, i) => i === 0 ? { ...d, load: { ...d.load, nacMa: 71 } } : d),
    })),
  }
  assert.equal(await calculationStaleness(run, await currentRunBasis(edited, run)), 'stale')
  // A legacy flat run (no settingGroups) keeps flat behavior.
  const legacy = await createCalculationRun({
    project: applied.project, actor: 'admin', context: { ...context, settingGroups: undefined, settings: { candela: '15' } },
    inputs: {
      used: { value: '0.264', unit: 'A', verification: 'unverified' },
      limit: { value: '2', unit: 'A', verification: 'unverified' },
    },
    units: { used: 'A', limit: 'A' }, ruleDefinitions: [definition], sourceFacts,
    manualOverrides: [], assumptions: ['Synthetic arithmetic only'],
  })
  delete legacy.content.settingGroups
  const legacyBasis = await currentRunBasis(applied.project, legacy)
  assert.equal(legacyBasis.context.settingGroups, undefined)
})
```

Note for the implementer: `currentRunBasis` must return `settingGroups` only when the referenced selections actually resolve to multiple groups; a legacy run without `settingGroups` whose referenced selections resolve to one group must produce flat `settings` equal to the legacy merge (`{ ...run.context.settings, ...selectionSettings(onlySelection) }`) so existing digests stay current.

- [ ] **Step 2: Run tests to verify they fail**

Run: `"$NODE" --test tests/equipment.test.mjs`
Expected: FAIL with `equipmentRunContext is not a function`.

- [ ] **Step 3: Implement `equipmentRunContext`**

Append to `shared/equipment.ts` (imports: `settingsContext`, `runContextSchema` types `RunContext` from `./engineering.ts`; `isCircuit` from `./geometry.ts`; type `RuleDefinition` from `./rules.ts`):

```ts
export async function equipmentRunContext(input: {
  project: Project
  selections: SnapshotEnvelope<SelectionContent>[]
  rulePackages: { packageId: string; revision: number; digest: string }[]
  definitions: RuleDefinition[]
  sourceFacts: Fact[]
}): Promise<RunContext> {
  const { settings, settingGroups } = settingsContext(input.selections.map((s) => s.content))
  const engineering = input.project.engineering as Engineering | undefined
  return runContextSchema.parse({
    catalogPackages: engineering?.catalogPackages ?? [],
    rulePackages: input.rulePackages,
    selections: input.selections.map((s) => ({ selectionId: s.content.selectionId, digest: s.digest })),
    models: [...new Map(input.sourceFacts.map((f) => {
      const selection = input.selections.find((s) => s.content.model.facts.some((fact) => fact.id === f.id))
      return selection ? [`${selection.content.model.id}@${selection.content.model.revision}`, {
        id: selection.content.model.id, revision: selection.content.model.revision,
      }] as const : null
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null)).values()],
    facts: input.sourceFacts.map((f) => ({ id: f.id, revision: f.revision })),
    sources: [...new Set(input.sourceFacts.map((f) => f.source!.digest))],
    assertions: input.selections.flatMap((s) =>
      s.content.compatibility.map((a) => ({ id: a.id, revision: a.revision }))),
    settings,
    ...(settingGroups ? { settingGroups } : {}),
    assignments: await Promise.all(input.project.floors.flatMap((floor) => floor.devices)
      .filter((device) => device.load?.nac || device.load?.slc)
      .map(async (device) => ({ id: device.id, digest: await contentDigest(device) }))),
    routes: await Promise.all(input.project.floors.flatMap((floor) => floor.routes)
      .filter(isCircuit)
      .map(async (route) => ({ id: route.id, digest: await contentDigest(route) }))),
    calibration: await Promise.all(input.project.floors
      .filter((floor) => floor.scale || floor.details?.length)
      .map(async (floor) => ({
        id: floor.id,
        digest: await contentDigest({ id: floor.id, scale: floor.scale, details: floor.details ?? [] }),
      }))),
    codeProfile: engineering?.codeProfile ?? null,
    operationVersions: [...new Set(input.definitions.map((d) => `${d.operation}@${d.operationVersion}`))],
  })
}
```

- [ ] **Step 4: Rewrite `currentRunBasis` group-aware**

Replace the body of `currentRunBasis` in `src/engineeringActions.ts` (lines 348-387) with:

```ts
export async function currentRunBasis(
  project: Project,
  envelope: SnapshotEnvelope<CalculationRun>,
): Promise<Pick<CalculationRun, 'inputs' | 'units' | 'context' | 'manualOverrides' | 'assumptions'>> {
  const run = envelope.content
  const engineering = project.engineering as Engineering | undefined
  const { inputs, units } = projectRuleInputs(project, run.ruleDefinitions)
  const referenced = run.context.selections
    .map((reference) => engineering?.selections.find((selection) =>
      selection.content.selectionId === reference.selectionId && selection.digest === reference.digest))
    .filter((selection): selection is NonNullable<typeof selection> => !!selection)
    .map((selection) => selection.content)
  const derived = settingsContext(referenced)
  const legacy = referenced.length <= 1 && !run.context.settingGroups
  const settings = !referenced.length
    ? run.context.settings
    : legacy
      ? { ...run.context.settings, ...derived.settings }
      : derived.settings
  return {
    inputs,
    units,
    context: {
      ...run.context,
      catalogPackages: engineering?.catalogPackages ?? [],
      rulePackages: engineering?.rulePackages ?? [],
      selections: engineering?.selections.map((selection) => ({
        selectionId: selection.content.selectionId,
        digest: selection.digest,
      })) ?? [],
      settings,
      ...(run.context.settingGroups ? { settingGroups: derived.settingGroups ?? run.context.settingGroups } : {}),
      assignments: await Promise.all(project.floors.flatMap((floor) => floor.devices)
        .filter((device) => device.load?.nac || device.load?.slc)
        .map(async (device) => ({ id: device.id, digest: await contentDigest(device) }))),
      routes: await Promise.all(project.floors.flatMap((floor) => floor.routes).filter(isCircuit)
        .map(async (route) => ({ id: route.id, digest: await contentDigest(route) }))),
      calibration: await Promise.all(project.floors.filter((floor) => floor.scale || floor.details?.length)
        .map(async (floor) => ({ id: floor.id, digest: await calibrationReference(floor) }))),
      codeProfile: engineering?.codeProfile ?? null,
    },
    manualOverrides: run.manualOverrides,
    assumptions: run.assumptions,
  }
}
```

Add `settingsContext` to the `shared/engineering.ts` import block at the top of the file. Delete the `latestSelection` logic entirely.

- [ ] **Step 5: Update `CatalogSelection.tsx` run context creation**

In `src/CatalogSelection.tsx` (lines 154-177), replace `settings: { ...settings },` with:

```ts
          ...settingsContext(engineering.selections.map((item) => item.content)),
```

and add `settingsContext` to the `../shared/engineering.ts` import. (Single-group selections produce the same flat settings as before; the existing browser test keeps passing.)

- [ ] **Step 6: Make the server condition check group-aware**

In `server/engineering.ts` replace lines 422-426 with:

```ts
  for (const fact of run.sourceFacts) {
    const groups = (run.context.settingGroups ?? []).filter((group) => group.modelId === fact.subjectId)
    for (const [key, value] of Object.entries(fact.conditions ?? {})) {
      const matches = groups.length
        ? groups.some((group) => group.settings[key] === value)
        : run.context.settings[key] === value
      if (!matches) return validation('Calculation settings do not match source-fact conditions')
    }
  }
```

- [ ] **Step 7: Run tests to verify they pass, then full regression**

Run: `"$NODE" --test tests/equipment.test.mjs tests/engineering-actions.test.mjs tests/engineering.test.mjs tests/saved-calculations.test.mjs`
Expected: all pass. Then `"$NODE" node_modules/typescript/bin/tsc --noEmit` and `"$NODE" --test tests/*.test.mjs` (2 environmental `pwsh` failures only). Then run the focused browser check `"$NODE" node_modules/@playwright/test/cli.js test tests/catalog-worksheet.spec.ts` to confirm the legacy single-selection flow still passes end to end.

```bash
git add shared/equipment.ts src/engineeringActions.ts src/CatalogSelection.tsx server/engineering.ts tests/equipment.test.mjs CHANGELOG.md
git commit -m "feat: record complete multi-group calculation provenance"
```

---

### Task 5: Server `equipment` intent with authoritative validation

**Files:**
- Modify: `server/api.ts:27-52` (add `equipmentIntent` to the command schema and mutual exclusion), `:612-690` (handler branch)
- Modify: `server/engineering.ts` (add `validateEquipmentAcceptance`)
- Test: `tests/equipment-server.test.mjs`

**Interfaces:**
- Consumes: `equipmentIntentSchema`, `applyEquipmentCandidate` internals via field-level helpers (`evaluateGroup`, `resolveModelFacts`), `candidateDigest`; existing `validateEngineeringTransition`, `validateSelection`, `validateCalculationRun` (invoked through `validateEngineeringTransition`); `CatalogError`, `EngineeringCatalog`.
- Produces:
  - `validateEquipmentAcceptance(before: Project, after: Project, intent: EquipmentIntent, catalog: EngineeringCatalog, actor: string, revision: number): Promise<void>` — throws `CatalogError` on any violation; returns nothing on success.
  - `command` schema: `equipment: equipmentIntentSchema.optional()`; at most one of `upgrade`/`placement`/`equipment`.

- [ ] **Step 1: Write the failing server tests**

Create `tests/equipment-server.test.mjs` using the in-memory catalog store pattern from `tests/engineering.test.mjs` (`openCatalog` against a temporary directory) and the equipment fixtures:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projectSchema } from '../shared/design.ts'
import { openCatalog } from '../server/catalog.ts'
import { validateEquipmentAcceptance } from '../server/engineering.ts'
import {
  applyEquipmentCandidate, candidateDigest, equipmentCandidateSchema,
} from '../shared/equipment.ts'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'

function store() {
  const dir = mkdtempSync(join(tmpdir(), 'equipment-catalog-'))
  const catalog = openCatalog(join(dir, 'catalog.sqlite'), join(dir, 'attachments'))
  return { catalog, cleanup: () => { catalog.close(); rmSync(dir, { recursive: true, force: true }) } }
}

async function prepared() {
  const { catalog, cleanup } = store()
  const pkg = await equipmentCatalog()
  catalog.importPackage(pkg) // use the same import entry the catalog store exposes for published packages
  const before = projectSchema.parse({ ...equipmentProject(), engineering: undefined })
  const candidateBase = {
    baseRevision: 1,
    panel: { package: { packageId: pkg.id, revision: 1, digest: pkg.digest }, modelId: 'test-panel-1', modelRevision: 1 },
    groups: [
      {
        id: 'group-hs', package: { packageId: pkg.id, revision: 1, digest: pkg.digest },
        modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
        settings: {
          waveform: 'filtered-dc', candela: '15', tone: 'continuous',
          mode: 'audible-visual', sync: 'off', voltage: '24',
        },
        modules: [], endOfLineConditions: [],
        deviceIds: before.floors[0].devices.filter((d) => d.kind === 'HS').map((d) => d.id),
      },
      {
        id: 'group-slc', package: { packageId: pkg.id, revision: 1, digest: pkg.digest },
        modelId: 'test-slc-1', modelRevision: 1, intendedUse: 'SLC',
        settings: {
          waveform: 'filtered-dc', candela: '15', tone: 'continuous',
          mode: 'audible-visual', sync: 'off', voltage: '24',
        },
        modules: [], endOfLineConditions: [],
        deviceIds: before.floors[0].devices.filter((d) => d.kind === 'S').map((d) => d.id),
      },
    ],
  }
  const candidate = equipmentCandidateSchema.parse(candidateBase)
  const applied = await applyEquipmentCandidate({ project: before, candidate, packages: [pkg], actor: 'admin' })
  const intent = { baseRevision: 1, candidateDigest: await candidateDigest(candidate), candidate }
  return { catalog, cleanup, before, after: applied.project, intent }
}

test('a well-formed equipment acceptance passes server validation', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    await validateEquipmentAcceptance(before, after, intent, catalog, 'admin', 1)
  } finally {
    cleanup()
  }
})

test('stale base revision, digest mismatch, forged loads and unauthorized edits are rejected', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    await assert.rejects(
      validateEquipmentAcceptance(before, after, { ...intent, baseRevision: 2 }, catalog, 'admin', 1),
      /revision/,
    )
    await assert.rejects(
      validateEquipmentAcceptance(before, after, { ...intent, candidateDigest: 'e'.repeat(64) }, catalog, 'admin', 1),
      /digest/,
    )
    const forged = structuredClone(after)
    forged.floors[0].devices[0].load.nacMa = 1
    await assert.rejects(
      validateEquipmentAcceptance(before, forged, intent, catalog, 'admin', 1),
      /differs|mismatch|expected/i,
    )
    const unrelated = structuredClone(after)
    unrelated.name = 'Forged rename'
    await assert.rejects(
      validateEquipmentAcceptance(before, unrelated, intent, catalog, 'admin', 1),
      /differs|unrelated/i,
    )
    const dropped = structuredClone(after)
    dropped.engineering.selections = dropped.engineering.selections.slice(1)
    await assert.rejects(
      validateEquipmentAcceptance(before, dropped, intent, catalog, 'admin', 1),
      /selection/i,
    )
  } finally {
    cleanup()
  }
})

test('a group failing final compatibility cannot be smuggled past the server', async () => {
  const { catalog, cleanup, before, after, intent } = await prepared()
  try {
    const smuggled = structuredClone(intent)
    smuggled.candidate = {
      ...smuggled.candidate,
      groups: smuggled.candidate.groups.map((group, index) =>
        index === 0 ? { ...group, modelId: 'test-hs-b' } : group),
    }
    smuggled.candidateDigest = await candidateDigest(smuggled.candidate)
    await assert.rejects(
      validateEquipmentAcceptance(before, after, smuggled, catalog, 'admin', 1),
      /compatible|prohibited|selection/i,
    )
  } finally {
    cleanup()
  }
})
```

(Adjust the catalog store import call to the exact published-package import API already used by `tests/catalog-store.test.mjs`; read that file first during execution.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `"$NODE" --test tests/equipment-server.test.mjs`
Expected: FAIL with `validateEquipmentAcceptance is not exported`.

- [ ] **Step 3: Implement `validateEquipmentAcceptance`**

Append to `server/engineering.ts` (imports: `equipmentIntentSchema`, `evaluateGroup`, `resolveModelFacts`, `fieldAliases`, `candidateDigest`, types `EquipmentIntent` from `../shared/equipment.ts`; type `EquipmentModel` from `../shared/catalog.ts`):

```ts
export async function validateEquipmentAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intent: EquipmentIntent,
  catalog: EngineeringCatalog & Pick<CatalogStore, 'getPackage'>,
  actor: string,
  revision: number,
): Promise<void> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Equipment acceptance requires a positive existing-project revision')
  }
  const parsedIntent = equipmentIntentSchema.safeParse(intent)
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!parsedIntent.success || !beforeResult.success || !afterResult.success) {
    return validation('Equipment acceptance requires strict valid intent and projects')
  }
  if (parsedIntent.data.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Equipment base revision changed')
  }
  if (await candidateDigest(parsedIntent.data.candidate) !== parsedIntent.data.candidateDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Equipment candidate digest does not match its content')
  }
  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Equipment acceptance cannot change project identity')
  if (await verifyEngineeringIntegrity(before.engineering).then((items) => items.length)) {
    return validation('Equipment acceptance requires a clean stored engineering base')
  }
  const candidate = parsedIntent.data.candidate
  if (!candidate.panel) return validation('Equipment acceptance requires a selected exact panel')

  // Load exact installed packages (authoritative).
  const loadPackage = async (pin: { packageId: string; revision: number; digest: string }) => {
    let published: PublishedPackage
    try {
      published = catalog.getPackage('catalog', pin.packageId, pin.revision)
    } catch {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact equipment package is unavailable')
    }
    if (published.kind !== 'catalog' || published.digest !== pin.digest ||
        await contentDigest(published) !== published.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Equipment package pin differs from the installed package')
    }
    return published as CatalogPackage
  }
  const panelPkg = await loadPackage(candidate.panel.package)
  const panel = panelPkg.models.find((model) =>
    model.id === candidate.panel!.modelId && model.revision === candidate.panel!.modelRevision)
  if (!panel) return validation('Selected panel model revision is not in the installed package')

  // Expected field-level results, computed server-side only from installed evidence.
  const expectedWorksheet: Record<string, unknown> = { ...(before.worksheet ?? {}) }
  const panelMappings = resolveModelFacts(panel, {}, 'worksheet')
  for (const { fact, path } of panelMappings) {
    expectedWorksheet[path] = new Decimal(fact.value!).toNumber()
  }
  if (panelMappings.length) {
    const first = panelMappings[0].fact
    const source = panelPkg.sources.find((candidateSource) =>
      candidateSource.id === first.source?.documentId && candidateSource.revision === first.source.revision)
    if (source) {
      expectedWorksheet.source = `${panel.manufacturer} ${panel.model} rev ${panel.revision} · ${source.documentNumber} ${source.revision} · ${Object.entries(first.locator ?? {}).filter((entry) => entry[1] !== null).map(([key, value]) => `${key}=${value}`).join(';')}`
    }
  }

  const beforeDevices = new Map(before.floors.flatMap((floor) => floor.devices.map((device) => [device.id, device])))
  const membership = new Set<string>()
  const expectedLoads = new Map<string, Record<string, unknown>>()
  const groupAssertionIds = new Map<string, string[]>()
  for (const group of candidate.groups) {
    const pkg = await loadPackage(group.package)
    const model = pkg.models.find((candidateModel) =>
      candidateModel.id === group.modelId && candidateModel.revision === group.modelRevision)
    if (!model) return validation('Selected device model revision is not in the installed package')
    const evaluation = evaluateGroup(pkg, panel, group)
    if (evaluation.state !== 'compatible' || !evaluation.assertionIds.length) {
      return validation(`Equipment group ${group.id} failed final compatibility validation`)
    }
    groupAssertionIds.set(group.id, evaluation.assertionIds)
    for (const id of group.deviceIds) {
      const device = beforeDevices.get(id)
      if (!device) return validation('Equipment target device is not present in the stored project')
      if (membership.has(id)) return validation('A device can belong to only one equipment group')
      membership.add(id)
      const nextLoad: Record<string, unknown> = { ...(device.load ?? {}) }
      let sourceLabel: string | undefined
      for (const { fact, path } of evaluation.mappings) {
        nextLoad[path] = new Decimal(fact.value!).toNumber()
        const source = pkg.sources.find((candidateSource) =>
          candidateSource.id === fact.source?.documentId && candidateSource.revision === fact.source.revision)
        if (!source || !fact.locator) return validation('Applied fact lacks an exact source or pinpoint')
        sourceLabel = `${model.manufacturer} ${model.model} rev ${model.revision} · ${source.documentNumber} ${source.revision} · ${Object.entries(fact.locator).filter((entry) => entry[1] !== null).map(([key, value]) => `${key}=${value}`).join(';')}`
      }
      if (sourceLabel) nextLoad.source = sourceLabel
      expectedLoads.set(id, nextLoad)
    }
  }

  // New selections must be exactly one per target with matching model/compatibility/previous values.
  const beforeEngineering = parse(before.engineering)
  const afterEngineering = parse(after.engineering)
  const newSelections = afterEngineering.selections.slice(beforeEngineering.selections.length)
  const expectedTargets = new Set<string>([...expectedLoads.keys()])
  if (panelMappings.length) expectedTargets.add(before.id)
  if (newSelections.length !== expectedTargets.size) {
    return validation('Equipment acceptance must append exactly one sealed selection per affected target')
  }
  const seenTargets = new Set<string>()
  for (const envelope of newSelections) {
    const content = envelope.content
    if (content.appliedBy !== actor) return validation('Equipment selection actor is not authoritative')
    const key = content.target.kind === 'worksheet' ? before.id : content.target.id
    if (!expectedTargets.has(key) || seenTargets.has(key)) {
      return validation('Equipment selection targets do not match the candidate exactly')
    }
    seenTargets.add(key)
    if (content.target.kind === 'worksheet') {
      if (content.model.id !== panel.id || content.model.revision !== panel.revision) {
        return validation('Worksheet selection does not reference the candidate panel')
      }
      const expectedPaths = new Set(panelMappings.map((mapping) => mapping.path))
      if (!same(new Set(content.appliedFields.map((field) => field.path)), expectedPaths)) {
        return validation('Worksheet applied fields do not match the exact panel evidence')
      }
      continue
    }
    const group = candidate.groups.find((candidateGroup) => candidateGroup.deviceIds.includes(content.target.id))
    if (!group) return validation('Device selection does not belong to any candidate group')
    if (content.model.id !== group.modelId || content.model.revision !== group.modelRevision) {
      return validation('Device selection does not reference the candidate group model')
    }
    const assertionIds = groupAssertionIds.get(group.id)!
    if (!same([...content.compatibility.map((assertion) => assertion.id)].sort(), [...assertionIds].sort())) {
      return validation('Device selection compatibility evidence does not match the final group evaluation')
    }
    const expectedPaths = new Set(
      resolveModelFacts(content.model, group.settings, 'device').map((mapping) => mapping.path),
    )
    if (!same(new Set(content.appliedFields.map((field) => field.path)), expectedPaths)) {
      return validation('Device applied fields do not match the exact group evidence')
    }
    const device = beforeDevices.get(content.target.id)!
    for (const field of content.appliedFields) {
      const previous = (device.load as Record<string, unknown> | undefined)?.[field.path]
      const expected = previous === undefined || previous === null ? null : String(previous)
      if (field.previousValue !== expected) {
        return validation('Selection previous-value evidence does not match the stored project')
      }
    }
  }

  // Whole-project structural equality with the server-derived expectation.
  const expected = projectSchema.parse({
    ...before,
    worksheet: Object.keys(expectedWorksheet).length ? expectedWorksheet : before.worksheet,
    floors: before.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((device) =>
        expectedLoads.has(device.id) ? { ...device, load: expectedLoads.get(device.id) } : device),
    })),
    engineering: after.engineering,
  })
  if (!same(expected, after)) {
    return validation('Submitted project differs from the exact server-derived equipment acceptance')
  }
}
```

(Imports to add: `Decimal` from `decimal.js`; `CatalogPackage`, `EquipmentModel` types; `resolveModelFacts`, `evaluateGroup`, `equipmentIntentSchema`, `candidateDigest`, type `EquipmentIntent` from `../shared/equipment.ts`.)

Note for the implementer: `expected` deliberately takes `engineering: after.engineering` so that selection/run bytes (which contain client-generated UUIDs and timestamps already validated field-by-field above and by `validateEngineeringTransition`) compare equal; every non-engineering byte must match the server derivation.

- [ ] **Step 4: Wire the intent into the save command**

In `server/api.ts`:

1. After the `placementIntent` schema (line 41) add `import { equipmentIntentSchema } from '../shared/equipment.ts'` at the top and:

```ts
const equipmentIntent = equipmentIntentSchema
```

2. In `command` add `equipment: equipmentIntent.optional(),` and change the superRefine to reject when more than one of `upgrade`/`placement`/`equipment` is present:

```ts
  if ([input.upgrade, input.placement, input.equipment].filter(Boolean).length > 1) {
    context.addIssue({ code: 'custom', message: 'A project save permits at most one engineering command' })
  }
```

3. Destructure `equipment` alongside `upgrade, placement` (line 612) and update the staging guard: `if ((staging && (!revision || upgrade || placement || equipment)) || (placement && !revision) || (equipment && !revision)) return send(400)`.

4. After the `if (placement) { ... }` block add:

```ts
          if (equipment) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Equipment acceptance base revision changed')
            }
            await validateEquipmentAcceptance(
              projectSchema.parse(baseProject), project, equipment, exactCatalog, actor.id, revision,
            )
          }
```

5. Add `validateEquipmentAcceptance` to the `server/engineering.ts` import.

- [ ] **Step 5: Run tests to verify they pass, then regression**

Run: `"$NODE" --test tests/equipment-server.test.mjs tests/engineering.test.mjs tests/catalog-upgrade-api.test.mjs tests/projects.test.mjs`
Expected: all pass. Then type check and full Node suite (2 environmental `pwsh` failures only).

```bash
git add server/engineering.ts server/api.ts tests/equipment-server.test.mjs CHANGELOG.md
git commit -m "feat: validate equipment acceptance on the server from installed evidence"
```

---

### Task 6: Client transaction and Review → Equipment Simple-mode UI

**Files:**
- Modify: `src/ui.tsx:62-79` (extend `save` intent union and command mapping)
- Modify: `src/useProject.ts` (add `acceptEquipment`; return it)
- Create: `src/Equipment.tsx`
- Modify: `src/Editor.tsx:91-92` (expose `store.acceptEquipment`), `:1074-1100` (Review modal becomes tabbed **Equipment** / **Issues**)
- Test: `tests/equipment.spec.ts` (new Chromium file)

**Interfaces:**
- Consumes: `applyEquipmentCandidate`, `previewEquipment`, `candidateDigest`, `panelOptions`, `shortlistModels`, `settingChoices`, `evaluateGroup`, `equipmentCandidateSchema` from `shared/equipment.ts`; `catalogRequest` from `src/catalogApi.ts`; `calculate` result shape; store fields `project`, `rev`, `readOnly`, `access`, `saving`, `error`.
- Produces:
  - `save(project, revision, editor, intent)` accepting `EquipmentIntent` (command key `equipment`, discriminated by `'candidateDigest' in intent`)
  - `acceptEquipment(next: Project, intent: EquipmentIntent): Promise<boolean>` in `useProject` — same guards and success-only state update as `acceptPlacement` (line 160); failure keeps preview and throws with `Equipment save failed. The equipment preview is still available.`
  - `<Equipment project rev actor readOnly advanced close accept />` rendered as the first tab of the Review modal (modal title becomes `Review`; the toolbar button keeps its existing `Review issues` label/aria to avoid breaking existing tests)

- [ ] **Step 1: Write the failing browser scenario**

Create `tests/equipment.spec.ts`:

```ts
import { test, expect, type Page } from './signedIn.ts'
import { equipmentCatalog } from './fixtures/equipment.mjs'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function seedCatalog(page: Page) {
  const pkg = await equipmentCatalog()
  const response = await page.request.fetch(
    process.env.STUDIO_TEST_URL + '/api/v1/catalog/packages/import',
    {
      method: 'POST',
      headers: { origin: process.env.STUDIO_TEST_URL!, 'content-type': 'application/json' },
      data: JSON.stringify(pkg),
    },
  )
  if (!response.ok()) throw Error(`catalog import failed: ${response.status()} ${await response.text()}`)
  return pkg
}

async function fixtureProject(page: Page) {
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Equipment review')
  await button(page, 'Create project').click()
  for (const [index, tool] of (['Horn / strobe', 'Horn / strobe', 'Horn / strobe', 'Smoke detector', 'Smoke detector'] as const).entries()) {
    await button(page, tool).click()
    await page.getByTestId('sheet').click({ position: { x: 220 + index * 60, y: 180 } })
  }
  await button(page, 'Calculations').click()
  await button(page, 'Battery & supply').click()
  await page.getByLabel('Standby duration (hours)').fill('24')
  await page.getByLabel('Alarm duration (minutes)').fill('30')
  await page.getByLabel('Adjustment factor').fill('1.2')
  await page.getByLabel('Selected battery (Ah)').fill('7')
  await page.getByLabel('Base auxiliary (mA)').fill('50')
  await page.getByLabel('Other base load (mA)').fill('0')
  await button(page, 'Apply changes').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

test('Simple mode completes panel and device equipment selection through Review → Equipment', async ({ page }) => {
  test.setTimeout(90000)
  await seedCatalog(page)
  await fixtureProject(page)
  await button(page, 'Review issues').click()
  await button(page, 'Equipment').click()
  await page.getByLabel('Panel manufacturer').selectOption('Synthetic')
  await page.getByLabel('Panel model').selectOption('test-panel-1')
  await expect(page.getByText(/120 mA/).first()).toBeVisible()
  await page.getByLabel('Horn-strobe model').selectOption('test-hs-a')
  await page.getByLabel('SLC device model').selectOption('test-slc-1')
  await expect(page.getByText(/3 selected/).first()).toBeVisible()
  await expect(page.getByText(/2 selected/).first()).toBeVisible()
  // Unsaved preview uses the independently derived fixture values.
  await expect(page.getByText(/Required.*5\.13876/).first()).toBeVisible()
  await expect(page.getByText(/Remaining.*1\.86124/).first()).toBeVisible()
  await expect(page.getByText(/Supply.*1,536|Supply.*1536/).first()).toBeVisible()
  const saves = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().includes('/api/v1/projects/'))
  await button(page, 'Apply equipment').click()
  const saved = await saves
  if (!saved.ok()) throw Error(`Apply failed: ${saved.status()} ${await saved.text()}`)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  const id = page.url().split('#')[1]
  const stored = await (await page.request.get(`/api/v1/projects/${id}`)).json()
  expect(stored.project.engineering.selections).toHaveLength(6)
  expect(stored.project.worksheet.standby).toBe(120)
  await page.reload()
  await button(page, 'Review issues').click()
  await button(page, 'Equipment').click()
  await expect(page.getByText(/TEST-P1/).first()).toBeVisible()
})
```

(Exact label texts above — `Standby duration (hours)` etc. — must be confirmed against `src/Calculations.tsx` during execution and adjusted to the actual labels; the worksheet field order is `standby`, `alarm`, `hours`, `minutes`, `factor`, `battery`, `charger`, `supplyLimit`, `auxLimit`, `aux`, `other`.)

- [ ] **Step 2: Run the scenario to verify it fails**

Run: `"$NODE" node_modules/@playwright/test/cli.js test tests/equipment.spec.ts`
Expected: FAIL — no `Equipment` tab exists in the Review modal.

- [ ] **Step 3: Extend `save` and add `acceptEquipment`**

In `src/ui.tsx` extend the `intent` parameter type and command mapping:

```ts
  intent?: import('../shared/upgrades.ts').ProjectUpgradeIntent |
    import('../shared/placementDecisions.ts').PlacementAcceptanceIntent |
    import('../shared/equipment.ts').EquipmentIntent,
) {
  const command = intent && 'candidateDigest' in intent
    ? { equipment: intent }
    : intent && 'decisionId' in intent
      ? { placement: intent }
      : intent
        ? { upgrade: intent }
        : {}
```

In `src/useProject.ts` add after `acceptPlacement` (and return it in the result object):

```ts
  async function acceptEquipment(
    next: Project,
    intent: import('../shared/equipment.ts').EquipmentIntent,
  ): Promise<boolean> {
    if (pending || !lease.canEdit() || changed || saving || blocked.current || upgradeFailed) {
      throw new Error('Save the current project and resolve editing access before applying equipment.')
    }
    if (intent.baseRevision !== rev || !projectSchema.safeParse(next).success) {
      throw new Error('This equipment preview is no longer current. Restage it from the saved project.')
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
      setError('')
      return true
    } catch (cause) {
      if (cause instanceof LeaseLost) lease.lost()
      setError(cause instanceof Error ? cause.message : 'Equipment save failed. The equipment preview is still available.')
      throw cause
    } finally {
      blocked.current = false
      atomic.current = false
      setAtomicSave(false)
      setSaving(false)
    }
  }
```

- [ ] **Step 4: Implement `src/Equipment.tsx`**

Create the component. Responsibilities: load installed catalog packages via `catalogRequest<Summary[]>('/packages')` then fetch each catalog package; panel manufacturer → exact panel model selects (labels `Panel manufacturer`, `Panel model`); read-only available panel values summary; per device-class suggestion groups (`Horn-strobe model` select for NAC notification appliances, `SLC device model` select for SLC initiating devices) populated by `shortlistModels`; catalog-derived setting dropdowns from `settingChoices` (one per documented key, no free text); initial device selection = all project devices whose kind matches the group purpose (`NAC` → `HS`/`V`, `SLC` → `S`/`H`/`F`); per-device deselect checkboxes showing floor, label, and stable ID suffix; live unsaved preview via `applyEquipmentCandidate` + `previewEquipment` showing Required/Remaining battery, Supply, Auxiliary with provenance labels (catalog/manual/mixed/unavailable); group-level validation messages linked to the group; **Apply equipment** disabled unless every group evaluates `compatible`, the candidate parses, and `readOnly` is false; on Apply compute `candidateDigest`, build the intent and call `accept`; on failure keep all state and show the error; while `busy` disable Cancel/close controls. Simple mode hides raw field mappings and evidence detail (Advanced shows them); both modes share the same candidate builder. No project writes, no interrupted-draft writes, no retries.

Skeleton the implementer must complete (all logic present, only markup abbreviated where marked):

```tsx
import { useEffect, useMemo, useState } from 'react'
import type { CatalogPackage } from '../shared/catalog.ts'
import type { Project } from '../shared/design.ts'
import {
  applyEquipmentCandidate, candidateDigest, equipmentCandidateSchema, evaluateGroup,
  panelOptions, previewEquipment, settingChoices, shortlistModels,
  type EquipmentCandidate, type EquipmentGroup, type EquipmentIntent,
} from '../shared/equipment.ts'
import { catalogRequest } from './catalogApi.ts'

type Props = {
  project: Project
  rev: number
  actor: string
  readOnly: boolean
  advanced: boolean
  close: () => void
  accept: (next: Project, intent: EquipmentIntent) => Promise<boolean>
}

type Summary = { kind: 'catalog' | 'rules'; id: string; revision: number }
const useKinds: Record<string, string[]> = { NAC: ['HS', 'V'], SLC: ['S', 'H', 'F'] }
const groupLabels: Record<string, string> = { NAC: 'Horn-strobe model', SLC: 'SLC device model' }

export function Equipment({ project, rev, actor, readOnly, advanced, close, accept }: Props) {
  const [packages, setPackages] = useState<CatalogPackage[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [manufacturer, setManufacturer] = useState('')
  const [panelId, setPanelId] = useState('')
  const [search, setSearch] = useState('')
  const [choices, setChoices] = useState<Record<string, string>>({})        // intendedUse -> modelId
  const [groupSettings, setGroupSettings] = useState<Record<string, Record<string, string>>>({})
  const [deselected, setDeselected] = useState<Record<string, Set<string>>>({})

  useEffect(() => {
    void (async () => {
      try {
        const summaries = await catalogRequest<Summary[]>('/packages')
        setPackages(await Promise.all(summaries.filter((item) => item.kind === 'catalog')
          .map((item) => catalogRequest<CatalogPackage>(`/packages/catalog/${item.id}/${item.revision}`))))
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Installed catalog packages are unavailable')
      }
    })()
  }, [])

  const panels = useMemo(() => panelOptions(packages ?? []), [packages])
  const manufacturers = [...new Set(panels.map((entry) => entry.model.manufacturer))].sort()
  const panelEntry = panels.find((entry) => entry.model.id === panelId)

  const candidate: EquipmentCandidate | undefined = useMemo(() => {
    if (!panelEntry) return undefined
    const groups: EquipmentGroup[] = []
    for (const [intendedUse, modelId] of Object.entries(choices)) {
      if (!modelId) continue
      const entry = shortlistModels(panelEntry.package, panelEntry.model, intendedUse)
        .find((candidateEntry) => candidateEntry.model.id === modelId)
      if (!entry) continue
      const settings = groupSettings[intendedUse] ?? {}
      const documented = settingChoices(panelEntry.package, panelEntry.model, entry.model, intendedUse)
      if (Object.keys(documented).some((key) => !settings[key])) return undefined
      const ids = project.floors.flatMap((floor) => floor.devices)
        .filter((device) => useKinds[intendedUse]?.includes(device.kind))
        .map((device) => device.id)
        .filter((id) => !(deselected[intendedUse]?.has(id)))
      if (!ids.length) return undefined
      groups.push({
        id: `${intendedUse}:${modelId}`, package: {
          packageId: panelEntry.package.id, revision: panelEntry.package.revision,
          digest: panelEntry.package.digest,
        },
        modelId, modelRevision: entry.model.revision, intendedUse, settings,
        modules: [], endOfLineConditions: [], deviceIds: ids,
      })
    }
    const built = {
      baseRevision: rev,
      panel: {
        package: {
          packageId: panelEntry.package.id, revision: panelEntry.package.revision,
          digest: panelEntry.package.digest,
        },
        modelId: panelEntry.model.id, modelRevision: panelEntry.model.revision,
      },
      groups,
    }
    return equipmentCandidateSchema.safeParse(built).success ? built : undefined
  }, [panelEntry, choices, groupSettings, deselected, project, rev])

  const [preview, setPreview] = useState<{
    next: Project
    estimates: ReturnType<typeof previewEquipment>
    failures: string[]
  }>()
  useEffect(() => {
    setPreview(undefined)
    if (!candidate || !panelEntry) return
    void (async () => {
      try {
        const applied = await applyEquipmentCandidate({
          project, candidate, packages: [panelEntry.package], actor,
        })
        const failures: string[] = []
        for (const group of candidate.groups) {
          const evaluation = evaluateGroup(panelEntry.package, panelEntry.model, group)
          if (evaluation.state !== 'compatible') failures.push(`${group.id}: ${evaluation.state}`)
        }
        setPreview({ next: applied.project, estimates: previewEquipment(applied.project), failures })
      } catch (cause) {
        setPreview(undefined)
        setError(cause instanceof Error ? cause.message : 'Preview failed')
      }
    })()
  }, [candidate])

  async function apply() {
    if (!candidate || !preview || preview.failures.length || readOnly) return
    setBusy(true)
    setError('')
    try {
      const intent: EquipmentIntent = {
        baseRevision: rev, candidateDigest: await candidateDigest(candidate), candidate,
      }
      await accept(preview.next, intent)
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Equipment save failed. The equipment preview is still available.')
    } finally {
      setBusy(false)
    }
  }

  // Render: manufacturer/model selects, search filtering suggestion labels,
  // per-use model selects with setting dropdowns and device checkboxes,
  // preview summary (Required/Remaining/Supply/Auxiliary) with provenance labels,
  // failure list, Apply/Cancel. While busy, Cancel and dialog dismissal are disabled.
  // ...markup per the spec §5; see Step 5 notes.
  return null // replaced by the full markup in Step 5
}
```

- [ ] **Step 5: Complete the markup**

Replace `return null` with the full JSX:
- `<label>Panel manufacturer` `<select>` over `manufacturers`; `<label>Panel model` `<select>` over `panels.filter((entry) => entry.model.manufacturer === manufacturer)` with option values `entry.model.id` and text `${model.model} · revision ${model.revision}`; a search `<input aria-label="Search catalog">` filtering suggestion option text; empty states `No installed catalog option matches` with a `Clear search` button.
- Panel values summary listing resolved worksheet facts (e.g. `120 mA standby`) from `resolveModelFacts(panel, {}, 'worksheet')`.
- For each `intendedUse` in `['NAC', 'SLC']` with a non-empty shortlist: `<label>{groupLabels[intendedUse]}` select of shortlisted models (text: manufacturer, model, revision, device class, evidence state); when chosen, one dropdown per `settingChoices` key (labels like `Candela setting`); device checkbox list `HS-01 · Floor 1 · …id suffix` with `{n} selected` summary per group.
- Preview block (visible when `preview`): `Required 5.13876 Ah`, `Remaining 1.86124 Ah`, `Supply remaining 1,536 mA`, `Auxiliary remaining 400 mA`, each provenance-tagged; `preview.failures` rendered as a list; Issues from `preview.estimates.issues` linked by target.
- Buttons: `Apply equipment` (primary; disabled when `busy || readOnly || !candidate || !preview || preview.failures.length > 0`), `Cancel` (disabled while `busy`).
- Advanced mode (`advanced === true`): additionally render per-group mapped field table (`path ← fact id · source document`) and mixed/manual provenance notes. Simple mode omits these.

- [ ] **Step 6: Wire the Review tabs in `src/Editor.tsx`**

1. Add `import { Equipment } from './Equipment.tsx'`.
2. In the `modal === 'review'` block (line 1074), change the modal title to `Review` and add tab state `const [reviewTab, setReviewTab] = useState<'equipment' | 'issues'>('equipment')` at the top of the Editor component. Render:

```tsx
      {modal === 'review' && (
        <Modal title="Review" close={() => show('')}>
          <div role="tablist" aria-label="Review sections">
            <button role="tab" aria-selected={reviewTab === 'equipment'} onClick={() => setReviewTab('equipment')}>Equipment</button>
            <button role="tab" aria-selected={reviewTab === 'issues'} onClick={() => setReviewTab('issues')}>Issues</button>
          </div>
          {reviewTab === 'equipment' ? (
            <Equipment
              project={p}
              rev={rev}
              actor={actor}
              readOnly={readOnly}
              advanced={advanced}
              close={() => show('')}
              accept={store.acceptEquipment}
            />
          ) : (
            <>
              {/* existing issues markup moved here unchanged */}
            </>
          )}
        </Modal>
      )}
```

(The existing issues content — `notice`, `ruleCounts`, `issues.map`, `Open Calculations` — moves verbatim into the Issues tab fragment.)

- [ ] **Step 7: Run the scenario to verify it passes, then regression**

Run: `"$NODE" node_modules/typescript/bin/tsc --noEmit`, the build commands, then `"$NODE" node_modules/@playwright/test/cli.js test tests/equipment.spec.ts`
Expected: PASS. Then `"$NODE" node_modules/@playwright/test/cli.js test tests/catalog-worksheet.spec.ts tests/workspace.spec.ts` to confirm no Review-modal regressions, and the full Node suite (2 environmental `pwsh` failures only).

```bash
git add src/ui.tsx src/useProject.ts src/Equipment.tsx src/Editor.tsx tests/equipment.spec.ts CHANGELOG.md
git commit -m "feat: add Review > Equipment panel and device selection workflow"
```

---

### Task 7: Advanced evidence, edge cases, and failure-path browser coverage

**Files:**
- Modify: `src/Equipment.tsx`
- Test: `tests/equipment.spec.ts`

**Interfaces:**
- Consumes: Task 6 component and scenario harness.
- Produces: remaining §12.4 browser scenarios: per-device deselection arithmetic, separate settings groups, one-failed-group rejection, partial optional facts, Cancel/Escape no-write, read-only denial, failed-Apply retention without retry, panel-change staleness, newly placed devices excluded, archive/restore and offline replay of the sealed evidence.

- [ ] **Step 1: Write the failing edge-case scenarios**

Append to `tests/equipment.spec.ts` scenarios (full code following the Task 6 harness pattern):

1. `deselecting one horn-strobe updates the unsaved estimate` — deselect `HS-01`; expect `Required 4.77576` and `Remaining 2.22424`; Apply; verify the stored project has 5 selections and `HS-01` has no load.
2. `a prohibited model fails the whole Apply and writes nothing` — choose `test-hs-b`; expect the group failure text and a disabled Apply; record the current revision; verify no PUT occurs and revision is unchanged after reload.
3. `partial optional facts apply available values only` — choose `test-hs-p`; Apply; verify `standby = 9` applied and other load fields remain absent with Issues listing the unavailable inputs; no zero appears for unavailable fields.
4. `Cancel and Escape write nothing` — stage a complete candidate; press Escape and Cancel; verify no PUT request fired and the stored revision is unchanged.
5. `read-only users inspect but cannot Apply` — sign in as a User-role account (see `tests/signedIn.ts` for role fixtures); open Review → Equipment; evidence visible; `Apply equipment` disabled/absent; direct PUT replay returns 403 (issue the request via `page.request.fetch` and assert the status).
6. `a failed Apply retains the preview without retry` — stage a valid candidate; intercept the PUT with `page.route` to abort once; assert the error message, exactly one request observed, candidate still displayed; unroute; Apply succeeds.
7. `changing the panel marks dependent evidence stale without silent reassignment` — after a successful Apply, reopen Equipment, switch the panel model; verify device models/values unchanged, a staleness/notice is shown for affected groups, and Issues identify the panel change.
8. `newly placed devices are not silently included` — after staging a group, place one more `Horn / strobe` on the sheet (background the Review modal or close/reopen); verify the new device is listed as unassigned and the count excludes it until explicitly added.
9. `archived evidence replays offline` — after Apply, export a backup (existing **Export** flow), open it via **Open backup**, and verify the imported historical copy preserves the sealed selections and replay state read-only.

- [ ] **Step 2: Run to verify failures**

Run: `"$NODE" node_modules/@playwright/test/cli.js test tests/equipment.spec.ts`
Expected: new scenarios FAIL for missing UI (unassigned-device listing, provenance tags, group failure text, staleness notice).

- [ ] **Step 3: Implement the missing UI behavior**

- Provenance tags per preview value: `Catalog`, `Manual`, `Mixed`, or `Unavailable` derived by comparing each worksheet/device field against the candidate mappings.
- Unassigned-device section listing matching-kind devices not in any staged group with an explicit `Add to group` action (adds to the current candidate only).
- Group failure presentation: failed group's model card stays visible with its `evaluateGroup` state and required-evidence explanation; Apply blocked.
- Panel-change notice: when a saved project already pins a different panel model selection than the staged one, show `Panel changed — dependent group evidence requires review` and mark preview estimates stale; never reassign device models.
- Disable Cancel/dialog dismissal while `busy`; restore after settle.

- [ ] **Step 4: Run to verify passes, then full browser + Node regression**

Run: `"$NODE" node_modules/@playwright/test/cli.js test` (all scenarios; expect 47 + new equipment scenarios to pass with zero failures/skips) and `"$NODE" --test tests/*.test.mjs` (2 environmental `pwsh` failures only).

```bash
git add src/Equipment.tsx tests/equipment.spec.ts CHANGELOG.md
git commit -m "test: verify equipment review edge cases and failure paths"
```

---

### Task 8: Complete verification, hosted Windows, recovery, and handoff

**Files:**
- Modify: `evidence/equipment-design.md`, `evidence/current.json`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `STATUS.md` (via `npm run status`), `CHANGELOG.md`
- Create: `artifacts/diagnostics/equipment-implementation-local.log`, `evidence/equipment.md`

- [ ] **Step 1: Clean dependency install and complete local verification**

Run: clean `npm ci --ignore-scripts` is not possible with the shimmed npm; instead verify `node_modules` integrity via the existing lockfile check (`git status` clean for `package-lock.json`) and record the limitation. Then run, capturing to `artifacts/diagnostics/equipment-implementation-local.log`:
`"$NODE" node_modules/typescript/bin/tsc --noEmit`, build chain, `"$NODE" --test tests/*.test.mjs`, `"$NODE" node_modules/@playwright/test/cli.js test`, `"$NODE" scripts/status.mjs -- --check`, `git diff --check`.
Expected: type check/build pass; Node failures limited to the 2 environmental `pwsh` cases; all Chromium scenarios pass with zero skips; status/diff checks pass.

- [ ] **Step 2: Update continuity and evidence records**

Update `evidence/equipment.md` with the task-by-task red/green record, actual totals, environment limitations (`pwsh` unavailable; Node invoked directly), and the owner synthetic acceptance checklist (Simple-mode completion without typed ratings; deselection arithmetic; prohibited group rejection; cancel/escape; failed-Apply retention; panel-change staleness; read-only denial). Update `evidence/equipment-design.md`, `evidence/current.json`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`. Run `"$NODE" scripts/status.mjs`.

- [ ] **Step 3: Commit, push, and verify the remote**

```bash
git add -A
git commit -m "docs: record equipment review implementation verification"
git push origin dev/0.6.0-incomplete
git fetch origin && git rev-parse HEAD origin/dev/0.6.0-incomplete
```

Confirm both SHAs match. Check hosted Windows push checks for this commit; if `pwsh`/runner differences appear, record them as environmental with evidence, not code failures.

- [ ] **Step 4: Fresh-clone recovery and interrupted/disconnected rehearsal**

Following `evidence/recovery.md`: clone `dev/0.6.0-incomplete` at the pushed SHA into a fresh directory, run `node scripts/check-recovery.mjs COMMIT_SHA TREE_SHA`, install, and run the full suite; exercise one interrupted checkpoint (kill mid-test, resume from the pushed state) and one disconnected fetch (offline `git` behavior, ancestry check on reconnect) separately. Record results in `evidence/recovery.md`.

- [ ] **Step 5: Final handoff checkpoint**

Update `HANDOFF.md` with: exact head SHA, test totals, the pending owner synthetic acceptance checklist, and the next gate (owner acceptance → independent software/security review → draft 0.6.0 PR; no merge). Commit as `docs: checkpoint 0.6.0 equipment review handoff`, push, confirm remote SHA match.

---

## Self-review record

- **Spec coverage:** §5 UX → Tasks 6–7; §6 data flow/fact mapping/two-level compatibility → Tasks 2–3; §7 sealed selections + multi-group provenance → Tasks 1, 3–4; §8 atomic Apply + server gates → Tasks 5–6 (`acceptEquipment` mirrors the placement success-only pattern; server reconstruction + structural equality covers §8.2 gates 3–10; gates 1–2 reuse the existing handler auth/lease/origin/revision checks); §9 panel-change staleness → Task 7 scenario 7 plus Task 4 staleness; §10 edge cases → Tasks 3, 5, 7; §11 security/offline → Tasks 5 (server authority), 7 scenario 9; §12.1 fixture → Task 1; §12.2 independent arithmetic → Task 3 (corrected supply values 264/1,536 and 194/1,606); §12.3 unit/server tests → Tasks 1–5; §12.4 browser workflows → Tasks 6–7; §12.5 verification → Task 8; §13 traceability → Task 8 evidence updates (no requirement state changes).
- **Corrected fixture:** all supply arithmetic uses the engine composition (aux-used + worksheet other + device other/NAC/SLC), with explicit worksheet `other` = 0 mA.
- **Known execution-time confirmations:** exact `Calculations.tsx` label texts, the catalog store's published-import API name in `tests/catalog-store.test.mjs`, and JSX details in Task 6 Step 5 are to be read from source during execution; deviations must be recorded in the task's evidence, never silently.
- **Type consistency:** `EquipmentGroup`/`EquipmentCandidate`/`EquipmentIntent` (Task 1) are the same identifiers used in Tasks 2–6; `evaluateGroup` returns `{ state, assertionIds, mappings }` everywhere; `settingsContext` returns `{ settings, settingGroups? }` everywhere.
