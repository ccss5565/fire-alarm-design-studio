# One-Time Setup Code Clipboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository requires inline execution unless the owner explicitly authorizes subagents.

**Goal:** Let users select and copy the Windows launcher's one-time administrator setup code without manual transcription.

**Architecture:** Replace the code-bearing label presentation with a native read-only WinForms `TextBox` and a copy button in a first-run-only panel. Add a test-only STA C# harness that compiles with the production launcher and exercises its real controls without starting the service or touching a profile.

**Tech Stack:** .NET Framework 4.x WinForms/C#, Node 24.19.0 test runner, TypeScript 7, Playwright 1.66.0.

**Approved spec:** `docs/superpowers/specs/2026-12-13-setup-code-clipboard-design.md`

## Global Constraints

- Application `0.3.1`, specification `0.1.0`, project schema `1`; no SQLite migration.
- Work only on `dev/0.3.1-incomplete`; preserve earlier branches and draft PRs 1, 2 and 4.
- NEXT-07 is in scope. NEXT-10 launcher shutdown state remains separate.
- Use synthetic accounts and disposable profiles only. Preserve every existing installation and profile.
- Do not log, persist, screenshot, or retain actual setup codes, passwords, authenticator material, recovery kits, or account databases.
- The browser setup input keeps `autoComplete="off"`; server-side setup validation and incorrect-code rejection remain unchanged.
- The setup-code panel is cleared and hidden on ordinary startup and service exit.
- Use the workspace Node runtime and temporary directory in every shell:

```bash
export PATH="/c/Coding Projects/OnGuardBOS/.tools/node-v24.19.0-win-x64:/c/Coding Projects/OnGuardBOS/.tools/pwsh:$PATH"
export TEMP='C:\Coding Projects\OnGuardBOS\.tmp' TMP='C:\Coding Projects\OnGuardBOS\.tmp'
```

---

### Task 1: Native setup-code selection and clipboard regression

**Files:**
- Create: `windows/TestLauncher.cs`
- Create: `tests/launcher.test.mjs`
- Modify: `windows/Studio.cs:9-97`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: private WinForms fields `setup`, `setupCode`, `copySetup`, and `stop` used by the test harness through reflection.
- Produces: `ShowSetupCode(string code)`, `HideSetupCode()`, and `CopySetupCode()` private methods.
- Preserves: existing service startup, setup-code generation, `STUDIO_SETUP_CODE`, browser launch, and close behavior.

- [ ] **Step 1: Add the failing native-launcher harness**

Create `windows/TestLauncher.cs`:

```csharp
using System;
using System.Reflection;
using System.Windows.Forms;

internal static class TestLauncher {
  static void Require(bool condition, string message) {
    if(!condition) throw new Exception(message);
  }
  static T Field<T>(Studio form, string name) where T:Control {
    var field = typeof(Studio).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(field != null, "Missing launcher field: " + name);
    return (T)field.GetValue(form);
  }
  static void Call(Studio form, string name, params object[] args) {
    var method = typeof(Studio).GetMethod(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(method != null, "Missing launcher method: " + name);
    method.Invoke(form, args);
  }
  [STAThread]
  static void Main() {
    const string synthetic = "synthetic-setup-code";
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    var form = new Studio();
    try {
      var panel = Field<Panel>(form, "setup");
      var field = Field<TextBox>(form, "setupCode");
      var copy = Field<Button>(form, "copySetup");
      var status = Field<Label>(form, "status");
      Call(form, "ShowSetupCode", synthetic);
      Require(panel.Visible, "Setup panel was not shown");
      Require(field.ReadOnly, "Setup code must be read-only");
      Require(field.Text == synthetic, "Setup code changed");
      field.Focus();
      field.SelectAll();
      field.Copy();
      Require(Clipboard.GetText() == synthetic, "Native selection copy failed");
      Clipboard.SetText("synthetic-before-button");
      copy.PerformClick();
      Require(Clipboard.GetText() == synthetic, "Copy button failed");
      Require(status.Text == "Setup code copied. Paste it into the Setup code field in Studio.", "Missing copy confirmation");
      Require(!status.Text.Contains(synthetic), "Confirmation repeated the code");
      Call(form, "HideSetupCode");
      Require(field.Text.Length == 0, "Setup code was not cleared");
      Require(!panel.Visible, "Setup panel was not hidden");
      Console.WriteLine("Launcher setup-code selection, button copy, confirmation and clearing verified.");
    } finally {
      form.Dispose();
      try { Clipboard.Clear(); } catch { }
    }
  }
}
```

