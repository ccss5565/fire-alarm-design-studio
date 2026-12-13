# Milestone 2 Import, Identification and Revision Comparison Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the remaining M2 import, offline architectural identification, and revised-plan comparison workflows without silently creating engineering facts or overwriting prior work.

**Architecture:** Extend project schema 1 with optional, backward-compatible evidence and comparison records. Keep deterministic text, geometry, alignment, and affected-item logic in shared modules; keep PDF/DXF rendering, OCR, and raster comparison in the browser. Store every original, require user review of assumptions and suggested revision actions, and preserve existing floor geometry during import.

**Tech Stack:** React 19, TypeScript 7, Zod 4, PDF.js, dxf-parser, Tesseract.js, SVG/Canvas, Node test runner, Playwright.

## Global Constraints

- Application `0.3.0`, specification `0.1.0`, project schema `1`; no SQLite migration or release.
- Work only on `dev/0.3.0-incomplete`; preserve earlier branches and draft PRs.
- Never infer or apply scale from identification evidence; calibration remains separately confirmed.
- OCR and identification run locally with no external service requests.
- Original bytes and existing devices/routes remain intact; comparison adds review metadata, not automatic engineering changes.
- Unknown, OCR-derived, or pixel-derived evidence remains unverified and visibly labelled.
- Use Node `24.19.0` from `.nvmrc` and run `npm run verify` at every final checkpoint.

---

### Task 1: Shared architectural evidence and revision contracts

**Files:**
- Create: `shared/architecture.ts`
- Create: `shared/revisions.ts`
- Modify: `shared/design.ts`
- Test: `tests/architecture.test.mjs`
- Test: `tests/revisions.test.mjs`

**Interfaces:**
- Produces: `identifyText(lines, origin, page)` returning editable architectural candidates.
- Produces: `alignmentByText(base, revised)` returning a bounded translation and match count.
- Produces: `changeRegions(grid, width, height)` returning normalized revision-cloud boxes.
- Produces: `markRevision(base, comparisonId, boxes)` returning affected device/route markers and review entries.

- [ ] **Step 1: Write failing identification tests**

```js
import { identifyText } from '../shared/architecture.ts'
const found = identifyText([
  'LEVEL 2', 'LOBBY 201', 'CORRIDOR 220', 'STAIR A', 'DOOR 204',
  'CEILING HEIGHT 10\'-0"', 'OCCUPANCY: BUSINESS', 'FULLY SPRINKLERED',
  'BEAM OBSTRUCTION', 'ELEVATION 100\'-0"',
], 'PDF', 2)
for (const kind of ['Floor', 'Room', 'Corridor', 'Stair', 'Door', 'Ceiling height', 'Occupancy', 'Sprinkler status', 'Obstruction', 'Elevation'])
  assert.ok(found.some((item) => item.kind === kind && item.status === 'suggested'))
assert.ok(found.every((item) => item.confidence > 0 && item.provenance.includes('page 2')))
assert.ok(identifyText(['LOBBY 201'], 'OCR').every((item) => item.confidence < 0.6))
```

- [ ] **Step 2: Run the tests and confirm the missing modules fail**

Run: `node --test tests/architecture.test.mjs tests/revisions.test.mjs`
Expected: FAIL because the shared modules do not exist.

- [ ] **Step 3: Implement bounded deterministic evidence extraction**

```ts
export const architectureKinds = [
  'Floor', 'Room', 'Wall', 'Door', 'Corridor', 'Stair', 'Boundary',
  'Restricted path', 'Elevation', 'Dimension', 'Ceiling height', 'Obstruction',
  'Occupancy', 'Sprinkler status',
] as const
export type EvidenceLine = string | { text: string; at?: Point }
export function identifyText(lines: EvidenceLine[], origin: 'PDF' | 'OCR' | 'DXF' = 'PDF', page?: number): ArchitectureCandidate[] {
  // Match explicit labels only. PDF confidence is 0.85, OCR 0.45.
  // Preserve source text and optional coordinates; never construct dimensions or scale.
}
```

