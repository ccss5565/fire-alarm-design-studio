# Milestone 3 Source-First Catalog, Rules and Electrical Implementation Plan

**Revised December 14, 2026** · The owner approved implementation on December 14, 2026. The [source checklist](2026-12-13-milestone-3-source-checklist.md) is part of this plan.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository requires inline execution; do not dispatch subagents.

**Goal:** Build the approved M3 vertical slice with source-gated equipment, exact compatibility, immutable catalog/rule revisions, reproducible schema-1 project evidence, bounded Decimal calculations, and five explicit rule outcomes.

**Architecture:** Add shared strict contracts and pure deterministic engines, a separate recovery-tested `studio.catalog.sqlite` store, and authenticated administrator/package APIs beside the existing project service. Carry content-addressed selection and calculation snapshots through the existing project revision and encrypted-archive paths; use the existing lease-checked project save for explicit upgrades, never automatic repointing.

**Tech Stack:** Node 24.19.0, TypeScript 7, React 19, Zod 4, Decimal.js 10.6.0, Node SQLite, Web Crypto SHA-256, RFC 8785 JSON Canonicalization Scheme, Node test runner, Playwright 1.66.0, Chromium/Edge, Windows packaging and Inno Setup.

**Approved spec:** `docs/superpowers/specs/2026-12-13-milestone-3-catalog-rules-design.md`

**Source workbook:** `docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md`

## Global Constraints

- Application `0.4.0`, source specification `0.1.0`, project schema `1`; catalog and rule package revisions are independent version streams.
- Work inline on `dev/0.4.0-incomplete`; keep draft PR #6 draft and unmerged. No owner-PC installation, production release, or approval gate is closed by this plan.
- Never add tables to, change `PRAGMA user_version` of, or migrate the existing project `studio.sqlite`. The new catalog store is `studio.catalog.sqlite` with its own schema and recovery.
- Existing projects without `project.engineering`, existing manual worksheets, and the existing `capacity(used, rating?, discrete?)` and `calculate(project)` adapter behavior must remain valid.
- Committed tests use synthetic documents and products only. Never commit real source PDFs, licensed standards, customer data, credentials, account databases, recovery material, or real source attachments.
- Unknown is never zero, compatible, Not Applicable, or Pass. No substantive NFPA Pass/Fail rule is enabled in this slice; Indiana adoption and lawful standard access remain explicit review findings.
- IPA-4000, PFC-4064, ES-200X, Silent Knight 6700, and HS-24WR remain visible candidates but are disabled until their applicable gates pass. IPA-4000 + HS-24WR is the preferred pairing, not an asserted compatibility fact.
- Published packages are immutable. Corrections and rollback create new revisions; rollback never repoints a project. Project changes require an authorized Manager/admin, active editor lease, expected project revision, and explicit acceptance.
- Use RFC 8785 canonical JSON, UTF-8 bytes, SHA-256, and exclusion of the top-level `digest` field. Decimal values are strings in pure engines and evidence; presentation rounding never feeds thresholds.
- Software tests do not close independent engineering, security, office-workstation, source-review, or release gates. A failed preferred-pairing source gate leaves NAC acceptance open and any substitute requires owner notice and the same evidence gates.
- At each task boundary and before major work, follow `AGENTS.md`. Record the base, IDs, changes, results, decisions, outstanding gates and next action in the changelog, progress, handoff, queue and evidence. Run `npm run status`, `npm run verify` and `git diff --check`. Include the continuity and generated files in each task commit along with its listed paths. Push privately and compare the branch SHA with GitHub. If disconnected, retain the commit locally and reconcile before a normal push. The command examples below list task-specific paths only.
- Run commands in the repository checkout with Node 24.19.0 and PowerShell 7 available. These are the Git Bash settings for the original workstation.

```bash
export PATH="/c/Coding Projects/OnGuardBOS/.tools/node-v24.19.0-win-x64:/c/Coding Projects/OnGuardBOS/.tools/pwsh:$PATH"
export TEMP='C:\Coding Projects\OnGuardBOS\.tmp' TMP='C:\Coding Projects\OnGuardBOS\.tmp'
```

---

## File structure and dependency map

| File | Responsibility | Introduced in |
| --- | --- | --- |
| `shared/canonical.ts` | RFC 8785-safe canonicalization and asynchronous SHA-256 content digests | Task 1 |
| `shared/catalog.ts` | Source, fact, model, compatibility, package, verification, and source-gate contracts | Tasks 1–2 |
| `shared/coverage.ts`, `public/coverage.json` | Strict coverage-row contract and durable research-gap registry | Task 2 |
| `server/catalog.ts` | Separate SQLite store, attachment recovery, drafts, publication, corrections, rollback, and attestations | Tasks 3–4 |
| `server/catalogRecovery.ts`, `scripts/catalog-recovery.mjs` | Integrity-checked catalog backup and non-overwriting restore | Task 3 |
| `server/catalogApi.ts` | Bounded authenticated catalog HTTP routes and typed error mapping | Task 5 |
| `shared/engineering.ts` | Optional schema-1 pins, evidence envelopes, saved runs, and integrity checks | Task 6 |
| `server/engineering.ts` | Project engineering-transition and exact-package validation | Task 6 |
| `shared/electrical.ts` | Existing worksheet adapter plus pure typed Decimal operations | Task 7 |
| `tests/fixtures/electrical.json` | Independent hand-derived expected values and review states | Task 7 |
| `shared/rules.ts` | Rule packages, saved-run rule types, tri-state applicability, five outcomes, and code-profile gaps | Tasks 4 and 8 |
| `src/catalogApi.ts` | Browser API client with typed failures | Task 9 |
| `src/Catalog.tsx`, `src/catalog.css` | Coverage, source, verification, package, review, and comparison UI | Tasks 9 and 11 |
| `src/engineeringActions.ts` | Explicit selection/application, saved runs, and stale-input detection | Task 10 |
| `shared/upgrades.ts` | Read-only package/project impact comparison and upgrade candidate construction | Task 11 |
| `shared/savedCalculations.ts` | Snapshot-only saved-run reproduction and integrity findings | Task 12 |
| `evidence/m3-source-validation.md` | Real-source results without restricted source bytes | Task 13 |

Tasks 1–2 establish shared identities; Tasks 3–5 make them durable and authorized; Task 6 pins them into projects; Tasks 7–8 provide deterministic operations; Tasks 9–11 expose the workflows; Task 12 proves offline restoration; Task 13 validates real candidates; Task 14 records complete verification.

### Before Task 1 · Document access and exact model identity

- [x] After plan approval, use checklist §§1–4 to record lead access, revision history, lawful retention, missing evidence and reviewer availability for all five candidates. Start `evidence/m3-source-validation.md` with the date, blockers and next action for each row. Keep the actual data entry and acceptance exercise in Task 13.
- [x] Reconcile the observed Rev Q of Potter 5403592 and Rev F of 5403638 with the earlier leads. Require separate citations for IPA-4000 coverage in the panel key and HS-24WR coverage in the manufacturer's appliance table. An unresolved identity or unavailable independent reviewer blocks that real assertion. Continue with synthetic tests.
- [x] Confirm the clean baseline, branch and version. Preserve all 14 panel/system and 11 device/accessory targets. Checkpoint this research before starting shared contracts.

### Task 1: Canonical content, source facts, and verification precedence

**Files:**
- Create: `shared/canonical.ts`
- Create: `shared/catalog.ts`
- Create: `tests/catalog.test.mjs`
- Create: `tests/fixtures/catalog.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: `canonicalize(value: unknown): string`, `contentDigest(content: object): Promise<string>`.
- Produces: `verificationStateSchema`, `sourceDocumentSchema`, `sourceLocatorSchema`, `factSchema`, `packagePinSchema`, `catalogPackageSchema`, and inferred `VerificationState`, `SourceDocument`, `Fact`, `CatalogPackage` types.
- Produces: `reviseFact(fact: Fact, patch: Partial<Fact>): Fact` and `summarizeVerification(states: VerificationState[], exactRevisionReviewed = false): VerificationState`.
- Produces: shared synthetic `syntheticSource`, `syntheticFact`, `syntheticModel`, `syntheticPackage`, `syntheticAppliancePackage`, `syntheticCatalogContent`, `syntheticPin`, `syntheticHornStrobe`, `publishSyntheticPackage`, and `unavailableCatalog` test fixtures; these are not production seeds or expected electrical values.

- [x] **Step 1: Write failing canonicalization and verification tests**

Create `tests/catalog.test.mjs` with these cases and synthetic fixtures:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { reviseFact, summarizeVerification, factSchema } from '../shared/catalog.ts'

test('RFC 8785 content digests are stable and exclude only the top-level digest', async () => {
  const a = { revision: 1, decimal: '6.468', nested: { digest: 'retained', b: 2, a: 1 }, digest: 'old' }
  const b = { nested: { a: 1, b: 2, digest: 'retained' }, decimal: '6.468', revision: 1, digest: 'different' }
  assert.notEqual(canonicalize(a), canonicalize(b))
  assert.notEqual(await contentDigest(a), await contentDigest({ ...a, nested: { ...a.nested, digest: 'changed' } }))
  assert.equal(await contentDigest(a), await contentDigest(b))
  assert.match(await contentDigest(a), /^[a-f0-9]{64}$/)
  assert.throws(() => canonicalize({ invalid: 0.1 }), /safe integer|decimal string/)
  assert.throws(() => canonicalize({ invalid: undefined }), /undefined/)
  assert.throws(() => canonicalize('\uD800'), /well-formed/)
})

test('verification precedence exposes conflicts, missing data, and exact review scope', () => {
  assert.equal(summarizeVerification([], true), 'incomplete')
  assert.equal(summarizeVerification(['source-checked', 'conflicting', 'incomplete'], true), 'conflicting')
  assert.equal(summarizeVerification(['source-checked', 'incomplete'], true), 'incomplete')
  assert.equal(summarizeVerification(['source-checked', 'unverified'], true), 'unverified')
  assert.equal(summarizeVerification(['source-checked', 'engineering-reviewed'], true), 'engineering-reviewed')
  assert.equal(summarizeVerification(['source-checked'], false), 'source-checked')
})

test('engineering edits invalidate verification while review-note edits retain it', () => {
  const fact = factSchema.parse({
    id: 'synthetic-fact', revision: 1, subjectId: 'synthetic-model', fieldPath: 'alarmCurrent',
    value: '0.500', unit: 'A', conditions: { waveform: 'filtered-dc', candela: '15' },
    source: { documentId: 'synthetic-doc', revision: 'A', digest: 'a'.repeat(64) },
    locator: { pageLabel: '2', pdfPageIndex: 2, section: null, table: 'Current', figure: null, row: 'Model A', column: '15 cd', note: null },
    excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [],
    extraction: 'manual-transcription', verification: 'source-checked', verifier: 'Reviewer A',
    verifiedAt: '2026-12-13T00:00:00.000Z', reviewNote: 'Checked', supersedes: null, supersededBy: null,
  })
  const note = reviseFact(fact, { reviewNote: 'Second read' })
  assert.equal(note.verification, 'source-checked')
  const changed = reviseFact(fact, { value: '0.600' })
  assert.equal(changed.verification, 'unverified')
  assert.equal(changed.verifier, null)
  assert.equal(changed.verifiedAt, null)
  assert.equal(changed.revision, 2)
  assert.equal(reviseFact(fact, { value: null }).verification, 'incomplete')
  assert.equal(reviseFact(fact, { subjectId: 'another-model' }).verification, 'unverified')
  assert.equal(reviseFact(fact, { fieldPath: 'standbyCurrent' }).verification, 'unverified')
  assert.equal(fact.value, '0.500')
})
```

Also parse a missing-value fact with `value: null` and prove `value: ''`, `value: 'NaN'`, negative unknown quantities, non-finite numbers, unknown object keys, and an empty or whitespace-only pinpoint are rejected. Explicit `'0'` must pass where the fact's numeric contract permits zero. Test that row/column alone cannot identify a source location. Permit a reference with a verified document hash and no local attachment. A missing required locator stays in an incomplete draft.

- [x] **Step 2: Run the tests and confirm the missing contracts fail**

Run: `node --test tests/catalog.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `shared/canonical.ts` and `shared/catalog.ts`.

- [x] **Step 3: Implement canonical JSON and asynchronous SHA-256**

Create `shared/canonical.ts`:

```ts
function stringValue(value: string) {
  if (/[\uD800-\uDFFF]/u.test(value)) throw Error('Canonical strings must be well-formed Unicode')
  return JSON.stringify(value)
}
export function canonicalize(value: unknown): string {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'string') return stringValue(value)
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw Error('Use safe integers or decimal strings, not binary fractions')
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']'
  if (typeof value === 'object' && value) {
    const record = value as Record<string, unknown>
    return '{' + Object.keys(record).sort().map((key) => {
      if (record[key] === undefined) throw Error('Canonical content has undefined at ' + key)
      return stringValue(key) + ':' + canonicalize(record[key])
    }).join(',') + '}'
  }
  throw Error('Unsupported canonical value: ' + typeof value)
}
export async function contentDigest(content: object): Promise<string> {
  if (Array.isArray(content)) throw Error('Expected a record')
  const copy: Record<string, unknown> = { ...content }
  delete copy.digest
  const bytes = new TextEncoder().encode(canonicalize(copy))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
```

Add the RFC 8785 serialization test vector `{"literal":"€","number":1}` and assert `canonicalize({ number: 1, literal: '€' })` returns that exact string. Independently derived with Python `hashlib.sha256(vector.encode('utf-8')).hexdigest()`, its exact UTF-8 SHA-256 is `09c03bcd3882a53c9dff4dd35dae9ca7f2ec480c8652b79ad2830509f5576f4d`; assert that literal expected value rather than generating the expectation with `contentDigest` during the test.

- [x] **Step 4: Implement strict source/fact contracts and state transitions**

In `shared/catalog.ts`, define the following exact shared primitives and schemas with `z.strictObject` for every object:

```ts
import { z } from 'zod'
import { canonicalize } from './canonical.ts'

export const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/)
export const unsignedDecimalSchema = z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/)
export const signedDecimalSchema = z.string().regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/)
export const verificationStateSchema = z.enum([
  'incomplete', 'unverified', 'source-checked', 'conflicting', 'engineering-reviewed',
])
export type VerificationState = z.infer<typeof verificationStateSchema>
export const sourceLocatorSchema = z.strictObject({
  pageLabel: z.string().trim().min(1).max(40).nullable(), pdfPageIndex: z.int().positive().nullable(),
  section: z.string().trim().min(1).max(240).nullable(), table: z.string().trim().min(1).max(240).nullable(),
  figure: z.string().trim().min(1).max(240).nullable(), row: z.string().trim().min(1).max(240).nullable(),
  column: z.string().trim().min(1).max(240).nullable(), note: z.string().trim().min(1).max(240).nullable(),
}).refine((v) => [v.pageLabel, v.pdfPageIndex, v.section, v.table, v.figure, v.note].some((x) => x !== null), 'A pinpoint is required')
export const packagePinSchema = z.strictObject({
  packageId: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/),
  revision: z.int().positive(), digest: sha256Schema,
})
export type PackagePin = z.infer<typeof packagePinSchema>
```

`sourceDocumentSchema` must include `id`, `packageId`, `publisher`, `title`, `documentNumber`, `revision`, nullable `publishedAt`, `effectiveAt`, `ecn`, `landingUrl`, `downloadUrl`, `region`, `applicability`, nullable `originalSha256`, `mediaType`, `byteCount`, `attachmentId`, `retrievedAt`, `retrievalMethod`, `lawfulCacheBasis`, `currentnessCheckedAt`, `currentness`, `verification`, `reviewer`, and `reviewReference`. URLs are HTTPS or null. Preserve the original hash, media type and byte count together whenever known and permitted, even when `attachmentId` is null. Require those three fields for any attachment. Derive cache availability locally by checking the attachment and digest. Preserve source metadata on restore even if the file is absent. Distinguish the source revision digest from the original-byte hash. The field `currentness` is `'current' | 'superseded' | 'not-current' | 'unknown'`.

Use a strict incomplete-draft variant for missing required fields, including a null locator. `factSchema` uses every field exercised in Step 1 and restricts `extraction` to `'manual-transcription' | 'structured-extraction' | 'user-entry'`. A null value requires `verification: 'incomplete'`; Source checked/Engineering reviewed require a non-null value, unit, conditions, exact source identity, pinpoint, verifier, and timestamp. Complete the nested model and assertion schemas in Task 2 before accepting any package. `catalogPackageSchema` contains `kind: z.literal('catalog')`, `id`, `revision`, `sources`, `models`, `compatibility`, `createdAt`, `createdBy`, `reason`, `rollbackOf: z.int().positive().nullable()`, and `digest`. Do not put the digest inside the content being hashed.

Implement the transition functions without mutating their inputs:

```ts
const engineeringKeys = ['subjectId', 'fieldPath', 'value', 'unit', 'conditions', 'source', 'locator', 'applicability', 'exceptions', 'unresolvedQuestions', 'extraction'] as const
export function reviseFact(fact: Fact, patch: Partial<Pick<Fact, typeof engineeringKeys[number] | 'reviewNote'>>): Fact {
  const next = { ...fact, ...patch, revision: fact.revision + 1, supersedes: { id: fact.id, revision: fact.revision } }
  const changed = engineeringKeys.some((key) => canonicalize(next[key]) !== canonicalize(fact[key]))
  if (!changed) return next
  const verification = next.value === null || !next.locator || !next.unit || !next.source || !next.conditions
    ? 'incomplete' : 'unverified'
  return factSchema.parse({ ...next, verification, verifier: null, verifiedAt: null })
}
export function summarizeVerification(states: VerificationState[], exactRevisionReviewed = false): VerificationState {
  if (states.includes('conflicting')) return 'conflicting'
  if (!states.length || states.includes('incomplete')) return 'incomplete'
  if (states.includes('unverified')) return 'unverified'
  if (exactRevisionReviewed && states.every((s) => s === 'source-checked' || s === 'engineering-reviewed')) return 'engineering-reviewed'
  return 'source-checked'
}
```

`reviseFact` uses the `(id, revision)` identity pair throughout this plan; `supersedes` and `supersededBy` are nullable `{ id: string; revision: number }` references. Normalize absent required data to null at the draft boundary. Validate patches against a strict allowlist. Derive Incomplete for missing required conditions or pinpoints, and Unverified for complete new extractions. Only the human comparison operation may grant Source checked. A note edit retains source verification but never carries a professional attestation to another revision. Summarize required facts by ID and include Incomplete for every missing ID.

Create `tests/fixtures/catalog.mjs` with independent synthetic identities. Return fresh records from the factories, treat shared package constants as read-only and clone before edits. Compute each fact's source digest from its own immutable source metadata. Task 4 exercises explicit human verification before publication.

```js
import { contentDigest } from '../../shared/canonical.ts'

