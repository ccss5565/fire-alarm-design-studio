# Juniper Office Battery Sample Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository requires inline execution unless the owner explicitly authorizes subagents.

**Goal:** Add a built-in Juniper Office sample whose saved, editable copies open with an office plan, devices, routes, and the approved synthetic battery worksheet.

**Architecture:** Add a dedicated `batterySample()` factory that reuses the existing synthetic Meridian Commons geometry without mutating that template, then append it to the existing sample-card array. Verify the factory with Node and the complete open/calculate/save/reopen/copy-isolation workflow with Playwright; do not alter calculation formulas.

**Tech Stack:** TypeScript 7, React 19, Node 24.19.0 test runner, Zod 4, Decimal.js, Playwright 1.66.0.

**Approved spec:** `docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md`

## Global Constraints

- Application `0.4.0`, specification `0.1.0`, project schema `1`; do not change any of these versions or migrate storage.
- Work only in `C:\Users\ccss5\OneDrive\Documents\ChatGPT\Fire Alarm Design Studio\artifacts\worktrees\m3-0.4.0` on `dev/0.4.0-incomplete`.
- The approved base is design commit `d1ccdec`; keep draft PR #6 draft and unmerged.
- Preserve Meridian Commons and Oakwood Clinic behavior and data. Add Juniper Office as the third sample card.
- Use only native synthetic geometry and synthetic arithmetic inputs. Do not embed an external/customer plan or claim code-compliant placement, spatial reasoning, a product recommendation, or engineering approval.
- Populate exactly 200 mA standby, 600 mA alarm, 24 hours, 10 minutes, factor 1.2, selected battery 7 Ah, charger maximum 8 Ah, and source `Synthetic battery arithmetic fixture; not equipment documentation.`
- Owner approved explicit 0 mA standby/alarm contributions on every device, sourced as `Synthetic zero-load base arithmetic fixture; not equipment data.`, because blank device currents suppress the estimate. Leave other device/route electrical inputs and unrelated auxiliary/supply inputs unset. Do not modify `shared/electrical.ts` or calculation presentation.
- Expected existing-engine results are 4.8 Ah standby, 0.1 Ah alarm, 4.9 Ah raw, 5.88 Ah adjusted, 0.588 Ah Studio reserve, 6.468 Ah required, and 0.532 Ah remaining.
- Update `CHANGELOG.md` at each implementation checkpoint. Record observed verification and next actions in `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, and evidence before final handoff.
- Use the workspace Node and PowerShell binaries in every verification shell:

```bash
export PATH="$PWD/artifacts/tools/node-v24.19.0-win-x64:$PWD/artifacts/tools/pwsh:$PATH"
```

---

### Task 1: Synthetic sample-data factory

**Files:**
- Create: `tests/sample.test.mjs`
- Modify: `src/sample.ts:1-112`
- Modify: `CHANGELOG.md:3-7`

**Interfaces:**
- Consumes: existing `sample(clinic = false): Project`, `calculate(project: Project)`, and `projectSchema`.
- Produces: `batterySample(): Project`, returning a new schema-valid Juniper Office project on every call.

- [ ] **Step 1: Write the failing factory test**

Create `tests/sample.test.mjs` with exactly:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { batterySample, sample } from '../src/sample.ts'
import { projectSchema } from '../shared/design.ts'
import { calculate } from '../shared/electrical.ts'

test('Juniper Office is an independent synthetic battery worksheet fixture', () => {
  const project = batterySample()
  assert.equal(project.name, 'Juniper Office')
  assert.equal(project.work, 'New construction')
  assert.equal(project.occupancy, 'Office')
  assert.equal(project.floors.length, 1)
  assert.equal(project.floors[0].base, 'office')
  assert.equal(project.floors[0].devices.length, 21)
  assert.equal(project.floors[0].routes.length, 5)
  assert.deepEqual(project.worksheet, {
    standby: 200,
    alarm: 600,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 7,
    charger: 8,
    source: 'Synthetic battery arithmetic fixture; not equipment documentation.',
  })
  for (const device of project.floors[0].devices) {
    assert.deepEqual(device.load, {
      standby: 0,
      alarm: 0,
      source: 'Synthetic zero-load base arithmetic fixture; not equipment data.',
    })
  }
  assert.doesNotThrow(() => projectSchema.parse(project))

  const result = calculate(project)
  assert.equal(result.standbyAh, 4.8)
  assert.equal(result.alarmAh, 0.1)
  assert.equal(result.raw, 4.9)
  assert.equal(result.adjusted, 5.88)
  assert.equal(result.required, 6.468)
  assert.equal(result.batteryRemaining, 0.532)

  const copy = batterySample()
  assert.notEqual(copy.id, project.id)
  assert.notEqual(copy.floors[0].id, project.floors[0].id)
  assert.notEqual(copy.floors[0].devices[0].id, project.floors[0].devices[0].id)
  copy.worksheet.battery = 9
  assert.equal(project.worksheet.battery, 7)

  assert.equal(sample().worksheet, undefined)
  assert.equal(sample(true).worksheet, undefined)
})
```