Create `tests/launcher.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('launcher setup code supports selection, button copy and secure clearing', (t) => {
  const dir = mkdtempSync(join(process.env.TEMP || tmpdir(), 'studio-launcher-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const executable = join(dir, 'LauncherTest.exe')
  const compiler = join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  execFileSync(compiler, [
    '/nologo',
    '/target:exe',
    '/platform:x64',
    '/optimize+',
    '/out:' + executable,
    '/codepage:65001',
    '/main:TestLauncher',
    resolve('windows/Profile.cs'),
    resolve('windows/Studio.cs'),
    resolve('windows/TestLauncher.cs'),
  ], { stdio: 'inherit' })
  assert.doesNotThrow(() => execFileSync(executable, [], { stdio: 'inherit', timeout: 20000 }))
})
```

- [ ] **Step 2: Run the focused test and confirm the expected red result**

Run:

```bash
node --test tests/launcher.test.mjs
```

Expected: FAIL because `setup`, `setupCode`, `copySetup`, `ShowSetupCode`, and `HideSetupCode` do not exist. The old launcher has no selectable field or copy action.

- [ ] **Step 3: Implement the native field, copy action, and clearing**

In `windows/Studio.cs`, add fields beside `open` and `status`:

```csharp
readonly Button stop = new Button();
readonly Panel setup = new Panel();
readonly TextBox setupCode = new TextBox();
readonly Button copySetup = new Button();
```

Replace the local `stop` declaration with initialization of the field:

```csharp
stop.SetBounds(290,133,148,40);
stop.Text="Stop and close";
```

Add the first-run controls before `Controls.AddRange`:

```csharp
setup.SetBounds(24,125,420,85);
setup.Visible=false;
var setupLabel = new Label { Left=0,Top=0,Width=410,Height=22,Text="First administrator setup code" };
setupCode.SetBounds(0,25,270,28);
setupCode.Name="setupCode";
setupCode.ReadOnly=true;
setupCode.ShortcutsEnabled=true;
setupCode.AccessibleName="One-time setup code";
copySetup.SetBounds(290,25,130,35);
copySetup.Name="copySetupCode";
copySetup.Text="Copy setup code";
copySetup.Click+=(s,e)=>CopySetupCode();
setup.Controls.AddRange(new Control[]{setupLabel,setupCode,copySetup});
```

Include `setup` in the form's `Controls.AddRange` array.

Add these methods before `Browse()`:

```csharp
void ShowSetupCode(string code) {
  setupCode.Text=code;
  setup.Visible=true;
  status.Text="First administrator setup required.\r\nCopy the code below, then paste it into Studio.";
  open.Top=220;
  stop.Top=220;
  ClientSize=new Size(470,290);
}
void HideSetupCode() {
  setupCode.Clear();
  setup.Visible=false;
  open.Top=133;
  stop.Top=133;
  ClientSize=new Size(470,200);
}
void CopySetupCode() {
  try {
    if(setupCode.Text.Length==0) return;
    Clipboard.SetText(setupCode.Text);
    status.Text="Setup code copied. Paste it into the Setup code field in Studio.";
  } catch {
    status.Text="Copy failed. Select the setup code and press Ctrl+C.";
    setupCode.Focus();
    setupCode.SelectAll();
  }
}
```

At the start of `service.Exited`, call `HideSetupCode()` before the existing `if(stopping)return;`.

Replace the output-ready setup presentation with:

```csharp
HideSetupCode();
status.Text="Development build · Synthetic data only\r\nKeep this window open while working in your browser.";
if(e.Data.StartsWith("Administrator setup required ")) ShowSetupCode(code);
```

Do not append the code to `status`, log it, or change the existing setup-code generation and service environment variable.

- [ ] **Step 4: Run focused and account verification**

Run:

```bash
node --test tests/launcher.test.mjs tests/accounts.test.mjs && npm run check
```

Expected: PASS. The harness verifies native selection/copy, button copy, confirmation, and clearing; the existing incorrect-code and account checks remain green.