export const syntheticSource = (overrides = {}) => ({
  id: 'synthetic-doc', packageId: 'synthetic.catalog', publisher: 'Synthetic Publisher',
  title: 'Synthetic Ratings', documentNumber: 'DOC-1', revision: 'A', publishedAt: null,
  effectiveAt: null, ecn: null, landingUrl: 'https://example.invalid/source', downloadUrl: null,
  region: 'Test', applicability: ['Synthetic Panel A'], originalSha256: 'c'.repeat(64), mediaType: 'application/pdf',
  byteCount: 100, attachmentId: null, retrievedAt: '2026-12-13T00:00:00.000Z',
  retrievalMethod: 'synthetic-fixture', lawfulCacheBasis: 'Synthetic test data only',
  currentnessCheckedAt: '2026-12-13', currentness: 'current', verification: 'source-checked',
  reviewer: 'Reviewer A', reviewReference: 'Synthetic review 1', ...overrides,
})
const sourceRevisionDigest = await contentDigest(syntheticSource())
export const syntheticFact = (overrides = {}) => ({
  id: 'synthetic-current', revision: 1, subjectId: 'synthetic-panel', fieldPath: 'alarmCurrent',
  value: '0.500', unit: 'A', conditions: { waveform: 'filtered-dc', candela: '15' },
  source: { documentId: 'synthetic-doc', revision: 'A', digest: sourceRevisionDigest },
  locator: { pageLabel: '2', pdfPageIndex: 2, section: null, table: 'Ratings', figure: null, row: 'Panel A', column: 'Alarm', note: null },
  excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [], extraction: 'manual-transcription',
  verification: 'source-checked', verifier: 'Reviewer A', verifiedAt: '2026-12-13T00:00:00.000Z',
  reviewNote: 'Compared synthetic row', supersedes: null, supersededBy: null, ...overrides,
})
export const syntheticModel = (overrides = {}) => ({
  id: 'synthetic-panel', revision: 1, manufacturer: 'Synthetic', family: 'Test Family', model: 'Panel A',
  deviceClass: 'panel', lifecycle: 'unknown', region: 'Test', hardwareRevisions: [], firmwareRevisions: [],
  manualRevisions: ['DOC-1 A'], listingFactIds: [], factIds: ['synthetic-current'], facts: [syntheticFact()],
  customOrigin: null, verification: 'source-checked', ...overrides,
})
export function syntheticCatalogContent() {
  return { sources: [syntheticSource()], models: [syntheticModel()], compatibility: [] }
}
const packageWithoutDigest = {
  kind: 'catalog', id: 'synthetic.catalog', revision: 1, ...syntheticCatalogContent(),
  createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture', reason: 'Synthetic fixture', rollbackOf: null,
}
export const syntheticPackage = { ...packageWithoutDigest, digest: await contentDigest(packageWithoutDigest) }
const applianceSource = syntheticSource({ packageId: 'synthetic.appliance', applicability: ['Synthetic Appliance B'] })
const applianceDigest = await contentDigest(applianceSource)
const applianceWithoutDigest = {
  ...packageWithoutDigest, id: 'synthetic.appliance',
  sources: [applianceSource],
  models: [syntheticModel({ id: 'synthetic-hs', model: 'Appliance B', deviceClass: 'notification-appliance', factIds: ['synthetic-current'], facts: [syntheticFact({ subjectId: 'synthetic-hs', source: { documentId: applianceSource.id, revision: applianceSource.revision, digest: applianceDigest }, fieldPath: 'nacCurrent', value: '500', unit: 'mA' })] })],
}
export const syntheticAppliancePackage = { ...applianceWithoutDigest, digest: await contentDigest(applianceWithoutDigest) }
export const syntheticPin = () => ({ packageId: syntheticPackage.id, revision: syntheticPackage.revision, digest: syntheticPackage.digest })
export const syntheticHornStrobe = () => ({ id: crypto.randomUUID(), kind: 'HS', angle: 0, label: 'Synthetic HS', at: { x: 10, y: 10 }, locked: false })
export async function publishSyntheticPackage(store) {
  const draft = store.createDraft({ kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, actor: 'Fixture', reason: 'Synthetic fixture' })
  store.updateDraft(draft.id, 1, syntheticCatalogContent(), 'Fixture')
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared synthetic document and row')
  return store.publishDraft(draft.id, 3, 'Fixture', 'Publish synthetic fixture')
}
export const unavailableCatalog = { getPackage() { const error = Error('source-unavailable'); error.code = 'source-unavailable'; throw error } }
```

Task 12 defines `sealedSyntheticCalculationRun()` locally by calling `sealSnapshot` with a synthetic Task 4 rule definition and Task 7 hand-derived fixture inputs. Later tests import named fixtures from this module rather than redeclaring product identities. Electrical expected values remain only in `tests/fixtures/electrical.json`.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/catalog.test.mjs && npm run check`
Expected: all catalog tests and TypeScript PASS; no real manufacturer source is used.

```bash
git add shared/canonical.ts shared/catalog.ts tests/catalog.test.mjs tests/fixtures/catalog.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: add canonical catalog evidence contracts"
```

### Task 2: Exact equipment compatibility and durable coverage gaps

**Files:**
- Modify: `shared/catalog.ts`
- Create: `shared/coverage.ts`
- Create: `public/coverage.json`
- Create: `tests/compatibility.test.mjs`
- Create: `tests/coverage.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `Fact`, `SourceDocument`, `PackagePin`, and verification schemas from Task 1.
- Produces: `equipmentModelSchema`, `compatibilityAssertionSchema`, `modelGate(model, requiredFactIds)`, `assertionGate(assertion)`, and `evaluateCompatibility(assertions, query)`.
- Produces: `coverageSchema` and a versioned `coverage.json` that later server and browser tasks consume without embedding manufacturer engineering facts.

- [x] **Step 1: Write failing exact-match and coverage tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evaluateCompatibility, assertionGate, modelGate } from '../shared/catalog.ts'
import { coverageSchema } from '../shared/coverage.ts'

const settings = { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' }
const pair = {
  id: 'synthetic-pair', revision: 1, circuitType: 'NAC', settings, prohibition: false,
  participants: [
    { role: 'panel', manufacturer: 'Synthetic', model: 'Panel A', modelRevision: 3 },
    { role: 'appliance', manufacturer: 'Synthetic', model: 'Appliance B', modelRevision: 7 },
  ], requiredModules: [], endOfLineConditions: [], countLimit: 4, currentLimit: { value: '1000', unit: 'mA' },
  factIds: ['synthetic-compatibility-fact'], verification: 'source-checked', conflicts: [],
}
const query = { circuitType: 'NAC', settings, participants: pair.participants,
  modules: [], endOfLineConditions: [], count: 1, current: { value: '500', unit: 'mA' } }

test('only exact source-checked models and conditions can be compatible', () => {
  for (const field of Object.keys(settings)) {
    const partial = { ...settings }
    delete partial[field]
    assert.equal(evaluateCompatibility([pair], { ...query, settings: partial }).state, 'unknown')
  }
  const second = { ...pair, id: 'second', settings: { ...settings, tone: 'alternate', candela: '30' } }
  const mixed = { ...query, settings: { ...settings, candela: '30' } }
  assert.equal(evaluateCompatibility([pair, second], mixed).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, settings: {} }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair, { ...pair, id: 'deny', prohibition: true }], query).state, 'conflicting')
  assert.deepEqual(evaluateCompatibility([pair], query).state, 'compatible')
  assert.equal(evaluateCompatibility([pair], { ...query, settings: { ...settings, waveform: 'fwr' } }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, count: 5 }).state, 'prohibited')
  assert.equal(evaluateCompatibility([pair], { ...query, current: null }).state, 'unknown')
  assert.equal(evaluateCompatibility([{ ...pair, requiredModules: ['module-A'] }], query).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, participants: [{ ...pair.participants[0], model: 'Panel A+' }, pair.participants[1]] }).state, 'unknown')
  assert.equal(evaluateCompatibility([{ ...pair, verification: 'unverified' }], query).state, 'unknown')
  assert.equal(evaluateCompatibility([pair, { ...pair, id: 'conflict', verification: 'conflicting' }], query).state, 'conflicting')
  assert.equal(evaluateCompatibility([{ ...pair, prohibition: true }], query).state, 'prohibited')
})

test('model and pairing gates do not infer capability from family or brand', () => {
  assert.equal(assertionGate({ ...pair, verification: 'unverified' }), 0)
  assert.equal(assertionGate(pair), 3)
  assert.equal(modelGate({ family: 'Synthetic Family' }, ['current']), 0)
})
```

In `tests/coverage.test.mjs`, parse `public/coverage.json` and assert the exact presence of IPA-4000, PFC-4064, ES-200X, 6700, HS-24WR, Potter IPA/AFC/PFC, Fire-Lite ES/MS, Silent Knight 6000, and every production row listed in the source workbook. Assert every first-slice candidate starts `enabled: false`, `gate: 0`, and every row has `lastChecked`, `reviewer`, `missingEvidence`, and `documentLeads` fields. Assert the preferred pair is marked `researchTarget: true` and `compatibilityClaim: false`. Test the API overlay separately in Task 5 with a fresh install, a validated installed package and an unavailable catalog. Updating the workbook alone must never enable a capability.

- [x] **Step 2: Run the tests and confirm missing behavior fails**

Run: `node --test tests/compatibility.test.mjs tests/coverage.test.mjs`
Expected: FAIL because compatibility exports and the coverage registry do not exist.

- [x] **Step 3: Implement model, compatibility, and gate contracts**

Add `EquipmentModel` with `id`, `revision`, `manufacturer`, `family`, `model`, `deviceClass` (`panel | notification-appliance | initiating-device | module | power-supply | accessory`), `lifecycle`, `region`, `hardwareRevisions`, `firmwareRevisions`, `manualRevisions`, `listingFactIds`, `factIds`, `facts`, `customOrigin`, and `verification`. Include typed field paths for electrical settings, capacities, conductors, topology, resistance, capacitance, mounting, and environmental constraints; facts remain decimal strings and no family record supplies facts to a model. Resolve professional review status separately against the exact published digest. Bind each internal model revision to its applicable hardware, firmware, manual and region. Require independent evidence for every asserted capability.

One `CompatibilityAssertion` represents one reviewed combination. Use the Step 1 record and a strict named settings object for each use, including every conditional setting relevant to the cited row. Define `CompatibilityQuery` from the query fixture. Require an explicit value for every applicable field, including modules, end-of-line conditions, count and current when constrained. Only an explicit, documented absence of a restriction permits a null limit. Resolve source references, independent comparison and applicable revisions before passing evidence to the evaluator. Unit-test its matching logic with the synthetic normalized records above.

```ts
export type CompatibilityResult = {
  state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'
  assertionIds: string[]
}
export function evaluateCompatibility(assertions: CompatibilityAssertion[], query: CompatibilityQuery): CompatibilityResult {
  const ids = (rows: CompatibilityAssertion[]) => rows.map((row) => row.id).sort()
  const exact = assertions.filter((a) =>
    sameParticipants(a.participants, query.participants) && a.circuitType === query.circuitType &&
    Object.keys(a.settings).length > 0 && canonicalize(a.settings) === canonicalize(query.settings) &&
    canonicalize(a.requiredModules.slice().sort()) === canonicalize(query.modules.slice().sort()) &&
    canonicalize(a.endOfLineConditions.slice().sort()) === canonicalize(query.endOfLineConditions.slice().sort()))
  const checked = exact.filter((a) => assertionGate(a) >= 3)
  const assertionIds = ids(exact)
  if (exact.some((a) => a.verification === 'conflicting' || a.conflicts.length) ||
      (checked.some((a) => a.prohibition) && checked.some((a) => !a.prohibition)))
    return { state: 'conflicting', assertionIds }
  if (!checked.length) return { state: 'unknown', assertionIds }
  if (checked.some((a) => a.prohibition)) return { state: 'prohibited', assertionIds }
  const limits = checked.map((a) => checkLimits(a, query))
  if (limits.includes('conflicting')) return { state: 'conflicting', assertionIds }
  if (limits.includes('exceeded')) return { state: 'prohibited', assertionIds }
  if (limits.includes('unknown')) return { state: 'unknown', assertionIds }
  return { state: 'compatible', assertionIds: ids(checked) }
}
```

Reject incomplete or malformed settings and missing condition arrays as unknown at the query boundary. For `checkLimits(assertion, query)`, match only the exact covered scope. Compare safe integer counts and Decimal currents in the declared unit. Return `'unknown'` for missing required values or unsupported units, `'exceeded'` for a documented violation, `'conflicting'` for unresolved limits and `'within'` otherwise. Mark contradictory limits for identical scopes as conflicting before evaluation. Test missing modules and end-of-line information, excessive current, unknown applicability and changed participant revisions. Reject duplicate participant roles before matching.

```ts
function sameParticipants(a: CompatibilityParticipant[], b: CompatibilityParticipant[]) {
  if (a.length !== b.length || new Set(a.map((p) => p.role)).size !== a.length || new Set(b.map((p) => p.role)).size !== b.length) return false
  return a.every((left) => b.some((right) => left.role === right.role && left.manufacturer === right.manufacturer && left.model === right.model && left.modelRevision === right.modelRevision))
}
```