- [ ] **Step 2: Run the test and confirm the missing export fails**

Run:

```bash
node --test tests/sample.test.mjs
```

Expected: FAIL before implementation with a module-instantiation error stating that `../src/sample.ts` does not provide an export named `batterySample`. Do not proceed if the test instead fails because of a typo in the test or an unrelated environment problem.

- [ ] **Step 3: Implement the minimal factory**

Append this export to `src/sample.ts` after the existing `sample()` function:

```ts
export function batterySample(): Project {
  const p = sample()
  p.name = 'Juniper Office'
  p.floors[0].devices = p.floors[0].devices.map((device) => ({
    ...device,
    load: {
      standby: 0,
      alarm: 0,
      source: 'Synthetic zero-load base arithmetic fixture; not equipment data.',
    },
  }))
  p.worksheet = {
    standby: 200,
    alarm: 600,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 7,
    charger: 8,
    source: 'Synthetic battery arithmetic fixture; not equipment documentation.',
  }
  return p
}
```

Do not add parameters or generalize the existing boolean sample selector. Each `sample()` call already constructs fresh project, floor, device, and route IDs.

At the top of the existing `0.4.0 - In development` section in `CHANGELOG.md`, add:

```markdown
- Added a test-covered Juniper Office synthetic battery-sample factory with the approved base inputs and exact arithmetic expectations. The sample card, browser workflow and user documentation are implemented in the next checkpoint; application/specification/schema versions remain 0.4.0/0.1.0/1.
```

- [ ] **Step 4: Run focused tests and TypeScript**

Run:

```bash
node --test tests/sample.test.mjs && npm run check && git diff --check
```

Expected: one Node test passes with zero failures/skips, TypeScript exits 0, and the diff check exits 0.

- [ ] **Step 5: Commit and privately checkpoint the factory**

Run:

```bash
git add src/sample.ts tests/sample.test.mjs CHANGELOG.md \
  docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md \
  docs/superpowers/plans/2026-12-14-juniper-office-battery-sample.md
git commit -m "feat: add Juniper Office battery sample data"
git push origin dev/0.4.0-incomplete
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/dev/0.4.0-incomplete)"
```

Expected: the commit succeeds, the private push succeeds, and the local/remote SHA comparison exits 0.

---

### Task 2: Sample card and persisted browser workflow

**Files:**
- Modify: `src/main.tsx:28-36`
- Modify: `tests/workspace.spec.ts:116-139`
- Modify: `README.md:25`
- Modify: `CHANGELOG.md:3-9`

**Interfaces:**
- Consumes: `batterySample(): Project` from Task 1 and the existing `create(p: Project)` sample-copy flow.
- Produces: a third accessible button matching `/Sample Juniper Office/`; each click saves a distinct editable copy.

- [ ] **Step 1: Add the failing end-to-end scenario**

Append this test to `tests/workspace.spec.ts`:

```ts
test('the Juniper Office battery sample persists and each opened copy stays isolated', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Sample Juniper Office/ }).click()
  await expect(page.getByTestId('sheet')).toBeVisible()
  await expect(page.getByTestId('device')).toHaveCount(21)
  await expect(page.getByTestId('route')).toHaveCount(5)
  const original = page.url()

  await btn(page, 'Calculations').click()
  const inputs = [
    ['Base standby (mA)', '200'],
    ['Base alarm (mA)', '600'],
    ['Standby (hours)', '24'],
    ['Alarm (minutes)', '10'],
    ['Adjustment factor', '1.2'],
    ['Selected battery (Ah)', '7'],
    ['Charger maximum (Ah)', '8'],
    [
      'Basis for durations, adjustment and ratings · document, revision and page',
      'Synthetic battery arithmetic fixture; not equipment documentation.',
    ],
  ] as const
  for (const [label, value] of inputs) {
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(value)
  }
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('0.532 Ah')
  await page.keyboard.press('Escape')

  await page.reload()
  await btn(page, 'Calculations').click()
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('7')
  await page.getByLabel('Selected battery (Ah)', { exact: true }).fill('9')
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('2.532 Ah')
  await btn(page, 'Apply changes').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  await page.reload()
  await btn(page, 'Calculations').click()
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('9')
  await expect(page.locator('.calcReadout')).toContainText('2.532 Ah')
  await page.keyboard.press('Escape')

  await btn(page, 'Projects').click()
  await expect(page.getByRole('button', { name: /Sample Meridian Commons/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Sample Oakwood Clinic/ })).toBeVisible()
  await page.getByRole('button', { name: /Sample Juniper Office/ }).click()
  await expect(page).not.toHaveURL(original)
  await expect(page.getByTestId('device')).toHaveCount(21)
  await expect(page.getByTestId('route')).toHaveCount(5)
  await btn(page, 'Calculations').click()
  await expect(page.getByLabel('Selected battery (Ah)', { exact: true })).toHaveValue('7')
  await expect(page.getByTestId('estimate')).toHaveText('6.468 Ah')
  await expect(page.locator('.calcReadout')).toContainText('0.532 Ah')
})
```