Add Zod contracts for candidates, revision clouds, comparison records, and optional `affected` review notes. Add optional `candidates` and `changes` to floors and optional `comparisons` to projects. Existing projects remain valid without these fields.

- [ ] **Step 4: Write and pass deterministic revision tests**

```js
const boxes = changeRegions({ columns: 3, rows: 1, values: [0, 80, 80] }, 300, 100)
assert.equal(boxes.length, 1)
const marked = markRevision(baseFloor, comparisonId, boxes)
assert.ok(marked.devices.some((device) => device.affected))
assert.ok(marked.changes?.some((change) => change.kind === 'suggestion'))
assert.equal(marked.routes[0].points, baseFloor.routes[0].points)
```

Test text alignment, separated regions, route intersection, and unchanged geometry. Run both new Node files and `npm run check`; expect PASS.

- [ ] **Step 5: Commit the shared contracts**

```bash
git add shared/architecture.ts shared/revisions.ts shared/design.ts tests/architecture.test.mjs tests/revisions.test.mjs docs/superpowers/plans/2026-12-13-milestone-2-plan-revisions.md CHANGELOG.md
git commit -m "feat: add reviewable architecture and revision evidence"
```

### Task 2: Import fidelity and offline identification

**Files:**
- Modify: `src/importPlan.ts`
- Modify: `src/dxf.worker.ts`
- Modify: `src/Calibration.tsx`
- Create: `src/Identification.tsx`
- Modify: `src/Editor.tsx`
- Modify: `src/Sheet.tsx`
- Modify: `src/style.css`
- Test: `tests/import.spec.ts`

**Interfaces:**
- Consumes: `ArchitectureCandidate` and `identifyText` from Task 1.
- Produces: `renderPlan(source, page)` and `recognizeText(dataUrl)` for comparison and OCR reuse.
- Produces: user-confirmed candidates converted to ordinary editable routes only when valid geometry exists.

- [ ] **Step 1: Add failing browser identification coverage**

```ts
await choose('Identified.pdf', pdfContaining('LEVEL 1\nLOBBY 101\nCEILING HEIGHT 10\'-0"\nOCCUPANCY: BUSINESS\nFULLY SPRINKLERED'))
await page.getByRole('button', { name: 'Skip for now' }).click()
await page.getByRole('button', { name: 'Identify', exact: true }).click()
await expect(page.getByDisplayValue('LOBBY 101')).toBeVisible()
await expect(page.getByText(/PDF text · page 1/)).toBeVisible()
await page.getByDisplayValue('LOBBY 101').fill('Reception 101')
await page.getByRole('button', { name: 'Confirm assumption' }).first().click()
await page.reload()
await expect(page.getByText(/Confirmed/)).toBeVisible()
```

Add a DXF `WALL` layer case whose confirmation creates one editable `Wall` route. Add an OCR case that proves no external requests and never applies a scale.

- [ ] **Step 2: Run focused browser tests and confirm missing UI fails**

Run: `npx playwright test tests/import.spec.ts`
Expected: FAIL because `Identify` and candidate review do not exist.

- [ ] **Step 3: Preserve evidence during PDF, raster, and DXF import**

```ts
const candidates = identifyText(lines.map((line) => ({ text: line.text, at: line.at })), 'PDF', pageNumber)
floors.push({ ...newFloor(floorName), source: source.id, page: pageNumber, candidates, ...dimensions(width, height) })
```

Capture PDF text coordinates with `viewport.convertToViewportPoint`. Return DXF layer-labelled paths from the worker, map them into floor coordinates, and cap evidence counts. Raise rendered preview resolution within the existing 24-megapixel canvas budget. Export `renderPlan` and a shared local `recognizeText` helper; refactor calibration OCR to use that helper.