`assertionGate` returns 3 only for a complete exact Source checked assertion, 4 for a valid exact-revision professional attestation where required, and 0 otherwise. `modelGate` returns 1 for exact identity and 2 only when every required fact is Source checked/Engineering reviewed with its exact pinpoint; it returns 0 for research leads and 4 only for a valid exact model revision attestation. The required IDs come from a versioned capability definition. Empty required sets, dangling references and a review for another revision cannot qualify. G4 requires the preceding gate and a matching external attestation for the same scope. An isolated matcher test uses already resolved evidence. Include package-level tests with full source, fact and independent comparison records.

- [x] **Step 4: Add the complete owner-visible coverage registry**

`shared/coverage.ts` must strict-parse `{ version: 1, panelTargets, deviceTargets, candidates, pairings }` with no unknown keys. `public/coverage.json` contains only research metadata and official locators, not capacities or compatibility claims. Copy every row and document lead from the source workbook, including all deferred panel/system families and System Sensor, Eaton Wheelock, Gentex, Potter, Space Age Electronics, Altronix, DMP, AES, Telguard, Napco StarLink, and Honeywell CLSS device/accessory targets.

Use stable slugs `potter-ipa-4000`, `potter-pfc-4064`, `fire-lite-es-200x`, `silent-knight-6700`, and `potter-hs-24wr`. Record `enabled: false`, `gate: 0`, `lastChecked: null`, and `reviewer: null` initially. A research gap must never be labelled discontinued, incompatible, or verified.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/catalog.test.mjs tests/compatibility.test.mjs tests/coverage.test.mjs && npm run check`
Expected: all catalog, compatibility, and coverage tests PASS; no candidate becomes enabled.

```bash
git add shared/catalog.ts shared/coverage.ts public/coverage.json tests/compatibility.test.mjs tests/coverage.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: gate exact equipment compatibility"
```

### Task 3: Separate catalog storage, attachment recovery, and verified backup/restore

**Files:**
- Create: `server/catalog.ts`
- Create: `server/catalogRecovery.ts`
- Create: `scripts/catalog-recovery.mjs`
- Create: `tests/catalog-store.test.mjs`
- Create: `tests/catalog-recovery.test.mjs`
- Modify: `.gitignore`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: strict source metadata and package types from Tasks 1–2.
- Produces: `openCatalog(path: string): CatalogStore`, `checkCatalog(path: string): void`, `CatalogStore.integrity(): 'ok'`, and `CatalogStore.close()`.
- Produces: `CatalogStore.stageAttachment(input): Promise<Attachment>`, `CatalogStore.recoverAttachments(): void`, and `CatalogStore.attachmentPath(id): string`.
- Produces: `backupCatalog(store, destination): Promise<CatalogBackup>` and `restoreCatalog(source, destination): Promise<void>`; restore never overwrites an existing destination.

- [x] **Step 1: Write failing isolation, interruption, and recovery tests**

Use temporary directories and synthetic bytes beginning `%PDF-1.7\n`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openCatalog, checkCatalog } from '../server/catalog.ts'
import { backupCatalog, restoreCatalog } from '../server/catalogRecovery.ts'

test('catalog schema is independent and interrupted attachment publication recovers', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-'))
  let store
  t.after(() => {
    try { store?.close() } catch {}
    rmSync(root, { recursive: true, force: true })
  })
  const project = new DatabaseSync(join(root, 'studio.sqlite'))
  project.exec('PRAGMA user_version=1; CREATE TABLE projects(id TEXT)')
  project.close()
  store = openCatalog(join(root, 'studio.catalog.sqlite'))
  const attachment = await store.stageAttachment({ sourceId: 'synthetic-source', bytes: new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF') })
  assert.equal(attachment.state, 'ready')
  assert.equal(store.integrity(), 'ok')
  const db = new DatabaseSync(join(root, 'studio.sqlite'), { readOnly: true })
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1)
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name), ['projects'])
  db.close()
  store.close()
  assert.equal(checkCatalog(join(root, 'studio.catalog.sqlite')), undefined)
})

test('backup verifies database and attachments and restore never overwrites', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-recovery-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  const attachment = await store.stageAttachment({ sourceId: 'synthetic-source', bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF') })
  const backup = join(root, 'backup')
  await backupCatalog(store, backup)
  const restored = join(root, 'restored')
  await restoreCatalog(backup, restored)
  assert.ok(existsSync(join(restored, 'studio.catalog.sqlite')))
  const reopened = openCatalog(join(restored, 'studio.catalog.sqlite'))
  try {
    const original = readFileSync(reopened.attachmentPath(attachment.id))
    assert.deepEqual(original, Buffer.from('%PDF-1.7\n%%EOF'))
  } finally { reopened.close() }
  await assert.rejects(restoreCatalog(backup, restored), /destination exists/)
  const damaged = readFileSync(join(backup, 'manifest.json'))
  writeFileSync(join(backup, 'manifest.json'), damaged.toString().replace(/[a-f0-9]{64}/, '0'.repeat(64)))
  await assert.rejects(restoreCatalog(backup, join(root, 'damaged')), /digest/)
  store.close()
})
```

Add cases that insert a synthetic `staging` attachment with a matching final file and prove `recoverAttachments()` marks it ready; a missing/truncated file remains unavailable and no published package changes. Corrupt a disposable catalog copy and prove `openCatalog` reports a specific integrity error without deleting or renaming it. Prove an empty interrupted initialization leaves either a valid version-1 store or no published packages.

- [x] **Step 2: Run the tests and confirm the store is absent**

Run: `node --test tests/catalog-store.test.mjs tests/catalog-recovery.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for the catalog modules.

- [x] **Step 3: Implement transactional store initialization and attachment recovery**

`openCatalog` opens only the supplied catalog path, sets `PRAGMA journal_mode=WAL`, `synchronous=FULL`, `busy_timeout=3000`, and `foreign_keys=ON`, then runs `PRAGMA integrity_check`. Accept catalog user versions 0 and 1 only. Initialize version 0 in one `BEGIN IMMEDIATE` transaction:

```sql
CREATE TABLE packages(
  kind TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
  content TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
  createdAt TEXT NOT NULL, createdBy TEXT NOT NULL, rollbackOf INTEGER,
  PRIMARY KEY(kind,id,revision)
);
CREATE TABLE drafts(
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
  baseRevision INTEGER NOT NULL, revision INTEGER NOT NULL,
  content TEXT NOT NULL, updatedAt TEXT NOT NULL, updatedBy TEXT NOT NULL, reason TEXT NOT NULL
);
CREATE TABLE attachments(
  id TEXT PRIMARY KEY, sourceId TEXT NOT NULL, state TEXT NOT NULL,
  fileName TEXT NOT NULL, sha256 TEXT NOT NULL, byteCount INTEGER NOT NULL,
  mediaType TEXT NOT NULL, createdAt TEXT NOT NULL
);
CREATE TABLE attestations(
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
  revision INTEGER NOT NULL, digest TEXT NOT NULL, reviewer TEXT NOT NULL,
  gate TEXT NOT NULL CHECK(gate IN ('G3','G4')), subjectDigest TEXT NOT NULL,
  decision TEXT NOT NULL,
  scope TEXT NOT NULL, at TEXT NOT NULL, note TEXT NOT NULL
);
CREATE TABLE audit(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, subject TEXT NOT NULL, reason TEXT NOT NULL,
  outcome TEXT NOT NULL, detail TEXT NOT NULL
);
PRAGMA user_version=1;
```

Attachments live under `<catalog-path>.sources` using `<uuid>.pdf`, never user-supplied filenames. `stageAttachment` accepts only `application/pdf`, at most 16 MiB, a `%PDF-` signature, and a lowercase SHA-256 calculated from actual bytes. Write `<uuid>.pending` with mode `0o600` and `wx`, insert a `staging` row, rename to `<uuid>.pdf`, then mark `ready` in a transaction. On startup, a staging row with exact final bytes/digest becomes ready; otherwise it remains unavailable and is not publishable. Never delete unknown files or a working published attachment.

Expose typed `CatalogError` codes `validation-failed`, `source-unavailable`, `storage-unavailable`, `revision-conflict`, `digest-conflict`, and `not-found` for Task 5. Keep database paths and restricted source text out of audit detail.

- [x] **Step 4: Implement non-overwriting catalog backup and restore**

`backupCatalog` exclusively creates the destination directory, uses Node SQLite `backup()` to write `studio.catalog.sqlite`, runs integrity/user-version checks, copies only ready attachments to `sources/<uuid>.pdf`, and writes `manifest.json` containing each database/attachment SHA-256 and byte count. `restoreCatalog` requires a nonexistent destination, copies into `.pending` files, validates every manifest digest and the restored database before rename, and cleans only its own pending files on failure. Use the attachment list from the backed-up database. Restore `sources/<uuid>.pdf` to `studio.catalog.sqlite.sources/<uuid>.pdf` beside the restored database. Verify every ready row against those bytes and reopen the store before declaring success. A lawful metadata-only reference has no attachment requirement. Test both paths. The command interface is

```bash
node scripts/catalog-recovery.mjs backup "path/to/studio.catalog.sqlite" "new-backup-directory"
node scripts/catalog-recovery.mjs restore "verified-backup-directory" "new-restore-directory"
```

Add `CatalogBackups/` and `*.pending` to `.gitignore`. Do not add automatic retention or synchronization of the live catalog store.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/catalog-store.test.mjs tests/catalog-recovery.test.mjs tests/catalog.test.mjs && npm run check`
Expected: all storage/recovery tests PASS; existing project schema and bytes are unchanged.

```bash
git add server/catalog.ts server/catalogRecovery.ts scripts/catalog-recovery.mjs tests/catalog-store.test.mjs tests/catalog-recovery.test.mjs .gitignore CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: add recoverable separate catalog storage"
```

### Task 4: Immutable drafts, publication, corrections, review, and rollback

**Files:**
- Modify: `server/catalog.ts`
- Modify: `shared/catalog.ts`
- Create: `shared/rules.ts`
- Create: `tests/catalog-packages.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `CatalogStore`, `contentDigest`, package schemas, and catalog error codes from Tasks 1–3.
- Produces: `rulePackageSchema` with independent `kind: 'rules'`, ID, revision, digest, definitions, code-profile metadata, and rollback fields.
- Produces: `createDraft`, `updateDraft`, `getDraft`, `verifyDraftFact`, `publishDraft`, `importPackage`, `rollbackPackage`, `attestPackage`, `listAttestations`, `getPackage`, and `listPackages` on `CatalogStore`.

- [x] **Step 1: Write failing immutability and correction tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { openCatalog } from '../server/catalog.ts'
import { contentDigest } from '../shared/canonical.ts'
import { syntheticCatalogContent, publishSyntheticPackage } from './fixtures/catalog.mjs'

test('publication freezes content and same identity with different digest conflicts', async (t) => {
  const store = openCatalog(':memory:')
  t.after(() => store.close())
  const draft = store.createDraft({ kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, actor: 'admin', reason: 'Initial synthetic source' })
  store.updateDraft(draft.id, 1, syntheticCatalogContent(), 'admin')
  store.verifyDraftFact(draft.id, 2, 'synthetic-current', 'Reviewer A', 'Compared the source and row')
  const published = await store.publishDraft(draft.id, 3, 'admin', 'Publish synthetic draft')
  assert.equal(published.revision, 1)
  assert.equal(published.digest, await contentDigest(published))
  assert.throws(() => store.updateDraft(draft.id, 2, syntheticCatalogContent(), 'admin'), /not-found/)
  await assert.rejects(store.importPackage({ ...published, models: [] }), /digest-conflict/)
  assert.equal((await store.importPackage(published)).digest, published.digest)
})

test('correction, copied custom records, attestation, and rollback retain history', async () => {
  const store = openCatalog(':memory:')
  const published = await publishSyntheticPackage(store)
  const correction = store.createDraft({ kind: 'catalog', packageId: published.id, baseRevision: 1, actor: 'admin', reason: 'Correct current' })
  const changed = syntheticCatalogContent()
  changed.models[0].facts[0].value = '0.600'
  store.updateDraft(correction.id, 1, changed, 'admin')
  assert.equal(store.getDraft(correction.id).content.models[0].facts[0].verification, 'unverified')
  store.verifyDraftFact(correction.id, 2, changed.models[0].facts[0].id, 'Reviewer B', 'Compared synthetic table row 2')
  await store.publishDraft(correction.id, 3, 'admin', 'Publish correction')
  store.attestPackage({ kind: 'catalog', packageId: published.id, revision: 2, digest: store.getPackage('catalog', published.id, 2).digest, subjectDigest: store.getPackage('catalog', published.id, 2).digest, decision: 'reviewed', reviewer: 'Qualified reviewer reference', scope: 'Synthetic arithmetic only', note: 'No product approval' })
  const rollback = await store.rollbackPackage({ kind: 'catalog', packageId: published.id, targetRevision: 1, actor: 'admin', reason: 'Return global default to revision 1 content' })
  assert.equal(rollback.revision, 3)
  assert.equal(rollback.rollbackOf, 1)
  assert.notEqual(rollback.digest, published.digest)
  assert.equal(store.getPackage('catalog', published.id, 1).digest, published.digest)
  assert.equal(store.listAttestations('catalog', published.id, 2).length, 1)
  assert.equal(store.listAttestations('catalog', published.id, 3).length, 0)
})
```

Reuse the synthetic document/product factories in `tests/fixtures/catalog.mjs`; define only test-specific corrections locally. Add stale-draft revision failures, missing-attachment publication failure, copy-with-changed-engineering-content losing verification, audit actor/reason/outcome checks, and proof that rollback does not modify any project pin. Expected values must not be generated by the production digest function except when comparing the independently calculated canonical digest contract from Task 1. Test draft-only storage below G2, one eligible capability alongside an incomplete one, publication of a G3 assertion with two recorded comparisons, metadata-only publication and backup, and imported labels lacking local evidence. Exercise two drafts based on the same package revision. Publishing the second must require a fresh comparison when the first has changed the base.

- [x] **Step 2: Run the tests and confirm publication behavior is absent**

Run: `node --test tests/catalog-packages.test.mjs`
Expected: FAIL because draft/publication methods and the rule-package schema do not exist.

- [x] **Step 3: Implement optimistic drafts and immutable publication**

Add these signatures and transactional behavior:

```ts
store.createDraft(input: {
  kind: 'catalog' | 'rules'; packageId: string; baseRevision: number; actor: string; reason: string
}): PackageDraft
store.updateDraft(id: string, expectedRevision: number, content: DraftContent, actor: string): PackageDraft
store.verifyDraftFact(id: string, expectedRevision: number, factId: string, verifier: string, note: string): PackageDraft
store.publishDraft(id: string, expectedRevision: number, actor: string, reason: string): Promise<CatalogPackage | RulePackage>
```

`createDraft` copies the exact base revision or creates empty strict content at base 0 and sets draft revision 1. `updateDraft` uses a conditional `UPDATE ... WHERE id=? AND revision=?`, increments the draft revision, rechecks strict content, and invalidates verification for every changed fact through `reviseFact`. A new or extracted fact starts Incomplete or Unverified regardless of submitted labels. A changed custom model's identifying/engineering content also loses eligibility for any previous attestation. `verifyDraftFact` requires the actor's source-comparison note and sets only the named complete fact to Source checked with verifier/timestamp; structured-extraction facts require the same human action.

`publishDraft` prepares validated immutable content, awaits `contentDigest` before opening the write transaction, then rechecks draft revision, package base, next revision and attachment state under `BEGIN IMMEDIATE`. Insert the package and audit entry together, and remove only the published draft content. Preserve incomplete capabilities in a separate draft based on the published revision. Abort on conflicts without overwriting work. Apply the same prepare-and-recheck pattern to import and rollback. No asynchronous work runs inside a SQLite write transaction.

Keep G0 in research coverage and G1 or incomplete capabilities in administrative drafts. Publish only eligible G2 capabilities and G3 assertions, with every required reference resolved. Permit an explicitly unresolved code profile as metadata only. Keep the two independent G3 source comparisons separate from G4. Accept structured G3 evidence through the strict draft update, require distinct reviewers, exact content digest and reconciled decisions, and bind it to the published package digest in the same transaction. Require fresh evidence after a relevant edit.