- [ ] **Step 2: Run the browser scenario and confirm the card is absent**

The test service serves `dist`, so build before every focused browser run. Run:

```bash
npm run build && npx playwright test tests/workspace.spec.ts -g "Juniper Office"
```

Expected: FAIL because no accessible button matches `/Sample Juniper Office/`; this is the intended red result. Do not accept a failure caused by authentication, a missing test service, or another fixture problem.

- [ ] **Step 3: Expose the factory as the third sample card**

In `src/main.tsx`, replace the sample import and examples declaration with:

```ts
import { batterySample, sample } from './sample.ts'
```

```ts
const examples = [sample(), sample(true), batterySample()]
```

Keep the existing `examples.map()` and `create(p)` flow unchanged so the server creates an isolated saved project and replaces the project ID.

Replace the first two sentences of `README.md` line 25 with:

```markdown
Open Meridian Commons, Oakwood Clinic or Juniper Office to edit a synthetic copy. Juniper Office includes populated synthetic battery inputs for checking the existing worksheet. Place a symbol, switch to Select to drag it and click it to edit or lock.
```

Retain the remainder of that paragraph unchanged.

Replace Task 1's changelog bullet with:

```markdown
- Added Juniper Office as a third built-in editable sample with the native office plan, 21 placed devices, five routes and the approved synthetic battery inputs. Focused Node and browser coverage checks 6.468 Ah required, 0.532 Ah remaining, saved/reloaded edits and fresh-copy isolation. Application/specification/schema remain 0.4.0/0.1.0/1; complete verification and owner interactive acceptance are recorded separately.
```

- [ ] **Step 4: Run focused regression checks**

Run:

```bash
node --test tests/sample.test.mjs && npm run check && npm run build && npx playwright test tests/workspace.spec.ts -g "Juniper Office" && git diff --check
```

Expected: one focused Node test and one focused Chromium scenario pass with zero failures/skips; TypeScript, production build, and diff checks exit 0. The browser readout shows 6.468 Ah before and after reload, 2.532 Ah after selecting 9 Ah, and a fresh copy returns to 7 Ah/0.532 Ah.

- [ ] **Step 5: Commit and privately checkpoint the working sample**

Run:

```bash
git add src/main.tsx tests/workspace.spec.ts README.md CHANGELOG.md \
  docs/superpowers/plans/2026-12-14-juniper-office-battery-sample.md
git commit -m "feat: add Juniper Office battery sample"
git push origin dev/0.4.0-incomplete
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/dev/0.4.0-incomplete)"
git rev-parse HEAD
```

Expected: the commit/push and SHA comparison succeed. Record the full printed implementation SHA for the Task 3 evidence record.

---

### Task 3: Complete verification and recovery handoff

**Files:**
- Create: `evidence/juniper-office-sample.md`
- Modify: `docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md:7`
- Modify: `docs/superpowers/plans/2026-12-14-juniper-office-battery-sample.md`
- Modify: `PROGRESS.md:1-15`
- Modify: `HANDOFF.md:1-15`
- Modify: `TASKS.md:1-9`
- Modify: `CHANGELOG.md:3-9`
- Generated if changed: `REQUIREMENTS.md`, `STATUS.md`

**Interfaces:**
- Consumes: the remote-matched Task 2 implementation SHA and actual command output.
- Produces: a clean remote-matched documentation checkpoint with exact observed totals and owner interactive testing as the next action.

- [ ] **Step 1: Run the complete verification suite**

Run:

```bash
npm run verify
```