- [ ] **Step 4: Implement candidate review without silent assumptions**

```tsx
<button onClick={() => confirm(candidate)}>
  Confirm assumption
</button>
```

`confirm` edits only the candidate for text-only evidence. For a geometric `Wall`, `Door`, `Room`, `Corridor`, `Stair`, `Boundary`, `Restricted path`, or `Obstacle`, it additionally creates an unlocked ordinary route after `validShape` succeeds. Show kind, confidence, provenance, editable label, and suggested/confirmed/dismissed status. Provide a local `Read drawing text` action for image and scanned-plan OCR. Render unconfirmed evidence distinctly from accepted design geometry.

- [ ] **Step 5: Run focused verification and commit**

Run: `npm run check && node --test tests/architecture.test.mjs tests/revisions.test.mjs && npx playwright test tests/import.spec.ts`
Expected: PASS with no external OCR requests and no implied scale.

```bash
git add src/importPlan.ts src/dxf.worker.ts src/Calibration.tsx src/Identification.tsx src/Editor.tsx src/Sheet.tsx src/style.css tests/import.spec.ts CHANGELOG.md
git commit -m "feat: review offline architectural identification"
```

### Task 3: Revised-plan comparison and review

**Files:**
- Create: `src/comparePlans.ts`
- Create: `src/ComparePlans.tsx`
- Modify: `src/Editor.tsx`
- Modify: `src/Sheet.tsx`
- Modify: `src/style.css`
- Test: `tests/revisions.spec.ts`

**Interfaces:**
- Consumes: `renderPlan`, `alignmentByText`, `changeRegions`, and `markRevision`.
- Produces: persisted comparison records, revision clouds, affected-item suggestions, and an editable comparison changelog.

- [ ] **Step 1: Write the failing end-to-end revision scenario**

```ts
await importImage('original.png', original)
await importImage('revised.png', revised)
await page.getByRole('button', { name: 'Cancel Upload' }).click()
await importImage('revised.png', revised)
await page.getByRole('button', { name: 'Add Without Comparing' }).click()
await page.getByRole('button', { name: 'Original', exact: true }).click()
await page.getByRole('button', { name: 'Compare drawings' }).click()
await page.getByLabel('Revised floor').selectOption({ label: 'Revised' })
await page.getByRole('button', { name: 'Analyze drawings' }).click()
await page.getByRole('button', { name: 'Apply comparison' }).click()
await expect(page.locator('[data-testid="revision-cloud"]').first()).toBeVisible()
await page.reload()
await expect(page.getByText(/Affected device/)).toBeVisible()
```

The scenario must also exercise `Compare Drawings` directly from a revised upload, later manual comparison, text alignment controls, accepted/dismissed suggestions, retained originals, and the persisted changelog.

- [ ] **Step 2: Run the scenario and confirm the workflow is absent**

Run: `npx playwright test tests/revisions.spec.ts`
Expected: FAIL because the revised-upload choices are absent.

- [ ] **Step 3: Implement local aligned raster comparison**

```ts
export async function planDifferences(baseUrl: string, revisedUrl: string, width: number, height: number, offset: { x: number; y: number }) {
  // Draw both locally into bounded canvases, apply the reviewed translation,
  // calculate per-cell mean absolute RGB differences, and return changeRegions.
}
```

Use at most 96 columns and proportionally bounded rows. White-fill empty areas. Return only boxes and statistics; do not modify engineering geometry.

- [ ] **Step 4: Implement import choices, manual comparison, and approval**

```tsx
<button onClick={compare}>Compare Drawings</button>
<button onClick={addWithoutComparing}>Add Without Comparing</button>
<button onClick={cancelUpload}>Cancel Upload</button>
```

Every upload after the first source offers these choices before mutation. Comparison allows base/revised floor selection and X/Y alignment adjustment. Applying it appends imported floors and originals, marks intersecting existing devices/routes, adds revision clouds and suggestions, and appends a comparison changelog record. Accepting or dismissing a suggestion records review and clears its affected marker; it never moves a device or route automatically. Recalculation continues to derive from the current project after each approved edit.