- [x] **Step 4: Implement import conflict, exact review attestation, and rollback-as-new-revision**

```ts
store.importPackage(input: CatalogPackage | RulePackage): Promise<CatalogPackage | RulePackage>
store.rollbackPackage(input: {
  kind: 'catalog' | 'rules'; packageId: string; targetRevision: number; actor: string; reason: string
}): Promise<CatalogPackage | RulePackage>
store.attestPackage(input: {
  kind: 'catalog' | 'rules'; packageId: string; revision: number; digest: string;
  reviewer: string; subjectDigest: string; scope: string; decision: string; note: string
}): ReviewAttestation
```

Import first recalculates the digest; identical ID/revision/digest is an idempotent return, identical ID/revision with different content is `digest-conflict`, and no overwrite occurs. Attestation requires the stored revision and digest to match exactly and records reviewer identity/reference, scope, timestamp, and note; it does not assert that software established the reviewer's qualification. Rollback copies the target content into `max(revision)+1`, sets `rollbackOf`, recalculates digest, records the reason, and copies no attestation or project pin. A digest match establishes content identity only. Validate references and verification evidence for every imported revision. Keep unsupported verification claims in a review draft and never silently rewrite a hashed package. Store G4 attestations outside immutable content, indexed by package identity, digest and reviewed scope. Join these at read time. Corrections and rollback leave historical reviews intact without transferring approval. Recheck eligibility for the new revision.

`shared/rules.ts` defines the independent immutable `rulePackageSchema`, the complete `RuleDefinition` and `CodeProfile` contracts used by later saved runs, `RuleOutcome`, `RuleFinding`, and `RuleInput = { value: string | number | boolean | null; unit: string | null; verification: VerificationState; factId?: string }`; Task 8 adds evaluation without renaming these fields. Its content uses the same canonical digest and revision rules and may contain an unresolved code profile without enabling an adopted-code rule.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/catalog-packages.test.mjs tests/catalog-store.test.mjs tests/catalog-recovery.test.mjs && npm run check`
Expected: all package and storage tests PASS; every published prior digest remains readable.

```bash
git add server/catalog.ts shared/catalog.ts shared/rules.ts tests/catalog-packages.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: publish immutable catalog and rule revisions"
```

### Task 5: Authorized catalog APIs and non-blocking service lifecycle

**Files:**
- Create: `server/catalogApi.ts`
- Modify: `server/api.ts`
- Modify: `server/start.ts`
- Modify: `tests/local-user.mjs`
- Create: `tests/catalog-api.test.mjs`
- Modify: `tests/office.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `CatalogStore` methods and `CatalogError` codes from Tasks 3–4 and existing `accounts().current`, `visible`, and `audit` controls.
- Produces: `handleCatalog(req, res, context): Promise<boolean>` returning true only for recognized `/api/v1/catalog` routes.
- Produces: authenticated read APIs, administrator-only mutation APIs, and catalog status that remains unavailable independently of project storage.

- [x] **Step 1: Write failing API authorization and lifecycle tests**

Use `signedIn` for an administrator and extend `tests/local-user.mjs` with `signedInAs(app, username, password)` that performs the same cookie-probe, password, independent TOTP, and recovery-kit flow without a bypass. Create a read-only User through the real administrator `POST /api/v1/accounts` route, enroll that account with `signedInAs`, then test:

```js
assert.equal((await admin(app.url + '/api/v1/catalog/status')).status, 200)
assert.equal((await viewer(app.url + '/api/v1/catalog/packages')).status, 200)
assert.equal((await viewer(app.url + '/api/v1/catalog/drafts', mutation)).status, 403)
assert.equal((await admin(app.url + '/api/v1/catalog/drafts', { ...mutation, headers: { ...mutation.headers, origin: 'https://other.invalid' } })).status, 403)
assert.equal((await fetch(app.url + '/api/v1/catalog/packages')).status, 401)
assert.equal((await admin(app.url + '/api/v1/catalog/sources', pdfLargerThan16MiB)).status, 413)
assert.equal((await admin(app.url + '/api/v1/catalog/sources', invalidPdfUpload)).status, 400)
```

Publish a synthetic package, then test exact GET, stale draft 409, same-ID/different-digest 409, missing source 503 where appropriate, metadata-only source with no attachment, review-history read and coverage with no package, an installed package and unavailable storage, malformed JSON 400, wrong content type 415, the 61st catalog mutation inside one minute returning 429 while GET remains available, and audit entries without source excerpts. Close and corrupt only the disposable catalog, restart the service, and prove `/api/v1/projects` still works while `/api/v1/catalog/status` returns `available: false` and catalog package reads return 503. Add the same synthetic pinned read, denied mutation, and rate-limit checks to the existing private-HTTPS office test.

- [x] **Step 2: Run the tests and confirm the API is absent**

Run: `node --test tests/catalog-api.test.mjs tests/office.test.mjs`
Expected: FAIL with 404 for `/api/v1/catalog/status` and missing catalog behavior.

- [x] **Step 3: Implement bounded versioned routes**

Implement exactly these routes; unlisted catalog paths return 404 and unsupported methods return 405:

| Method | Route | Access and result |
| --- | --- | --- |
| GET | `/api/v1/catalog/status` | Any authenticated user; availability, integrity, last check, and non-sensitive failure reason |
| GET | `/api/v1/catalog/coverage` | Any authenticated user; static research metadata from the built `dist/coverage.json` plus locally derived capabilities. No installed, validated package means no enabled capability |
| GET | `/api/v1/catalog/packages?kind=catalog\|rules` | Any authenticated user; immutable summaries only |
| GET | `/api/v1/catalog/packages/{kind}/{id}/{revision}` | Any authenticated user; exact immutable package or 404 |
| GET | `/api/v1/catalog/drafts/{id}` | Admin only; exact draft and optimistic revision |
| GET | `/api/v1/catalog/attachments/{id}` | Admin only; verified PDF bytes with `application/pdf`, `nosniff`, no store, and safe UUID filename |
| GET | `/api/v1/catalog/packages/{kind}/{id}/{revision}/attestations` | Admin only. Return G3 comparisons and G4 review history separately, including scope, reviewer, timestamp and digest. |
| POST | `/api/v1/catalog/sources` | Admin only; strict source metadata, lawful-cache basis, and optional base64 PDF up to 16 MiB raw. Support a reference with no attachment and preserve a known hash |
| POST | `/api/v1/catalog/drafts` | Admin only; create a new or correction draft |
| POST | `/api/v1/catalog/packages/import` | Admin only; strict immutable package import with digest/conflict checks |
| PUT | `/api/v1/catalog/drafts/{id}` | Admin only; optimistic draft update |
| POST | `/api/v1/catalog/drafts/{id}/verify` | Admin only; human fact comparison with note |
| POST | `/api/v1/catalog/drafts/{id}/publish` | Admin only; immutable publication |
| POST | `/api/v1/catalog/packages/{kind}/{id}/{revision}/rollback` | Admin only; rollback as new revision |
| POST | `/api/v1/catalog/packages/{kind}/{id}/{revision}/attestations` | Admin only; exact-digest review attestation |

All mutations require the exact service `Origin` and `Content-Type: application/json`. Bound source JSON to 23 MiB and other JSON to 2 MiB. Add a per-account fixed-window mutation limit of 60 accepted catalog mutations per minute; reject later attempts with 429 `rate-limited`, clear expired windows, and never throttle GETs or bypass the limit in office mode. Never fetch a supplied URL from the server; an official URL is metadata only, and the administrator imports lawfully obtained bytes manually. PDF text is never executed or used as instructions. Return structured errors:

```ts
const catalogErrors = {
  unauthenticated: 401, forbidden: 403, 'not-found': 404, method: 405,
  'revision-conflict': 409, 'digest-conflict': 409, 'validation-failed': 400,
  'source-too-large': 413, 'content-type': 415, 'lease-required': 423,
  'rate-limited': 429, 'source-unavailable': 503, 'storage-unavailable': 503,
} as const
```

The response body is `{ error: { code, message } }`; do not return stack traces, database paths, account data, credentials, or licensed excerpts in errors/audit.

- [x] **Step 4: Integrate independent startup and shutdown**

In `server/api.ts`, add optional `catalogPath?: string` after `office?: Office`. Derive the default as `path === ':memory:' ? ':memory:' : join(dirname(path), 'studio.catalog.sqlite')`. Open the catalog after account/project initialization inside a narrow `try/catch`; on catalog failure retain a sanitized status and continue serving projects. Route catalog requests before the project-resource regex, touch sessions for them, and close the catalog in `app.close()` after pending HTTP work. In `server/start.ts`, pass `resolve(dir, 'studio.catalog.sqlite')` explicitly. Existing callers that do not pass the new argument use the derived path.

Do not attach the catalog database to `studio.sqlite`, include it in project archives, or change project backup schedules. Catalog backups use Task 3's separate verified workflow.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/catalog-api.test.mjs tests/catalog-packages.test.mjs tests/office.test.mjs tests/projects.test.mjs && npm run check`
Expected: all authorization, lifecycle, standalone, and office checks PASS; catalog corruption does not block projects.

```bash
git add server/catalogApi.ts server/api.ts server/start.ts tests/local-user.mjs tests/catalog-api.test.mjs tests/office.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: expose authorized versioned catalog APIs"
```

### Task 6: Schema-1 project pins, evidence snapshots, and integrity transitions

**Files:**
- Create: `shared/engineering.ts`
- Create: `server/engineering.ts`
- Modify: `shared/design.ts`
- Modify: `server/api.ts`
- Create: `tests/engineering.test.mjs`
- Modify: `tests/projects.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `PackagePin`, equipment/source/compatibility snapshots, `contentDigest`, and catalog store reads from Tasks 1–5.
- Produces: `engineeringSchema`, `sealSnapshot(content)`, `verifySnapshot(envelope)`, `verifyEngineeringIntegrity(engineering)`, and `validateEngineeringTransition(before, after, catalog)`.
- Produces: optional `project.engineering` while `schema` remains literal `1`.

- [x] **Step 1: Write failing backward-compatibility and snapshot-integrity tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, projectSchema } from '../shared/design.ts'
import { sealSnapshot, verifySnapshot, verifyEngineeringIntegrity } from '../shared/engineering.ts'
import { validateEngineeringTransition } from '../server/engineering.ts'
import { syntheticModel, syntheticSource, syntheticPin, unavailableCatalog } from './fixtures/catalog.mjs'

test('old schema-1 projects remain unchanged and snapshots are content addressed', async () => {
  const old = makeProject('Legacy')
  assert.equal(projectSchema.safeParse(old).success, true)
  assert.equal('engineering' in old, false)
  const envelope = await sealSnapshot({
    selectionId: 'selection-1', package: syntheticPin(), model: syntheticModel(),
    sources: [syntheticSource()], compatibility: [], target: { kind: 'worksheet', id: old.id },
    appliedFields: [], appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: 'Fixture',
  })
  assert.equal((await verifySnapshot(envelope)).valid, true)
  const corrupted = { ...envelope, content: { ...envelope.content, model: { ...envelope.content.model, model: 'Changed' } } }
  assert.equal((await verifySnapshot(corrupted)).valid, false)
  const engineering = { catalogPackages: [syntheticPin()], rulePackages: [], selections: [corrupted], calculationRuns: [] }
  assert.ok((await verifyEngineeringIntegrity(engineering)).some((finding) => finding.code === 'snapshot-digest-mismatch'))
})

test('new pins require exact installed packages but unchanged snapshots survive catalog absence', async () => {
  const before = { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }
  const after = { ...before, catalogPackages: [syntheticPin()] }
  await assert.rejects(validateEngineeringTransition(before, after, unavailableCatalog), /source-unavailable/)
  await assert.doesNotReject(validateEngineeringTransition(after, { ...after }, unavailableCatalog))
})
```

Also reject unknown engineering fields, selection/run duplicate IDs, invalid package digest pins, missing selected source pinpoints, edited saved-run content with the original digest, and implicit numeric inputs in saved runs. Prove a project containing valid engineering parses with `schema: 1` and an unknown schema `2` still fails. Exercise a malformed historical envelope separately from a structurally valid envelope with a wrong digest. In both cases preserve access for diagnosis and export while suppressing affected passing results.

- [x] **Step 2: Run the tests and confirm the project extension is absent**

Run: `node --test tests/engineering.test.mjs tests/projects.test.mjs`
Expected: FAIL because `shared/engineering.ts` does not exist and strict project parsing rejects `engineering`.

- [x] **Step 3: Implement strict engineering envelopes and integrity findings**

Define these exact records:

```ts
export type SnapshotEnvelope<T> = { content: T; digest: string }
export type SelectionContent = {
  selectionId: string; package: PackagePin; model: EquipmentModel;
  sources: SourceDocument[]; compatibility: CompatibilityAssertion[];
  target: { kind: 'worksheet' | 'device' | 'route'; id: string };
  appliedFields: { path: string; factId: string; previousValue: string | null; previousSource: string | null }[];
  appliedAt: string; appliedBy: string;
}
export type Engineering = {
  catalogPackages: PackagePin[]; rulePackages: PackagePin[];
  selections: SnapshotEnvelope<SelectionContent>[];
  calculationRuns: SnapshotEnvelope<CalculationRun>[];
  codeProfile?: CodeProfile;
  historicalWorksheetIds?: string[]; // original worksheet targets of validated historical copies
}
```

Import `RuleDefinition`, `RuleFinding`, `RuleInput`, and `CodeProfile` from `shared/rules.ts` (created in Task 4). Define `IntegrityFinding` as `RuleFinding & { code: string }`. `CalculationRun` contains `runId`, `createdAt`, `createdBy`, `inputDigest`, `context: RunContext`, `inputs: Record<string, RuleInput>`, `units: Record<string, string>`, `formulaIds`, `ruleDefinitions: RuleDefinition[]`, `sourceFacts`, `manualOverrides`, `assumptions`, `outputs`, `findings: RuleFinding[]`, and `reviewReferences`. Every numeric input value remains a decimal string or integer count inside `RuleInput`; each input's unit must match `units[path]`. `CodeProfile` contains jurisdiction, project date, adopted edition/amendments/effective dates/evidence as nullable fields and `verification`; an unresolved profile cannot enable a substantive adopted-code rule.

Define `RunContext` with exact `catalogPackages` and `rulePackages` pins, referenced selection IDs and envelope digests, model/fact IDs and revisions, source digests, assertion IDs/revisions, named settings, assignments, route and calibration evidence, the code profile or null, and operation versions. Canonicalize measurements to decimal strings at the boundary. Include only dependencies of that run. Keep previous context immutable across upgrades. Export `runInputDigest({ inputs, units, context, manualOverrides, assumptions })` using `contentDigest` on just those five fields. Use the same projection for creation, staleness, server validation and replay. Define `integrityFinding(code, explanation)` here as a complete diagnostic `RuleFinding` with code, empty outputs and reference lists, a snapshot integrity basis and Requires Professional Review. Use the rule ID `studio.integrity` for these findings.

Implement:

```ts
export async function sealSnapshot<T>(content: T): Promise<SnapshotEnvelope<T>> {
  return { content, digest: await contentDigest({ content }) }
}
export async function verifySnapshot<T>(envelope: SnapshotEnvelope<T>): Promise<{ valid: boolean; finding?: IntegrityFinding }> {
  const expected = await contentDigest({ content: envelope.content })
  return expected === envelope.digest
    ? { valid: true }
    : { valid: false, finding: integrityFinding('snapshot-digest-mismatch', 'Saved evidence digest does not match its content.') }
}
```

Use Zod strict schemas for every nested record and asynchronous digest checks outside Zod. `verifyEngineeringIntegrity` returns visible findings rather than throwing, so a restored corrupted project can open read-only for export/diagnosis. Add `engineering: engineeringSchema.optional()` to `projectSchema`; do not alter `makeProject()` or existing stored rows. For stored records, parse the legacy project separately before validating optional engineering data. A malformed engineering envelope returns a diagnostic read-only view with the original evidence available for export. Keep the normal write schema strict. Never silently strip the evidence and resave.