Expected: TypeScript and production build succeed; all 149 Node tests and all 34 Chromium scenarios pass with zero failures/skips. These totals are the prior verified 148 Node + 33 Chromium totals plus the two new tests. If any check fails, diagnose and fix it before recording success; do not change expected arithmetic to hide an implementation error.

- [ ] **Step 2: Record the observed result and next action**

Create `evidence/juniper-office-sample.md` with the following facts, using the full Task 2 SHA printed above and the actual verification totals:

```markdown
# Juniper Office battery sample evidence

**Date:** December 14, 2026
**Branch:** `dev/0.4.0-incomplete`
**Application/specification/schema:** 0.4.0 / 0.1.0 / 1

## Scope and implementation

The approved design is `docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md`. Record the full Task 2 implementation commit SHA reported by `git rev-parse HEAD` before this documentation commit. Changed production files are `src/sample.ts` and `src/main.tsx`; tests are `tests/sample.test.mjs` and `tests/workspace.spec.ts`; user documentation is `README.md`.

The third sample uses only the existing native office geometry. Its synthetic base worksheet is 200 mA standby, 600 mA alarm, 24 hours, 10 minutes, factor 1.2, selected battery 7 Ah and charger maximum 8 Ah. Existing Decimal operations produce 4.8 Ah standby, 0.1 Ah alarm, 4.9 Ah raw, 5.88 Ah adjusted, 0.588 Ah Studio reserve, 6.468 Ah required and 0.532 Ah remaining. Every device has explicit synthetic 0 mA standby/alarm contributions and a zero-load fixture source to isolate base arithmetic; other device/route electrical inputs and unrelated supply inputs remain unknown.

## Verification

Record the exact focused commands, full `npm run verify` command, pass/fail totals, skips and any failures observed while executing this plan. The successful baseline expectation is one new Node test and one new Chromium scenario, followed by 149 Node tests and 34 Chromium scenarios with zero failures/skips. `npm run status` and `git diff --check` must also exit 0 before closeout.

Owner interactive opening and battery-worksheet review remain the next acceptance action. Synthetic arithmetic and automated UI checks do not establish code-compliant placement, equipment ratings, professional approval, merge or release.
```

Do not retain the instructional sentences as if they were observations: replace the two record-directing sentences with the actual full SHA and actual command results. If a result differs, record the actual failure and leave the task open rather than claiming the expected result passed.

Change the design's `Status` line to:

```markdown
**Status:** Approved design; implementation and automated verification complete; awaiting owner interactive verification
```

At the top of `PROGRESS.md` and `HANDOFF.md`, add a new December 14, 2026 section stating: Juniper Office is the third built-in sample; `src/sample.ts` supplies independent synthetic data and `src/main.tsx` exposes it; focused and complete observed totals come from `evidence/juniper-office-sample.md`; application/specification/schema remain 0.4.0/0.1.0/1; next the owner opens Juniper Office and checks the saved battery worksheet; draft PR #6 remains draft/unmerged.

At the top of `TASKS.md`, set **Current** to the owner-requested Juniper Office sample's observed implementation/verification state and **Next** to interactive opening of Juniper Office, checking 6.468 Ah required and 0.532 Ah remaining, changing the selected battery, applying/reloading, and opening a fresh copy to confirm 7 Ah remains unchanged. Retain the existing M3 verification/review gates below this owner-testing action.

Append a changelog closeout bullet containing the actual complete Node/Chromium totals and the evidence path. Mark plan checkboxes only for steps actually completed; leave failed or unexecuted steps unchecked.

- [ ] **Step 3: Regenerate status and check the final diff**

Run:

```bash
npm run status && git diff --check && git status --short
```

Expected: status generation and diff checks exit 0. `git status --short` lists only intended plan/spec/changelog/progress/handoff/task/evidence files and any genuinely regenerated status files; no screenshots, credentials, local databases, or copied owner-input artifacts are staged.

- [ ] **Step 4: Commit, privately push, and compare the remote checkpoint**

Run:

```bash
git add CHANGELOG.md PROGRESS.md HANDOFF.md TASKS.md README.md REQUIREMENTS.md STATUS.md \
  docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md \
  docs/superpowers/plans/2026-12-14-juniper-office-battery-sample.md \
  evidence/juniper-office-sample.md
git commit -m "docs: record Juniper Office sample verification"
git push origin dev/0.4.0-incomplete
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/dev/0.4.0-incomplete)"
git status -sb
```

Expected: the documentation commit succeeds, local and remote full SHAs match, and the final status reports no ahead/behind divergence or uncommitted tracked changes. Hand the owner the exact Juniper Office testing action without claiming merge, release, or engineering approval.