- [ ] **Step 5: Record and commit the implementation checkpoint**

Add a `CHANGELOG.md` entry under `0.3.1` describing the native read-only field, copy button, confirmation, clearing, and actual focused test result. Mark NEXT-07 implemented locally but still awaiting full and interactive verification.

```bash
git add windows/Studio.cs windows/TestLauncher.cs tests/launcher.test.mjs CHANGELOG.md
git commit -m "fix: allow copying first-run setup code"
```

---

### Task 2: Full verification, contracts, Windows bundle, and private checkpoint

**Files:**
- Modify: `KNOWN_ISSUES.md`
- Modify: `TESTING.md`
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `STATUS.md`
- Modify: `evidence/current.json`

**Interfaces:**
- Documents the launcher selection/copy contract and synthetic STA UI harness.
- Separates automated development verification from pending interactive Windows clipboard acceptance.
- Produces a clean, privately pushed 0.3.1 checkpoint without merging.

- [ ] **Step 1: Update user, testing, issue, and continuity records**

In `README.md`, explain that first-run users can select the read-only code or use **Copy setup code**, then paste it into **Setup code**.

In `TESTING.md`, name `windows/TestLauncher.cs` and `tests/launcher.test.mjs`; explain that the STA harness compiles production launcher source and uses only a synthetic clipboard value without starting a service or touching profiles.

In `KNOWN_ISSUES.md`, mark NEXT-07 **Implemented; awaiting interactive verification** only after the remaining local steps pass. Retain mouse, Ctrl+C/Ctrl+V, keyboard-only, incorrect-code, confirmation, and post-enrollment clearing acceptance checks.

Update `CHANGELOG.md`, `PROGRESS.md`, `HANDOFF.md`, and `TASKS.md` with actual results. Keep NEXT-10 separate. Run `npm run status` after updating `evidence/current.json`; do not claim interactive results.

- [ ] **Step 2: Run complete local verification**

Run:

```bash
npm ci --ignore-scripts && npm run status && npm run verify
```

Expected: clean dependency installation, TypeScript PASS, 48 Node tests PASS, production build PASS, and 21 Playwright scenarios PASS with zero failures or skips. Record actual totals rather than relying on the expected count.

- [ ] **Step 3: Build and hash the Windows development bundle**

Run:

```bash
npm run package:windows
bundle=$(< artifacts/package-path.txt)
sha256sum "$bundle/Studio.exe"
```

Expected: packaged startup/persistence PASS and a successful independent SHA-256 calculation. Do not install the bundle on the owner PC. The hosted workflow builds the unsigned installer and sidecar hash separately.

- [ ] **Step 4: Check the final diff and repository consistency**

Run:

```bash
git diff --check && npm run status && git status --short
```

Expected: no whitespace errors and only intended source/test/documentation changes. Confirm no setup codes, screenshots, databases, recovery kits, or owner profile files are staged.

- [ ] **Step 5: Commit, push privately, and verify the remote SHA**

```bash
git add KNOWN_ISSUES.md TESTING.md README.md CHANGELOG.md PROGRESS.md HANDOFF.md TASKS.md STATUS.md evidence/current.json
git commit -m "docs: verify setup code clipboard support"
git push origin dev/0.3.1-incomplete
printf 'LOCAL ' && git rev-parse HEAD
printf 'REMOTE ' && git ls-remote origin refs/heads/dev/0.3.1-incomplete
```

Expected: matching local and remote commit IDs. Keep draft PR 4 unmerged and record actual hosted Windows run IDs and totals when available.

- [ ] **Step 6: Obtain interactive clipboard acceptance**

Using the verified unsigned 0.3.1 installer and a fresh disposable profile, ask the owner to test mouse selection/Ctrl+C, button copying with keyboard-only navigation, Ctrl+V into **Setup code**, successful enrollment, incorrect-code rejection, non-secret confirmation, and post-enrollment clearing. Record pass/fail text only. Do not retain actual codes, clipboard captures, credentials, screenshots containing secrets, or recovery material. Leave NEXT-07 awaiting verification until these checks pass; do not merge or release.

## Execution Note

Use `superpowers:executing-plans` for inline execution in this session. Do not dispatch subagents unless the owner explicitly authorizes that different execution mode.