- [x] **Step 4: Enforce package validation only for changed engineering**

`validateEngineeringTransition(before, after, catalog)` handles absent engineering on both sides as an unchanged legacy save. Otherwise represent an absent side with empty arrays, then strict-parse the proposed evidence and verify every selection/run digest. If `canonicalize(before) === canonicalize(after)`, it permits unrelated project edits without the global catalog. For added/changed catalog or rule pins, it loads the exact package ID/revision and compares the stored digest; missing packages produce `source-unavailable`, mismatches produce `digest-conflict`, and stale project saves remain the existing 409 path. For changed selections, it verifies the exact model revision and every selected compatibility assertion against the pinned immutable package. At this checkpoint changed engineering must have an empty `calculationRuns` array; Task 10 adds deterministic run reproduction through `evaluateRulePackage` before permitting newly appended runs, and Task 12 wraps the same behavior for snapshot-only restoration. Allow no edits or removals of earlier runs in normal append operations. Handle exact history restoration separately from new selections. For new pins or selections explicitly check Manager/admin authority and the active lease.

Read the exact base snapshot, prepare and await engineering validation before `BEGIN IMMEDIATE`, then recheck identity, permissions, lease, expected revision and the validated base in the synchronous project write transaction. Reject a changed base with 409. Apply the same transition rules to staged edits and recovery. Reuse only validated immutable package content. Normal saves cannot use the separate historical import path introduced in Task 12. GET, history and archive reads report integrity failures without substituting current catalog values.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/engineering.test.mjs tests/projects.test.mjs tests/archives.test.mjs && npm run check`
Expected: old projects and archives pass unchanged; new pins and corrupted snapshots follow the explicit gates.

```bash
git add shared/engineering.ts server/engineering.ts shared/design.ts server/api.ts tests/engineering.test.mjs tests/projects.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: pin project evidence within schema one"
```

### Task 7: Pure Decimal electrical operations and independent fixtures

**Files:**
- Modify: `shared/electrical.ts`
- Create: `tests/fixtures/electrical.json`
- Create: `tests/electrical-typed.test.mjs`
- Modify: `tests/electrical.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: unsigned/signed decimal-string contracts from Task 1.
- Produces: `batteryCapacity(input)`, `continuousCapacity(input)`, `discreteCapacity(input)`, and `radialNacDrop(input)` returning canonical decimal strings/integers plus structured findings.
- Preserves: `capacity(used: number | null, rating?: number, discrete = false)` and `calculate(project)` numeric adapter behavior for the existing worksheet.

- [x] **Step 1: Add independent hand-derived fixtures before implementation**

Create `tests/fixtures/electrical.json` with one record per operation. Every record has `fixtureId`, `formulaId`, `source`, `inputs`, `units`, `assumptions`, `derivation`, `expected`, `expectedFindings`, `reviewer`, and `limitations`. Use these exact values:

1. `battery-hand-derived-example`: standby `0.2 A × 24 h = 4.8 Ah`; alarm `0.6 A × 10 min ÷ 60 = 0.1 Ah`; raw `4.9 Ah`; factor `1.2` gives `5.88 Ah`; separate Studio reserve `0.588 Ah`; required `6.468 Ah`.
2. `continuous-hand-derived-example`: limit `2 A`, used `1.5 A`; reserve `0.2 A`; usable `1.8 A`; remaining `0.3 A`. Hand-author the Task 12 expected Pass finding for `studio.continuous` with these outputs, true applicability, the synthetic rule explanation and empty missing, conflict, source and review lists. Do not call the evaluator to prepare it. Include the unit on all capacity outputs.
3. `discrete-hand-derived-example`: limit `159`, used `143`; `ceil(15.9) = 16` reserved; usable `143`; remaining `0`.
4. `radial-hand-derived-example`: plan `200 ft`, extra `20 ft`, resistance `18 Ω/1000 ft`, load `500 mA`, source `24 V`, minimum `20 V`; one-way `220 ft`; loop `7.92 Ω`; drop `3.96 V`; end `20.04 V`; margin `0.04 V`.

Set each reviewer to `{ "identity": null, "status": "Pending", "reviewedAt": null }`; arithmetic tests do not fabricate professional review. The `source` for battery/radial formulas references the existing Potter training manual sections already documented in `ENGINEERING.md`; the Studio reserve source references `MASTER_PROMPT.md` line 263. These are formula references, not product-rating evidence.

- [x] **Step 2: Write failing exact-output and boundary tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { batteryCapacity, continuousCapacity, discreteCapacity, radialNacDrop } from '../shared/electrical.ts'
const fixtures = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))

test('independent battery hand calculation is exact', () => {
  const f = fixtures.find((f) => f.fixtureId === 'battery-hand-derived-example')
  const result = batteryCapacity(f.inputs)
  assert.deepEqual(result.values, f.expected)
  assert.equal(result.values.requiredAh, '6.468')
})
test('capacity and radial examples match independent derivations', () => {
  for (const [name, fn] of [['continuous-hand-derived-example', continuousCapacity], ['discrete-hand-derived-example', discreteCapacity], ['radial-hand-derived-example', radialNacDrop]]) {
    const f = fixtures.find((f) => f.fixtureId === name)
    assert.deepEqual(fn(f.inputs).values, f.expected)
  }
})
test('boundaries, explicit zero, and unknown input are distinct', () => {
  assert.equal(continuousCapacity({ used: '1.8', limit: '2', unit: 'A' }).values.remaining, '0')
  assert.equal(continuousCapacity({ used: '1.8000000000000001', limit: '2', unit: 'A' }).values.remaining, '-0.0000000000000001')
  const radial = { planFt: '200', extraFt: '20', ohmsPer1000Ft: '18', loadmA: '500', sourceV: '24', minimumV: '20.04', radialConfirmed: true, assignmentsResolved: true }
  assert.equal(radialNacDrop(radial).values.marginV, '0')
  assert.equal(radialNacDrop({ ...radial, extraFt: '0' }).values.marginV, '0.4')
  assert.equal(radialNacDrop({ planFt: '200', extraFt: '20', ohmsPer1000Ft: '18', loadmA: '500', sourceV: '24', minimumV: '20.0400000000000001', radialConfirmed: true, assignmentsResolved: true }).values.marginV, '-0.0000000000000001')
  const missing = batteryCapacity({ standbyA: null, standbyHours: '24', alarmA: '0.6', alarmMinutes: '10', factor: '1.2' })
  assert.equal(missing.values.requiredAh, null)
  assert.ok(missing.findings.some((f) => f.code === 'missing-input' && f.path === 'standbyA'))
  for (const path of ['standbyHours', 'alarmMinutes']) {
    const result = batteryCapacity({ standbyA: '0.2', standbyHours: '24', alarmA: '0.6', alarmMinutes: '10', factor: '1.2', [path]: null })
    assert.equal(result.values.requiredAh, null)
    assert.ok(result.findings.some((f) => f.code === 'missing-input' && f.path === path))
  }
  const zero = continuousCapacity({ used: '0', limit: '2', unit: 'A' })
  assert.equal(zero.values.used, '0')
})
```

Add unconfirmed-radial, unresolved-assignment, missing-resistance, invalid-unit, negative-input, empty-string, non-canonical decimal, and just-above/below discrete-boundary tests. Existing `tests/electrical.test.mjs` must remain unchanged except for adapter-specific assertions needed to prove number-to-decimal conversion occurs once at its boundary.

- [x] **Step 3: Run the tests and confirm typed operations are missing**

Run: `node --test tests/electrical-typed.test.mjs tests/electrical.test.mjs`
Expected: FAIL because the four typed exports do not exist; the independent JSON remains the expected-value authority.

- [x] **Step 4: Implement complete pure operations with no implicit zero**

Use `Decimal` with precision 40 and `toFixed()` for canonical strings. `decimalInput(value, path, positive = false)` returns null plus a structured finding for null/undefined/empty, and rejects invalid/negative/non-canonical input. All returned numeric decimal values are strings; no `Number()` or `toNumber()` occurs in these functions. Exact result shapes:

```ts
export type CalculationFinding = { code: 'missing-input' | 'invalid-input' | 'unsupported-condition'; path: string; message: string }
export type TypedResult<T> = { inputs: unknown; values: T; findings: CalculationFinding[]; formulaId: string }
export function batteryCapacity(input: {
  standbyA: string | null; standbyHours: string | null; alarmA: string | null;
  alarmMinutes: string | null; factor: string | null
}): TypedResult<{
  standbyAh: string | null; alarmAh: string | null; rawAh: string | null;
  adjustedAh: string | null; studioReserveAh: string | null; requiredAh: string | null
}>
export function continuousCapacity(input: {
  used: string | null; limit: string | null; unit: 'A' | 'mA'
}): TypedResult<{
  used: string | null; limit: string | null; reserve: string | null;
  usable: string | null; remaining: string | null; unit: 'A' | 'mA'
}>
export function discreteCapacity(input: {
  used: number | null; limit: number | null
}): TypedResult<{
  used: number | null; limit: number | null; reserve: number | null;
  usable: number | null; remaining: number | null; unit: 'count'
}>
export function radialNacDrop(input: {
  planFt: string | null; extraFt: string | null; ohmsPer1000Ft: string | null;
  loadmA: string | null; sourceV: string | null; minimumV: string | null;
  radialConfirmed: boolean; assignmentsResolved: boolean
}): TypedResult<{
  oneWayFt: string | null; loopOhms: string | null; dropV: string | null;
  endV: string | null; marginV: string | null
}>
```

Implement the formulas exactly:

```ts
const standbyAh = standbyA && standbyHours ? standbyA.times(standbyHours) : null
const alarmAh = alarmA && alarmMinutes ? alarmA.times(alarmMinutes).div(60) : null
const rawAh = standbyAh && alarmAh ? standbyAh.plus(alarmAh) : null
const adjustedAh = rawAh && factor ? rawAh.times(factor) : null
const studioReserveAh = adjustedAh ? adjustedAh.times('0.1') : null
const requiredAh = adjustedAh && studioReserveAh ? adjustedAh.plus(studioReserveAh) : null

const reserve = limit ? limit.times('0.1') : null
const usable = limit && reserve ? limit.minus(reserve) : null
const remaining = usable && used ? usable.minus(used) : null
const discreteReserve = limit === null ? null : (limit - limit % 10) / 10 + (limit % 10 === 0 ? 0 : 1)

const oneWayFt = planFt && extraFt ? planFt.plus(extraFt) : null
const loopOhms = oneWayFt && ohmsPer1000Ft ? oneWayFt.times(ohmsPer1000Ft).div(500) : null
const dropV = loopOhms && loadmA ? loopOhms.times(loadmA).div(1000) : null
const endV = sourceV && dropV ? sourceV.minus(dropV) : null
const marginV = endV && minimumV ? endV.minus(minimumV) : null
```

Guard every optional operation so missing input does not invoke Decimal with null. `radialConfirmed` or `assignmentsResolved` false returns all computed values null and an `unsupported-condition` finding. Continuous/discrete values permit explicit zero; durations, resistance, and voltage inputs use the positivity rules in the specification. Discrete inputs must be safe nonnegative integers and reserve uses integer ceiling, not binary `Math.ceil(limit / 10)`.

- [x] **Step 5: Adapt the legacy worksheet only at its numeric boundary and verify**

Keep the old exported signatures. Convert each existing finite saved number with `new Decimal(value).toFixed()` in one adapter, call the typed functions, then convert display results back to numbers only for the legacy React adapter. Do not use those rounded/display numbers in the typed engine or saved calculation runs. The existing manual worksheet's behavior and issue messages must remain intact. Preserve the exact decimal input and unit in the selection and run. Never reconstruct those values from the numeric display fields. Round-trip the near-boundary case through the UI, save, reload and archive.

Run: `node --test tests/electrical-typed.test.mjs tests/electrical.test.mjs && npm run check`
Expected: all independent fixtures, exact boundaries, and original electrical tests PASS.

```bash
git add shared/electrical.ts tests/fixtures/electrical.json tests/electrical-typed.test.mjs tests/electrical.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: add typed decimal electrical operations"
```

### Task 8: Versioned rule evaluation, five outcomes, and unresolved code profiles

**Files:**
- Modify: `shared/rules.ts`
- Modify: `shared/electrical.ts` (re-export pure operations without worksheet dependency cycles)
- Create: `shared/electricalOperations.ts`
- Create: `tests/rules.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: typed electrical functions from Task 7, source verification from Task 1, and the immutable rule envelope from Task 4.
- Produces: `RuleDefinition`, `RuleOutcome`, `CodeProfile`, `evaluateApplicability`, `evaluateRule`, `evaluateRulePackage`, and `codeProfileFindings`.
- Produces: deterministic named operations only; no `eval`, downloaded expression execution, or hard-coded NFPA edition/rule.

- [x] **Step 1: Write failing five-outcome and precedence tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateRule, codeProfileFindings } from '../shared/rules.ts'

const base = {
  id: 'studio.continuous', packageId: 'studio.electrical', revision: 1, digest: 'a'.repeat(64),
  title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
  inputs: {
    used: { type: 'decimal', unit: 'A', sourceRequired: false },
    limit: { type: 'decimal', unit: 'A', sourceRequired: false },
  }, applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
  threshold: { output: 'remaining', comparison: 'gte', value: '0' },
  explanation: 'Studio policy, not law or a manufacturer limit.', sourceLocators: [],
  professionalReview: 'none', verification: 'source-checked',
}
Object.assign(base, { jurisdiction: null, adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [] })
const values = (used, limit = '2') => ({ used: { value: used, unit: 'A', verification: 'source-checked' }, limit: { value: limit, unit: 'A', verification: 'source-checked' } })

test('five outcomes and unknown handling are explicit', () => {
  assert.equal(evaluateRule(base, values('1.8')).outcome, 'Pass')
  assert.equal(evaluateRule(base, values('1.9')).outcome, 'Fail')
  assert.equal(evaluateRule({ ...base, applicability: { op: 'never' } }, values(null)).outcome, 'Not Applicable')
  assert.equal(evaluateRule(base, values(null)).outcome, 'Insufficient Information')
  assert.equal(evaluateRule({ ...base, applicability: { op: 'eq', path: 'jurisdiction', value: 'Indiana' } }, values('1.8')).outcome, 'Requires Professional Review')
})
test('known failure, conflicts, exceptions, and mandatory review cannot be hidden', () => {
  assert.equal(evaluateRule({ ...base, professionalReview: 'required' }, values('1.9')).outcome, 'Fail')
  assert.equal(evaluateRule({ ...base, professionalReview: 'required' }, values('1.8')).outcome, 'Requires Professional Review')
  assert.equal(evaluateRule(base, { ...values('1.8'), limit: { value: '2', unit: 'A', verification: 'conflicting' } }).outcome, 'Requires Professional Review')
  assert.equal(evaluateRule({ ...base, exceptions: [{ description: 'Unresolved exception', resolved: false }] }, values('1.8')).outcome, 'Requires Professional Review')
})
test('unresolved Indiana profile creates a gap, never a substantive code rule', () => {
  const findings = codeProfileFindings({ jurisdiction: 'Indiana', projectDate: '2026-12-13', adoptedEdition: null, amendments: [], effectiveDates: [], evidence: [], verification: 'unverified' })
  assert.ok(findings.some((f) => f.outcome === 'Requires Professional Review'))
  assert.ok(findings.every((f) => !f.message.includes('NFPA 72 requires')))
})
```

Add a package-level test proving one rule's known Fail remains Fail while a separate rule is Insufficient Information, plus tests for all five outcome counts, invalid units, unknown operation version, explicit zero, conflicting source, exact-boundary Pass, just-below-boundary Fail, and deterministic output across repeated calls. Use synthetic package IDs and no manufacturer or statutory facts. With a synthetic raw limit of 2 A and 1.9 A used, require a passing raw comparison and a failing Studio comparison at 1.8 A. Compare manufacturer limits against raw demand, never against the reserved amount. Test that a raw violation and missing unrelated information remain visible together.

- [x] **Step 2: Run the tests and confirm rule evaluation is absent**

Run: `node --test tests/rules.test.mjs`
Expected: FAIL because rule contracts/evaluators do not exist.

- [x] **Step 3: Implement strict rule contracts and tri-state applicability**

`RuleDefinition` includes the Step 1 fields plus `jurisdiction`, `adoptedEdition`, `amendments`, `effectiveApplicability`, and `sourceFactIds`. `kind` is `'manufacturer-constraint' | 'adopted-code' | 'studio-policy'`. Operations are only `'battery-capacity' | 'continuous-capacity' | 'discrete-capacity' | 'radial-nac-drop'`, each with operation version 1. Resolve exact-scope reviews outside the package. Use independent rule content digests and keep the enclosing package digest in its pin to avoid a circular hash. Threshold comparisons are `lt | lte | eq | gte | gt` against decimal-string outputs. Applicability is a recursive strict union:

```ts
type Applicability =
  | { op: 'always' } | { op: 'never' }
  | { op: 'eq'; path: string; value: string | number | boolean | null }
  | { op: 'and' | 'or'; args: Applicability[] }
  | { op: 'not'; arg: Applicability }