- [ ] **Step 5: Render and persist review state**

```tsx
<g data-testid="revision-cloud" pointerEvents="none">
  <rect x={x} y={y} width={width} height={height} stroke="#d62432" strokeDasharray="8 4" fill="#d6243210" />
</g>
```

Show pending clouds and review notes on the sheet and in comparison review. Hide accepted/dismissed clouds while retaining their changelog entries. Verify save/reload and backup retention.

- [ ] **Step 6: Run focused verification and commit**

Run: `npm run check && node --test tests/revisions.test.mjs && npx playwright test tests/revisions.spec.ts`
Expected: PASS with unchanged route coordinates and retained source bytes.

```bash
git add src/comparePlans.ts src/ComparePlans.tsx src/Editor.tsx src/Sheet.tsx src/style.css tests/revisions.spec.ts CHANGELOG.md
git commit -m "feat: compare revised plans without overwriting design"
```

### Task 4: Printing, traceability, evidence, and final verification

**Files:**
- Modify: `src/Editor.tsx`
- Modify: `src/style.css`
- Modify: `README.md`
- Modify: `ARCHITECTURE.md`
- Modify: `DATABASE.md`
- Modify: `TESTING.md`
- Modify: `ENGINEERING.md`
- Modify: `REQUIREMENTS.md`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `STATUS.md`
- Modify: `CHANGELOG.md`
- Modify: `evidence/current.json`
- Modify: `evidence/m2.md`

**Interfaces:**
- Consumes: all prior tasks.
- Produces: a complete locally verified M2 development checkpoint with explicit remaining independent-review limits.

- [ ] **Step 1: Add and exercise high-resolution print output**

```tsx
<button className="box wide" disabled={!!plan.pending || !!plan.error} onClick={() => window.print()}>
  Print drawing
</button>
```

Add print CSS that prints only the current high-resolution sheet and its unverified-draft marking, without navigation, inspectors, or zoom controls. Override `window.print` in the browser test and verify the action is reachable.

- [ ] **Step 2: Update the requirement matrix without claiming professional verification**

Set FAS-034, FAS-035, FAS-036, FAS-037, and FAS-114 to `Awaiting verification` with exact source/test/evidence references. Do not mark them `Verified` until independent review and hosted evidence exist. Record that detection is evidence-assisted, DXF support remains bounded, raster differences require visual review, and no engineering approval is implied.

- [ ] **Step 3: Record the actual local evidence and resume state**

Run `npm run status` after updating `evidence/current.json`. Record the baseline runtime issue and its environment-only resolution, the new test counts, schema compatibility, retained originals, no migration, no installation, no merge, and the next independent-review/hosted-check actions.

- [ ] **Step 4: Run the complete verification suite**

```bash
npm ci --ignore-scripts
npm run verify
git diff --check
git status --short --branch
```

Expected: TypeScript PASS, all Node tests PASS with zero skips, production build PASS, all Chromium scenarios PASS with zero skips, and no whitespace errors.

- [ ] **Step 5: Review and commit the finished milestone checkpoint**

Inspect the complete diff for unintended geometry, scale, credential, generated-output, or engineering-approval changes. Commit documentation and evidence, push the private development branch, and verify the remote SHA without merging any PR.

```bash
git add README.md ARCHITECTURE.md DATABASE.md TESTING.md ENGINEERING.md REQUIREMENTS.md PROGRESS.md HANDOFF.md TASKS.md STATUS.md CHANGELOG.md evidence/current.json evidence/m2.md src/Editor.tsx src/style.css
git commit -m "docs: record completed M2 development verification"
git push origin dev/0.3.0-incomplete
git rev-parse HEAD
git ls-remote origin refs/heads/dev/0.3.0-incomplete
```