```

`evaluateApplicability(expression, context)` returns `true | false | 'unknown'`; a missing path is unknown, `and` applies three-valued logic, `or` applies three-valued logic, and unknown never becomes false. Preserve the evaluated applicability basis in every result.

- [x] **Step 4: Implement outcome precedence and separated rule kinds**

`evaluateRule` returns `{ ruleId, code?, outcome, outputs, missing, conflicts, applicabilityBasis, explanation, sourceReferences, reviewReferences }`. Use this exact order:

1. Resolved false applicability returns Not Applicable with its basis.
2. Unknown applicability, unresolved exception, unknown operation version, or conflicting evidence returns Requires Professional Review unless a sufficiently evidenced known predicate already establishes Fail.
3. Invoke only the named operation/version with typed inputs. Missing/invalid required predicate inputs produce Insufficient Information unless a known Fail was established.
4. A resolved threshold violation returns Fail even if unrelated information is missing or review remains mandatory.
5. Mandatory professional review or unresolved mandatory source checking returns Requires Professional Review.
6. A resolved true threshold with all required evidence returns Pass.

`evaluateRulePackage` retains every result and counts all five outcomes; it does not collapse Fail/Insufficient Information/Requires Professional Review into a single passing badge. Manufacturer constraints, adopted-code rules, and Studio policy remain separate records and findings. `codeProfileFindings` returns explicit missing adoption/lawful-source/professional-mapping findings for unresolved profiles. Do not seed an Indiana edition or any substantive NFPA threshold. Return numeric outputs for raw use and raw limit as well as the separate policy calculation. A manufacturer threshold uses its own checked, versioned limit. Keep unsupported adopted-code rules inactive even when importing a package.

- [x] **Step 5: Run focused verification and commit**

Run: `node --test tests/rules.test.mjs tests/electrical-typed.test.mjs tests/catalog-packages.test.mjs && npm run check`
Expected: all five-outcome, fixture, and immutable-package tests PASS with zero adopted-code claims.

```bash
git add shared/rules.ts shared/electrical.ts shared/electricalOperations.ts tests/rules.test.mjs CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: evaluate traceable five-outcome rules"
```

### Task 9: Catalog coverage, source verification, and administrator package UI

**Files:**
- Create: `src/catalogApi.ts`
- Create: `src/Catalog.tsx`
- Create: `src/catalog.css`
- Modify: `src/main.tsx`
- Modify: `src/ui.tsx`
- Create: `tests/catalog.spec.ts`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: Task 5 APIs and Task 2 coverage/source-gate summaries.
- Produces: browser `catalogRequest<T>(path, init?)`, typed `CatalogApiError`, and `<Catalog user={user} close={close} />`.
- Produces: read-only coverage/package inspection for all authenticated users and administrator-only source/draft/verification/publication workflows.

- [x] **Step 1: Write failing browser scenarios using synthetic sources**

`tests/catalog.spec.ts` uses the existing signed-in fixture and creates only synthetic documents/products through real APIs. Cover this primary flow:

```ts
await page.getByRole('button', { name: 'Catalog', exact: true }).click()
await expect(page.getByRole('heading', { name: 'Manufacturer coverage' })).toBeVisible()
await expect(page.getByText('Potter IPA-4000', { exact: true })).toBeVisible()
await expect(page.getByText('Research lead', { exact: true }).first()).toBeVisible()
await expect(page.getByRole('button', { name: 'Select IPA-4000' })).toBeDisabled()
await page.getByRole('button', { name: 'New source draft' }).click()
await page.getByLabel('Lawful cache basis').fill('Synthetic test document created for this run')
await page.getByLabel('Source PDF').setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: syntheticPdf })
await page.getByRole('button', { name: 'Attach source' }).click()
await page.getByLabel('Exact model').fill('Synthetic Panel A')
await page.getByLabel('Alarm current').fill('0.500')
await page.getByLabel('Page label').fill('2')
await page.getByLabel('Table and row').fill('Electrical ratings / Panel A')
await page.getByRole('button', { name: 'Mark Source checked' }).click()
await page.getByLabel('Source comparison note').fill('Compared synthetic value, unit, conditions, and table row')
await page.getByRole('button', { name: 'Confirm source check' }).click()
await page.getByRole('button', { name: 'Publish revision' }).click()
await expect(page.getByText('Source checked', { exact: true })).toBeVisible()
```

Add scenarios for structured-extraction drafts remaining Unverified, editing a value resetting verification, conflicting facts taking precedence, incomplete pinpoints disabling selection, no external request when entering an official URL, missing original attachment labelled separately from derived evidence, non-admin read-only access, and a failed publish leaving the draft recoverable after reload. Do not assert a real candidate becomes enabled from a synthetic document. Include a large synthetic PDF with a manual pinpoint on page 101, a reference without cached bytes, review-history retrieval and a synthetic rule package created before any catalog selection. Fill every required source, unit, setting and publication field before the illustrated actions.

- [x] **Step 2: Build the current client and confirm the workflow fails**

Run: `npm run build && npx playwright test tests/catalog.spec.ts`
Expected: FAIL because the Catalog command and source workflow do not exist. The build is required because Playwright serves `dist`.

- [x] **Step 3: Implement the typed browser client and coverage view**

`src/catalogApi.ts` prefixes `/api/v1/catalog`, sends same-origin JSON, decodes typed errors, and never silently retries a mutation:

```ts
export class CatalogApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
export async function catalogRequest<T>(path = '', init: RequestInit = {}): Promise<T> {
  const response = await fetch('/api/v1/catalog' + path, init)
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new CatalogApiError(response.status, body.error?.code || 'request-failed', body.error?.message || 'Catalog request failed. Preserve the draft and try again.')
  return body as T
}
```

Add a top-level **Catalog** button available to every signed-in role. `Catalog.tsx` has **Coverage**, **Sources & facts**, **Packages**, and **Review history** tabs. Coverage loads `public/coverage.json` through the API aggregate and displays all prioritized/deferred rows, exact enabled models, verified capabilities, missing documents, conflicts, reviewer, last-checked date, and gate. Research gaps and disabled candidates are explicit; no empty row is removed.

- [x] **Step 4: Implement lawful source, human verification, and immutable revision controls**

The administrator flow provides source attachment or lawful reference, editable strict draft facts, exact pinpoint/conditions fields, per-fact comparison note, staged old/new comparison, publish reason, immutable package import through `/packages/import`, and exact-revision attestation. A URL field performs no fetch. File selection shows byte count and calculated browser SHA-256 before upload; require a lawful-cache basis. Optional browser PDF.js extraction is cancellable and bounded to 100 pages and 20,000 text items; stop extraction at the limit, show the reason, and leave manual transcription and page references available for the full document. Keep attachment size limits independent. The linked ES-200X and 6700 manuals exceed the extraction budget. Extracted drafts remain Unverified and embedded content never executes. PDF text/excerpts are rendered as plain text only.

The Packages tab offers **New rule package** with `kind: 'rules'`, base revision zero and a reason. Start with a named, versioned Studio policy operation, explicit typed inputs, units, threshold, applicability, basis and review fields. Validate, compare and publish the initial immutable revision through the draft routes. Also test importing an independently checked synthetic rule package. No installed rules means no catalog rule Pass. Keep manual worksheets usable. Load review history from the exact revision's attestations endpoint and show G3 and G4 decisions separately. The assertion editor collects both independent readings before reconciliation.

Use `const jsonHeaders = { 'content-type': 'application/json' }` and explicit mutation functions with optimistic draft revisions:

```ts
await catalogRequest('/drafts', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ kind: 'catalog', packageId, baseRevision, reason }) })
await catalogRequest('/drafts/' + draft.id, { method: 'PUT', headers: jsonHeaders, body: JSON.stringify({ revision: draft.revision, content }) })
await catalogRequest('/drafts/' + draft.id + '/verify', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ revision: draft.revision, factId, note }) })
await catalogRequest('/drafts/' + draft.id + '/publish', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ revision: draft.revision, reason }) })
```

After each response replace local draft state with the server-returned revision; never increment locally on failure. Display **Derived evidence available** separately from **Original document cached**. Correcting or copying a record shows which attestations will be invalidated before save. Rollback requires a reason and clearly says existing projects remain pinned.

- [x] **Step 5: Run focused verification and commit**

Run: `npm run check && npm run build && npx playwright test tests/catalog.spec.ts`
Expected: all catalog browser scenarios PASS with no external source request and no real candidate verification claim.

```bash
git add src/catalogApi.ts src/Catalog.tsx src/catalog.css src/main.tsx src/ui.tsx tests/catalog.spec.ts CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: add source-first catalog administration"
```

### Task 10: Explicit catalog selections and preserved manual worksheets

**Files:**
- Create: `src/engineeringActions.ts`
- Modify: `src/Calculations.tsx`
- Modify: `src/Editor.tsx`
- Modify: `src/main.tsx`
- Modify: `src/style.css`
- Modify: `server/engineering.ts`
- Modify: `shared/design.ts` and `scripts/package.mjs`
- Create: `tests/engineering-actions.test.mjs`
- Create: `tests/catalog-worksheet.spec.ts`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: engineering envelopes from Task 6, source gates from Task 2, typed operations/rules from Tasks 7–8, and catalog read APIs from Task 9.
- Produces: `buildSelectionSnapshot`, `applyCatalogGroup`, `createCalculationRun`, `calculationStaleness`, and explicit catalog/manual/mixed provenance labels.
- Preserves: all current manual fields and existing two worksheet browser scenarios.

- [x] **Step 1: Write failing explicit-application and no-silent-mixing tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject } from '../shared/design.ts'
import { buildSelectionSnapshot, applyCatalogGroup, calculationStaleness } from '../src/engineeringActions.ts'
import { syntheticPackage, syntheticAppliancePackage, syntheticHornStrobe } from './fixtures/catalog.mjs'

test('catalog application records prior manual values and exact evidence', async () => {
  const project = makeProject('Manual first')
  project.floors[0].devices.push(syntheticHornStrobe())
  project.floors[0].devices[0].load = { nacMa: 125, source: 'Manual note Rev 1' }
  const selection = await buildSelectionSnapshot({ project, package: syntheticAppliancePackage, modelId: 'synthetic-hs', compatibilityIds: [], target: { kind: 'device', id: project.floors[0].devices[0].id }, actor: 'admin' })
  const next = await applyCatalogGroup({ project, selection, mappings: [{ path: 'nacMa', factId: 'synthetic-current', value: '500', unit: 'mA' }], actor: 'admin' })
  assert.equal(next.floors[0].devices[0].load.nacMa, 500)
  assert.equal(next.engineering.selections[0].content.appliedFields[0].previousValue, '125')
  assert.equal(next.engineering.selections[0].content.appliedFields[0].previousSource, 'Manual note Rev 1')
  assert.equal(project.floors[0].devices[0].load.nacMa, 125)
})

test('missing, conflicting, or cross-model values cannot silently combine', async () => {
  const project = makeProject('Unchanged')
  const device = syntheticHornStrobe()
  project.floors[0].devices.push(device)
  const input = { project, package: syntheticAppliancePackage, modelId: 'synthetic-hs', compatibilityIds: [], target: { kind: 'device', id: device.id }, actor: 'admin' }
  await assert.rejects(buildSelectionSnapshot({ ...input, package: { ...syntheticPackage, models: [] }, modelId: 'unknown' }), /source gate|not found/)
  const selection = await buildSelectionSnapshot(input)
  await assert.rejects(applyCatalogGroup({ project, selection, mappings: [{ path: 'nacMa', factId: 'other-model-fact', value: '1', unit: 'mA' }], actor: 'admin' }), /same model revision|fact not selected/)
  assert.equal(project.floors[0].devices[0].load, undefined)
})
```

Add stale-after-input-edit, mixed-by-explicit-action, catalog-conflict, digest-corruption, missing-fact-preserves-manual-value, explicit-zero, and manual-override-retained-separately cases. Browser scenarios must apply a synthetic exact current by candela/horn/waveform setting, show the source/revision/setting before application, save/reload the selection snapshot, and leave an unrelated manual field unchanged. A second scenario proves a missing catalog fact leaves a manual input blank rather than zero and a conflicting fact blocks application. Drive a complete synthetic panel, appliance, G3 assertion and rule package through the real UI before any real acceptance work. Assert Issues shows separate counts and detail for all five outcomes, including a checked selection, an unresolved item and a known Fail together. Test that a source, settings, override, rule revision, assignment or calibration change marks affected runs stale even with identical numeric inputs.

- [x] **Step 2: Run focused tests and confirm selection behavior is absent**

Run: `node --test tests/engineering-actions.test.mjs && npm run build && npx playwright test tests/catalog-worksheet.spec.ts tests/worksheet.spec.ts`
Expected: FAIL because `engineeringActions.ts` and **From catalog** do not exist; existing worksheet tests establish the unchanged baseline.

- [x] **Step 3: Implement immutable selection and explicit field application**

Use these exact signatures:

```ts
export async function buildSelectionSnapshot(input: {
  project: Project; package: CatalogPackage; modelId: string; compatibilityIds: string[];
  pairing?: CompatibilityQuery;
  target: SelectionContent['target']; actor: string
}): Promise<SnapshotEnvelope<SelectionContent>>
export async function applyCatalogGroup(input: {
  project: Project; selection: SnapshotEnvelope<SelectionContent>;
  mappings: { path: string; factId: string; value: string; unit: string }[]; actor: string
}): Promise<Project>
export async function createCalculationRun(input: {
  project: Project; actor: string; context: RunContext; inputs: Record<string, RuleInput>; units: Record<string, string>;
  ruleDefinitions: RuleDefinition[]; sourceFacts: Fact[]; manualOverrides: ManualOverride[]; assumptions: string[]
}): Promise<SnapshotEnvelope<CalculationRun>>
export async function calculationStaleness(run: SnapshotEnvelope<CalculationRun>, current: Pick<CalculationRun, 'inputs' | 'units' | 'context' | 'manualOverrides' | 'assumptions'>): Promise<'current' | 'stale' | 'integrity-finding'>
```

`buildSelectionSnapshot` requires model G2, a G3 assertion matching the full query whenever a pairing is used, even if the caller supplies an empty ID list, exact sources/facts, and a real project target. `applyCatalogGroup` requires all mappings from the same exact model revision, verifies selection digest, shows/records previous manual values and sources, uses the selected fact's value/unit rather than trusting a caller-supplied engineering value, converts each validated decimal string once to the legacy numeric worksheet field, reseals the selection with applied fields and prior values, appends that envelope, and never fills absent fields. Per-value application is a separate button; mixed provenance is allowed only after the user explicitly applies values from separate selections and the UI labels it **Mixed by explicit user action**.

`createCalculationRun` computes `inputDigest` with `runInputDigest` from Task 6, invokes the exact rule definitions, and stores outputs/findings and source/rule snapshots. `calculationStaleness` asynchronously verifies the envelope and saved `inputDigest`, compares the full current dependency digest using the same projection, and returns `integrity-finding` if either saved digest fails. In `server/engineering.ts`, replace the Task 6 empty-run restriction for newly appended runs: strict-parse each new run, resolve its definitions, facts, settings and selections against the exact pinned packages and current project dependencies, verify `inputDigest`, call `evaluateRulePackage` with only those snapshots, and require canonical outputs/findings to match before the project transaction can commit. Unchanged historical runs retain their original digests and need no global catalog. Derive the actor at the server. Keep the original decimal strings authoritative when a numeric worksheet field merely mirrors them. Detect an explicit manual replacement and preserve both values. Include `decimal.js` in the server `ssr.noExternal` list in `scripts/package.mjs` when introducing server-side calculation imports.

- [x] **Step 4: Integrate catalog choice and provenance into Calculations**

Add **From catalog** beside the existing manual worksheet controls. The chooser requires exact model, intended use, and all operating settings before listing values; there is no automatic best model or favorable candela/horn/waveform default. The preview shows model revision, fact values, units, conditions, source pinpoints, compatibility outcome, original-cache availability, and every field that will change. **Apply selected values** performs the explicit action; Cancel changes no project bytes.

Keep manual source/revision fields and all existing tabs. Label results **Manual**, **Catalog-derived**, **Mixed by explicit user action**, **Stale after input edit**, or **Blocked by conflict** as applicable. Applying changes appends an immutable saved calculation run rather than editing a prior run. Pass the authenticated account ID from `main.tsx` through `Editor.tsx` to `Calculations.tsx` for snapshot attribution; the existing `readOnly` and editor lease continue to authorize mutation. Replace the unconditional catalog and profile messages in `shared/design.ts#findings` with evidence-aware findings. Merge those with current per-rule outcomes and counts in the Editor Issues panel. Preserve generic-symbol warnings, uncovered models, stale runs and unresolved professional review. A historical Pass never hides an active failure.

- [x] **Step 5: Run focused verification and commit**

Run: `npm run check && node --test tests/engineering-actions.test.mjs tests/electrical-typed.test.mjs && npm run build && npx playwright test tests/catalog-worksheet.spec.ts tests/worksheet.spec.ts`
Expected: explicit application and both original worksheet scenarios PASS; no missing value becomes zero.

```bash
git add shared/design.ts scripts/package.mjs src/engineeringActions.ts src/Calculations.tsx src/Editor.tsx src/main.tsx src/style.css server/engineering.ts tests/engineering-actions.test.mjs tests/catalog-worksheet.spec.ts CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: apply sourced values without replacing manual work"
```

### Task 11: Read-only impact comparison, explicit upgrades, and independent rollback

**Files:**
- Create: `shared/upgrades.ts`
- Modify: `server/catalogApi.ts`
- Modify: `server/api.ts`
- Modify: `src/Catalog.tsx`
- Modify: `src/Editor.tsx`
- Modify: `src/useProject.ts` and `src/ui.tsx`
- Create: `tests/upgrades.test.mjs`
- Create: `tests/catalog-upgrades.spec.ts`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: immutable packages, project pins/snapshots/runs, `evaluateRulePackage` from Task 8, and the existing lease-checked project PUT.
- Produces: `comparePackageRevisions(oldPackage, newPackage, snapshot: { revision: number; project: Project }, reviews: ReviewAttestation[])`, `buildProjectUpgrade(snapshot, comparison, targetPackage)`, and `POST /api/v1/catalog/compare`.
- Produces: an audited `Project engineering upgraded` event in addition to the normal immutable project revision.

- [x] **Step 1: Write failing comparison, cancellation, and atomic-upgrade tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePackageRevisions, buildProjectUpgrade } from '../shared/upgrades.ts'
import { contentDigest } from '../shared/canonical.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import { makeProject } from '../shared/design.ts'
import { syntheticAppliancePackage } from './fixtures/catalog.mjs'

const oldModel = syntheticAppliancePackage.models[0]
const oldWithoutDigest = { ...syntheticAppliancePackage, models: [oldModel] }
const oldSyntheticPackage = { ...oldWithoutDigest, digest: await contentDigest(oldWithoutDigest) }
const correctedWithoutDigest = { ...oldWithoutDigest, revision: 2, models: [{ ...oldModel, revision: 2, facts: oldModel.facts.map((fact) => ({ ...fact, revision: 2, value: '600', verification: 'source-checked', verifier: 'Reviewer B', verifiedAt: '2026-12-13T01:00:00.000Z', supersedes: { id: fact.id, revision: fact.revision } })) }] }
const correctedSyntheticPackage = { ...correctedWithoutDigest, digest: await contentDigest(correctedWithoutDigest) }
const baseProject = makeProject('Pinned synthetic')
const selection = await sealSnapshot({
  selectionId: 'synthetic-selection', package: { packageId: oldSyntheticPackage.id, revision: 1, digest: oldSyntheticPackage.digest },
  model: oldModel, sources: oldSyntheticPackage.sources, compatibility: [],
  target: { kind: 'worksheet', id: baseProject.id }, appliedFields: [], appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: 'Fixture',
})
const pinnedSyntheticProject = { revision: 1, project: { ...baseProject, engineering: { catalogPackages: [{ packageId: oldSyntheticPackage.id, revision: 1, digest: oldSyntheticPackage.digest }], rulePackages: [], selections: [selection], calculationRuns: [] } } }
const originalProjectBytes = JSON.stringify(pinnedSyntheticProject.project)
const reviews = [{
  id: 'synthetic-attestation', kind: 'catalog', packageId: oldSyntheticPackage.id, revision: 1,
  digest: oldSyntheticPackage.digest, subjectDigest: oldSyntheticPackage.digest, gate: 'G4',
  reviewer: 'Synthetic reviewer', at: '2026-12-13T00:00:00.000Z', scope: 'package',
  decision: 'reviewed', note: 'Synthetic only',
}]

test('comparison identifies affected selections, findings, and invalidated reviews', async () => {
  const comparison = comparePackageRevisions(oldSyntheticPackage, correctedSyntheticPackage, pinnedSyntheticProject, reviews)
  assert.ok(comparison.changes.some((c) => c.kind === 'fact-changed' && c.factId === 'synthetic-current'))
  assert.ok(comparison.affectedSelections.includes('synthetic-selection'))
  assert.ok(comparison.invalidatedAttestations.includes('synthetic-attestation'))
  assert.equal(comparison.projectRevision, pinnedSyntheticProject.revision)
})

test('cancel is non-mutating and upgrade creates a candidate instead of saving', async () => {
  const comparison = comparePackageRevisions(oldSyntheticPackage, correctedSyntheticPackage, pinnedSyntheticProject, reviews)
  const candidate = await buildProjectUpgrade(pinnedSyntheticProject, comparison, correctedSyntheticPackage)
  await assert.rejects(buildProjectUpgrade({ ...pinnedSyntheticProject, revision: 2 }, comparison, correctedSyntheticPackage), /revision/)
  await assert.rejects(buildProjectUpgrade(pinnedSyntheticProject, comparison, oldSyntheticPackage), /digest|revision/)
  assert.equal(candidate.engineering.catalogPackages[0].revision, 2)
  assert.equal(pinnedSyntheticProject.project.engineering.catalogPackages[0].revision, 1)
  assert.equal(JSON.stringify(pinnedSyntheticProject.project), originalProjectBytes)
})
```

In API tests create a persisted fixture with applied fields, a manual override and a saved run. Fetch the current and historical snapshots and record the revision count. Stage and cancel a comparison, reread all three through the API, and compare the actual bytes and counts. Stage again and save the candidate built from the returned comparison and fetched target package without a lease (423), with a stale revision (409), as a read-only User (403), and as an authorized Manager/admin with a lease (200). The accepted save changes pins, selection snapshots, and appends recalculated runs in one project revision. Undo through existing History restores the prior pins as a new revision. Global rollback creates a new global revision but does not change the project. Show missing originals as evidence limitations while allowing intact historical replay. Unresolved conflicts block affected passing results. Test interleaved changes, a pending edit, an in-flight save, expired lease and stale acceptance. None may overwrite newer work.

- [x] **Step 2: Run the tests and confirm upgrade support is absent**

Run: `node --test tests/upgrades.test.mjs && npm run build && npx playwright test tests/catalog-upgrades.spec.ts`
Expected: FAIL because comparison functions/routes and the upgrade dialog do not exist.

- [x] **Step 3: Implement deterministic package/project impact comparison**

`comparePackageRevisions(oldPackage, newPackage, snapshot: { revision: number; project: Project }, reviews: ReviewAttestation[])` accepts the existing project-revision wrapper used by the tests, not a bare `Project`. It returns old/new `PackagePin`s and arrays for added/removed/changed sources, models, facts, compatibility assertions, and rule definitions; affected project selection/run IDs; new/resolved/changed findings; invalidated exact-revision attestations; missing-original limitations; conflicts; and the project revision used for comparison. Retrieve scoped attestations outside the hashed package. Compare canonical content by stable IDs/revisions, never display ordering.

`buildProjectUpgrade(snapshot, comparison, targetPackage)` requires the comparison's old pins and project revision to match the current saved snapshot. Resolve the target package by kind, ID and revision, recompute its digest and match the new pin. Resolve unchanged dependencies from the pinned project snapshots. Recompute the affected results from the candidate and verify that they agree with the preview before acceptance. It constructs a new in-memory project with new pins, resealed selected evidence from exact new packages, preserved manual overrides, and newly appended calculation runs. It does not call `save`, mutate global state, or delete old runs. Failed digest/gate/reproduction checks throw before returning a candidate.

Add `POST /api/v1/catalog/compare` with same-origin JSON `{ projectId, projectRevision, kind, packageId, fromRevision, toRevision }`. Require project visibility, exact packages, and matching current project revision; perform no writes and require no lease for staging. Return 409 if the project changes before comparison, 404 for invisible/missing resources, and 503 for unavailable evidence.

- [x] **Step 4: Implement explicit accept/cancel through existing project revision flow**

The **Project impact** view shows old and proposed calculations, changes, unresolved limitations and invalidated reviews. Disable staging and acceptance while a draft is pending, unsaved edits exist or a save is in progress. Fetch the exact target package and build the preview against the saved revision. Cancel and dialog close discard only the preview. On explicit acceptance recheck the base, editor lease and Manager/admin rights, apply the candidate through `edit` and keep acceptance pending until the expected-revision PUT succeeds. Carry the comparison's base revision and target pins through the save. On 409 preserve unsaved work, invalidate the preview and require a fresh comparison. Keep history restoration distinct from a new upgrade. Do not automatically retry an upgrade against a newer revision.

In `server/api.ts`, validate the accepted transition against the current immutable base, new pins and reproduced candidate. Require explicit upgrade intent for a replacement, distinct from first selection or exact historical restoration. Add the following audit in the same transaction as the new revision only for an accepted upgrade.

```ts
auth.audit(actor.id, 'Project engineering upgraded', id, JSON.stringify({
  before: revision, after: revision + 1,
  catalogBefore: beforeEngineering?.catalogPackages ?? [], catalogAfter: project.engineering?.catalogPackages ?? [],
  rulesBefore: beforeEngineering?.rulePackages ?? [], rulesAfter: project.engineering?.rulePackages ?? [],
}))
```

Do not log source excerpts or entire project content. Global rollback remains only a package operation and never invokes project upgrade.

- [x] **Step 5: Run focused verification and commit**

Run: `npm run check && node --test tests/upgrades.test.mjs tests/engineering.test.mjs && npm run build && npx playwright test tests/catalog-upgrades.spec.ts tests/history.spec.ts`
Expected: cancellation remains byte-for-byte unchanged; authorized upgrade, undo, stale-write denial, and independent rollback PASS.

```bash
git add src/useProject.ts src/ui.tsx shared/upgrades.ts server/catalogApi.ts server/api.ts src/Catalog.tsx src/Editor.tsx tests/upgrades.test.mjs tests/catalog-upgrades.spec.ts CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: stage project catalog upgrades with evidence"
```

### Task 12: Snapshot-only recalculation, encrypted restore, and standalone/office parity

**Files:**
- Create: `shared/savedCalculations.ts`
- Modify: `server/engineering.ts`
- Modify: `server/api.ts`, `src/main.tsx`, `src/History.tsx` and `tests/projects.test.mjs`
- Create: `tests/saved-calculations.test.mjs`
- Modify: `tests/archives.test.mjs`
- Modify: `tests/office.test.mjs`
- Create: `tests/catalog-offline.spec.ts`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: content-addressed runs from Task 6 and rule evaluation from Task 8.
- Produces: `reproduceCalculationRun(run)` using only the run envelope and shared operation-version registry.
- Produces: encrypted whole-project archive/restore evidence with the global catalog and original source PDFs absent.

- [x] **Step 1: Write failing snapshot reproduction and corruption tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sealSnapshot, runInputDigest } from '../shared/engineering.ts'
import { contentDigest } from '../shared/canonical.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'

async function sealedSyntheticCalculationRun() {
  const definition = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1, digest: 'a'.repeat(64),
    title: 'Synthetic Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    }, applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic Studio policy, not law or a manufacturer limit.', sourceLocators: [],
    professionalReview: 'none', verification: 'source-checked', jurisdiction: null,
    adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [],
  }
  const fixture = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))
    .find((row) => row.fixtureId === 'continuous-hand-derived-example')
  const inputs = {
    used: { value: fixture.inputs.used, unit: 'A', verification: 'source-checked' },
    limit: { value: fixture.inputs.limit, unit: 'A', verification: 'source-checked' },
  }
  definition.digest = await contentDigest(definition)
  const units = { used: 'A', limit: 'A' }
  const context = {
    catalogPackages: [], rulePackages: [{ packageId: definition.packageId, revision: 1, digest: 'b'.repeat(64) }],
    selections: [], models: [], facts: [], sources: [], assertions: [], settings: {},
    assignments: [], routes: [], calibration: [], codeProfile: null, operationVersions: ['continuous-capacity@1'],
  }
  const basis = { inputs, units, context, manualOverrides: [], assumptions: ['Synthetic arithmetic only'] }
  return sealSnapshot({
    runId: 'synthetic-run', createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
    ...basis, inputDigest: await runInputDigest(basis),
    formulaIds: ['continuous-capacity@1'], ruleDefinitions: [definition], sourceFacts: [],
    outputs: fixture.expected, findings: fixture.expectedFindings, reviewReferences: [],
  })
}

test('saved run reproduces without package or PDF access', async () => {
  const run = await sealedSyntheticCalculationRun()
  const first = await reproduceCalculationRun(run)
  const second = await reproduceCalculationRun(run)
  assert.equal(first.outputs.remaining, '0.3')
  assert.equal(first.findings.length, 1)
  assert.equal(first.findings[0].outcome, 'Pass')
  assert.deepEqual(first.outputs, run.content.outputs)
  assert.deepEqual(first.findings, run.content.findings)
  assert.deepEqual(second.outputs, first.outputs)
  assert.deepEqual(second.findings, first.findings)
  assert.equal(first.findings.some((f) => f.code === 'catalog-read'), false)
})
test('digest corruption and unsupported operation versions block passing', async () => {
  const run = await sealedSyntheticCalculationRun()
  const corrupt = { ...run, content: { ...run.content, inputs: { ...run.content.inputs, used: { ...run.content.inputs.used, value: '999' } } } }
  const integrity = await reproduceCalculationRun(corrupt)
  assert.ok(integrity.findings.some((f) => f.code === 'snapshot-digest-mismatch'))
  assert.ok(!integrity.findings.some((f) => f.outcome === 'Pass'))
  const unsupported = await sealSnapshot({ ...run.content, ruleDefinitions: run.content.ruleDefinitions.map((r) => ({ ...r, operationVersion: 999 })) })
  assert.ok((await reproduceCalculationRun(unsupported)).findings.some((f) => f.outcome === 'Requires Professional Review'))
})
```

Extend `tests/archives.test.mjs` with a persisted synthetic project using real published synthetic packages, selections, assertions and a run. Archive with the existing scheduler, close the source service and restore into a fresh directory. **Before startup**, assert that neither `studio.catalog.sqlite` nor `studio.catalog.sqlite.sources` exists. Start with new accounts and no installed packages. Check all project revisions, original plan bytes, selected evidence, saved outputs and findings against the originals and the independently derived fixture. Show derived evidence available and manufacturer originals unavailable. Repeat with corrupt and malformed snapshots in separate disposable copies. Preserve export and diagnosis, without passing results or fallback to current packages.

Extend `tests/office.test.mjs` to evaluate the same sealed run in standalone and private HTTPS modes and assert byte-identical canonical outputs/findings.

- [x] **Step 2: Run the tests and confirm snapshot-only reproduction is absent**

Run: `node --test tests/saved-calculations.test.mjs tests/archives.test.mjs tests/office.test.mjs`
Expected: FAIL because `shared/savedCalculations.ts` does not exist.

- [x] **Step 3: Implement deterministic saved-run reproduction**

```ts
export async function reproduceCalculationRun(run: SnapshotEnvelope<CalculationRun>): Promise<{
  outputs: Record<string, string | number | null>
  findings: RuleFinding[]
  inputDigest: string
}> {
  const integrity = await verifySnapshot(run)
  const inputDigest = await runInputDigest(run.content)
  if (!integrity.valid || inputDigest !== run.content.inputDigest)
    return { outputs: {}, inputDigest, findings: [integrity.finding ?? integrityFinding('input-digest-mismatch', 'Saved inputs differ from their digest.')] }
  const evaluated = evaluateRulePackage({ definitions: run.content.ruleDefinitions, inputs: run.content.inputs, sourceFacts: run.content.sourceFacts })
  if (canonicalize(evaluated.outputs) !== canonicalize(run.content.outputs) ||
      canonicalize(evaluated.findings) !== canonicalize(run.content.findings))
    return { outputs: {}, inputDigest, findings: [integrityFinding('replay-mismatch', 'Replayed evidence differs from the saved result.')] }
  return { outputs: evaluated.outputs, findings: evaluated.findings, inputDigest }
}
```

The actual implementation must also strict-parse the envelope, reject unsupported operation versions through the Task 8 evaluator, preserve manual overrides/assumptions in findings, and never accept a catalog store, URL, PDF, network client, or current package as an argument. A snapshot digest mismatch returns no numeric passing output. Identical inputs and operation versions produce identical canonical results in both deployment modes. Import `canonicalize` from the shared serializer. Use the Task 6 `integrityFinding` helper. Preserve a specific unsupported-version finding before ordinary output comparison. Include string unit labels in the output contract. For multiple rules, namespace outputs by rule ID and retain deterministic ordering.

- [x] **Step 4: Complete offline browser and archive integration**

Test three distinct offline conditions in `tests/catalog-offline.spec.ts`.

1. Block internet access and reject any attempted external request while keeping Studio's same-origin loopback service reachable. Reload, open, recalculate and save with the catalog and original manufacturer PDFs unavailable. Compare the original snapshots, fixture and findings.
2. Make the local service unreachable with browser offline emulation and reload. Expect the existing unavailable-service message from `tests/workspace.spec.ts`. Cache only UI assets.
3. With the local project service back, import a `.fads` backup as an isolated historical copy without the global catalog. Preserve the original project's source files and sealed evidence. Confirm changed pins and new equipment require validated packages.

Implement a separate historical-copy action in `src/main.tsx` and `server/api.ts`. For projects with engineering history use `POST /api/v1/projects/import` with the existing same-origin, create permission, JSON and size checks. Assign a fresh project ID server-side and retain the original ID in `engineering.historicalWorksheetIds` as a historical worksheet target alias outside sealed runs. Preserve device and route IDs within their new project scope. Map the prior worksheet target to the new copy on read, retain alias history through repeated copies and leave original digests unchanged. Validate schema, seals and deterministic reproduction before persisting. Treat imported evidence as read-only history with origin and verification limitations. Do not create global packages or transfer approval. Ordinary revision-zero saves still require newly selected packages. Invalid evidence remains available for diagnosis and export only. Test a second copy, a legacy import, History restoration under a lease and attempts to change a historical selection without a package.

Update `server/engineering.ts` so newly appended runs are reproduced with `reproduceCalculationRun` before a project save; an integrity mismatch returns 400 and no revision is inserted. Unchanged historical runs remain openable/exportable with visible findings rather than being silently repaired.

- [x] **Step 5: Run focused verification and commit**

Run: `npm run check && node --test tests/saved-calculations.test.mjs tests/archives.test.mjs tests/office.test.mjs && npm run build && npx playwright test tests/catalog-offline.spec.ts`
Expected: snapshot parity, encrypted restore, missing-catalog, corruption, and offline browser checks PASS with no external request.

```bash
git add server/api.ts src/main.tsx src/History.tsx tests/projects.test.mjs shared/savedCalculations.ts server/engineering.ts tests/saved-calculations.test.mjs tests/archives.test.mjs tests/office.test.mjs tests/catalog-offline.spec.ts CHANGELOG.md docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "feat: reproduce archived calculations without catalog access"
```

### Task 13: Source validation · complete by owner decision

**December 14 owner closeout.** M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed. See evidence/m3-source-validation.md §21. Earlier pending entries document the evidence collected. Retain synthetic software tests and package publication controls.

#### Original plan retained for traceability · superseded by the closeout above

**Files:**
- Update the pre-Task 1 register: `evidence/m3-source-validation.md`
- Modify: `docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md`
- Modify: `public/coverage.json`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: the implemented Catalog UI, source gates, exact compatibility evaluation, explicit worksheet application, saved runs, and the authoritative-source workbook.
- Produces: owner-visible real-source results with exact document revisions/digests/pinpoints and independent reviewer status; no restricted source bytes or professional approval invented by software.

- **Step 1: Establish the real-source validation baseline in a disposable profile**

Copy no owner profile and use no customer data. Create a new synthetic project and administrator account in a temporary STUDIO_DATA directory. Revisit the pre-Task 1 register. For each document row in the source workbook, where permitted, examine the official bytes, record original SHA-256/byte count/media type/retrieval method, check the official product/document page for currentness, and record exact page/table/row/column/note pinpoints. Missing or inaccessible evidence remains Incomplete/Unverified/Conflicting as appropriate; never substitute a third-party mirror as authority.

Run: `node --test tests/coverage.test.mjs tests/compatibility.test.mjs`
Expected: PASS for the synthetic gates before real entry; this proves the gate mechanism, not the real candidates.

- **Step 2: Validate the five exact candidates independently**

Enter and source-check only evidence-supported facts for Potter IPA-4000, Potter PFC-4064, Fire-Lite ES-200X, Silent Knight 6700, and Potter HS-24WR. Record G0–G4 per candidate in `evidence/m3-source-validation.md`. ES-200XP remains a separate applicability case, and Silent Knight regional lifecycle conflicts remain visible. No capability is enabled merely because identity is verified; missing companion documents limit only their dependent capabilities.

For HS-24WR, explicitly review orderable model/part number, every intended candela/horn-tone row, filtered-DC/FWR and voltage conditions, audible/visual/synchronization modes, separate-circuit/setting restrictions, and current values without selecting a favorable default. For every panel, record only source-supported intended capacities/currents/constraints. Independent reviewer fields remain Pending until a real reviewer signs the exact revision.

- **Step 3: Evaluate the preferred IPA-4000 + HS-24WR pairing without assuming compatibility**

Recheck currency and applicability per checklist §4.2. Record two independent readings with the exact document digest, revision, panel key, circuit role, manufacturer heading, appliance class, row, suffix references and each pinpoint. The observed Rev Q of 5403592 groups IPA panels on p. 3, lists HS-24W strobe/horn on p. 5 and a distinct HS-24 horn on p. 6. Establish both exact-model links, including HS-24WR, from authoritative evidence. Retain restrictions, notes, limits, required modules, end-of-line conditions and the entire setting combination. Reconcile the two readings before publication. Unresolved links leave compatibility unknown. Record G3 independently of any later scoped G4 review.

If the preferred pair fails, leave it disabled and record the precise blocking evidence. A substitute requires the same complete gate and a separate owner-visible note in `evidence/m3-source-validation.md`; do not silently change scope. If no exact pair passes, stop the end-to-end NAC acceptance claim and leave that gate open while retaining all other verified deliverables.

- **Step 4: Exercise the real source → appliance → panel → calculation path only after G3**

In the disposable UI profile, select the exact enabled HS-24WR revision and settings, select IPA-4000 as the panel, review the exact compatibility assertion, explicitly apply the intended NAC current group to a synthetic radial NAC worksheet, and enter only separately sourced/manual route inputs. Save the calculation run, export the project, restore without global catalog/original manufacturer PDFs, and reproduce identical outputs/findings. Record actual values and pinpoints in the evidence file only when their retention is lawful; otherwise record digest/metadata/pinpoint and the original-unavailable limitation.

Run: `npm run check && node --test tests/saved-calculations.test.mjs tests/upgrades.test.mjs && npm run build && npx playwright test tests/catalog-offline.spec.ts`
Expected: synthetic regression suites PASS. Real-source acceptance is PASS only for rows with actual reviewer evidence; unresolved rows remain open and are not counted as software failures or professional approvals.

- **Step 5: Commit only permissible derived evidence and coverage status**

Record real outcomes, permitted capabilities, package digests, missing evidence and reviewer status in the checklist and `evidence/m3-source-validation.md`. Only update research leads and permissible check metadata in `public/coverage.json`. Static entries always start at G0, disabled. Display enabled capabilities only from an installed, validated package after rechecking G2/G3 evidence. Do not commit PDFs, licensed excerpts, credentials, local catalog databases or account data.

```bash
git add evidence/m3-source-validation.md docs/superpowers/plans/2026-12-13-milestone-3-source-checklist.md public/coverage.json CHANGELOG.md
git commit -m "docs: record milestone three source validation"
```

### Task 14: Documentation, complete verification, Windows evidence, and open review gates

**Files:**
- Modify: `tests/package.mjs`, `windows/Profile.cs`, `windows/TestProfile.cs` and `windows/verify-installer.ps1`
- Modify: `README.md`
- Modify: `ARCHITECTURE.md`
- Modify: `API.md`
- Modify: `DATABASE.md`
- Modify: `ENGINEERING.md`
- Modify: `SECURITY.md`
- Modify: `TESTING.md`
- Modify: `REQUIREMENTS.md`
- Modify: `STATUS.md`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `CHANGELOG.md`
- Modify: `evidence/current.json`
- Create: `evidence/m3.md`
- Create: `evidence/m3-review.md`
- Modify: `docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md`

**Interfaces:**
- Consumes: every prior task's actual test/source evidence and unresolved gates.
- Produces: a reviewable implementation checkpoint with accurate requirement subclauses, reproducible commands, actual totals, artifact hashes, and separate independent-review checklists.

- [x] **Step 1: Align contracts and limitations with observed behavior**

Document the separate catalog schema/storage/recovery, every API route/error/access rule, RFC 8785 digest boundary, optional schema-1 engineering records, exact compatibility/verification precedence, five outcomes, independent fixtures, explicit manual/catalog application, staged upgrades, and offline archive behavior. State clearly that original manufacturer documents are not embedded in project archives; derived evidence and digests are. Document catalog backup/restore as separate from project archives.

Update `evidence/current.json` requirement work/evidence without marking compound FAS rows Verified when any subclause or independent review remains open. Keep application `0.4.0`, specification `0.1.0`, and project schema `1`. Run `npm run status` and inspect the generated diff; do not hand-edit generated `STATUS.md` or `REQUIREMENTS.md` afterward.

- [x] **Step 2: Run the complete clean local verification**

Use a fresh disposable checkout of the exact branch checkpoint, then:

```bash
npm ci --ignore-scripts
npm run status
npm run verify
git diff --check
```

Expected: dependency installation completes with no new vulnerability claim beyond actual output; TypeScript, every Node test, production build, and every Chromium scenario PASS with zero failures/skips. Record actual totals from output, including the original 50 Node and 21 browser baselines plus all added cases. Run `git status --short` and inspect the complete diff; generated artifacts, real PDFs, databases, credentials, and account data must be absent.

- [x] **Step 3: Exercise packaged startup, persistence, catalog recovery, and disposable installation**

Extend `tests/package.mjs` to verify loaded coverage, publish a synthetic package, save a calculated project and reproduce its results after restart from an isolated bundle outside the checkout with no parent `node_modules`. Verify the service bundles `decimal.js` and reads `dist/coverage.json`. Exercise the actual packaged backend in a disposable profile.

Extend the 16 Windows retention combinations and installer fixtures to include `Data/studio.catalog.sqlite`, its journals and managed files under `Data/studio.catalog.sqlite.sources`. Retain support for the legacy `References/catalog.sqlite` location. Check catalog retention independently of projects and backups. Preserve unrelated files, external backup destinations and linked paths. Confirm keeping a project while removing the catalog still permits historical replay after reinstall.

```bash
npm run package:windows
pwsh -NoProfile -File windows/test-profile.ps1
node --test tests/catalog-recovery.test.mjs tests/archives.test.mjs tests/office.test.mjs tests/interrupt.test.mjs
```

Expected: packaged backend startup/static assets/orderly shutdown/project persistence PASS; catalog backup/restore and project archive recovery PASS; existing profile retention cases PASS. Record the unsigned development bundle/installer SHA-256 from actual files. Do not install over or open an existing owner profile. Hosted Windows push and PR jobs must both pass all Node, Edge, retention, packaged, and disposable-installer checks; record run IDs and actual totals only after logs are available.

- [ ] **Step 4: Perform interactive and independent acceptance without conflating gates**

Use synthetic data for interactive source import, fact verification, conflicts, exact compatibility, manual worksheet preservation, explicit value application, missing originals, staged upgrade/cancel, global rollback, archive/restore, offline recalculation, read-only denial, and interrupted catalog publication. Retain screenshots only if they contain no secrets/restricted content. Complete `evidence/m3-review.md` sections for independent software/security review, office workstation, qualified fire-alarm professional source/rule review, and release; each remains Pending unless a named reviewer supplies actual evidence.

Record real NAC end-to-end acceptance as field-only per §21. Do not report it as a software pass. No passing software test substitutes for source verification, professional approval, or AHJ acceptance. Keep draft PR #6 draft/unmerged and do not claim a production release.

- [x] **Step 5: Commit, privately push, and verify durable identity**

```bash
git add tests/package.mjs windows/Profile.cs windows/TestProfile.cs windows/verify-installer.ps1 README.md ARCHITECTURE.md API.md DATABASE.md ENGINEERING.md SECURITY.md TESTING.md REQUIREMENTS.md STATUS.md PROGRESS.md HANDOFF.md TASKS.md CHANGELOG.md evidence docs/superpowers/plans/2026-12-13-milestone-3-catalog-rules.md
git commit -m "docs: record milestone three implementation evidence"
git push origin dev/0.4.0-incomplete
git rev-parse HEAD
git ls-remote --exit-code --heads origin dev/0.4.0-incomplete
```

Expected: local and directly observed remote SHA match; draft PR #6 identifies that exact checkpoint. Record any hosted verification separately rather than claiming it from the push alone.

---

## Plan review and execution gate

December 14 review corrections cover the source register, publication gates, exact match logic, independent fixtures, history imports, upgrade comparisons, local recovery and Windows packaging. The examples define proposed behavior. Implement and verify each step before marking its checkbox.

- [ ] Cross-check design §§5–15 against evidence for each task and keep unresolved requirements visible.
- [ ] Check signatures and fixtures with the actual compiler and runtime. Compare arithmetic and findings with independent expectations.
- [ ] Confirm the final local and hosted Windows runs on the exact candidate and record the remaining human reviews separately.

Execution is inline only. The owner must separately approve this finished plan before `superpowers:executing-plans` is invoked or any M3 application code is changed. Final approval also requires a clean checkpoint verification; any failed existing-platform test must be recorded rather than represented as an M3 pass.
