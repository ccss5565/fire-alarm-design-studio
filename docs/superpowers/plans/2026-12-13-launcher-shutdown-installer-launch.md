# NEXT-10 Launcher Shutdown and Installer Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository requires inline execution unless the owner explicitly authorizes subagents.

**Goal:** Clear the Windows launcher's stale shutdown state after delayed service exit and add a default-on **Launch Fire Alarm Design Studio** checkbox to the installer's finish page.

**Architecture:** Extract named production close and service-exit transitions used by the real WinForms handlers. Exercise those transitions and the original event path with a separate synthetic STA harness and child process, without opening a browser or accessing a real profile. Add one standard Inno Setup post-install run entry with safe silent-install behavior.

**Tech Stack:** .NET Framework 4.x WinForms/C#, Node 24.19.0 test runner, Inno Setup 6, TypeScript 7, Playwright 1.66.0.

**Approved spec:** `docs/superpowers/specs/2026-12-13-launcher-shutdown-installer-launch-design.md`

## Global Constraints

- Application `0.3.1`, specification `0.1.0`, project schema `1`; no migration.
- Work inline on `dev/0.3.1-incomplete`; preserve draft PRs 1, 2 and 4 and all installations/profiles.
- NEXT-07, NEXT-08 and NEXT-09 remain Verified. NEXT-10 is the only behavior fix in this plan.
- Never force-kill the production service. Synthetic child cleanup may terminate only its own test process.
- Do not add a production test mode, environment-variable branch or browser launch to the harness.
- Do not retain actual setup codes, credentials, screenshots containing secrets, clipboard captures, recovery material or account databases.
- The installer launch checkbox is checked by default and skipped during silent installations.
- Keep PR 4 draft and unmerged. No owner-PC installation or release.
- Use this shell environment:

```bash
export PATH="/c/Coding Projects/OnGuardBOS/.tools/node-v24.19.0-win-x64:/c/Coding Projects/OnGuardBOS/.tools/pwsh:$PATH"
export TEMP='C:\Coding Projects\OnGuardBOS\.tmp' TMP='C:\Coding Projects\OnGuardBOS\.tmp'
```

---

### Task 1: Reproduce the stale shutdown state with a synthetic native harness

**Files:**
- Create: `windows/TestShutdown.cs`
- Modify: `tests/launcher.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: existing private `Studio.StartService()`, `service`, `started`, `stopping`, `open`, `stop` and `status` members.
- Produces: a red reproduction of the original `FormClosing`/`Exited` path and harness helpers used for the green transition tests in Task 2.

- [ ] **Step 1: Add the failing shutdown harness**

Create `windows/TestShutdown.cs` with the following complete harness. The first case drives the existing production event path and must fail on the stale status/control assertion before Task 2. The remaining cases use the named methods introduced in Task 2.

```csharp
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

internal static class TestShutdown {
  const string Waiting = "Waiting for local storage to finish. Please try closing again.";
  const string Stopped = "The local service stopped. You can close this window.";

  static void Require(bool condition, string message) {
    if(!condition) throw new Exception(message);
  }
  static T Field<T>(Studio form, string name) {
    var field = typeof(Studio).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(field != null, "Missing launcher field: " + name);
    return (T)field.GetValue(form);
  }
  static void Set(Studio form, string name, bool value) {
    var field = typeof(Studio).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(field != null, "Missing launcher field: " + name);
    field.SetValue(form, value);
  }
  static bool Flag(Studio form, string name) {
    var field = typeof(Studio).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(field != null, "Missing launcher field: " + name);
    return (bool)field.GetValue(form);
  }
  static void Call(Studio form, string name, params object[] args) {
    var method = typeof(Studio).GetMethod(name, BindingFlags.Instance | BindingFlags.NonPublic);
    Require(method != null, "Missing launcher method: " + name);
    try { method.Invoke(form, args); }
    catch(TargetInvocationException error) { throw error.InnerException ?? error; }
  }
  static Studio NewForm() {
    return (Studio)Activator.CreateInstance(typeof(Studio), true);
  }
  static Process StartSynthetic(Studio form, int delay) {
    Environment.SetEnvironmentVariable("STUDIO_TEST_EXIT_DELAY", delay.ToString());
    var service = Field<Process>(form, "service");
    service.StartInfo = new ProcessStartInfo(
      Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "node.exe"),
      "service.mjs --desktop"
    ) {
      WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory,
      UseShellExecute = false,
      CreateNoWindow = true,
      RedirectStandardInput = true,
      RedirectStandardOutput = true
    };
    Require(service.Start(), "Synthetic service did not start");
    Set(form, "started", true);
    return service;
  }
  static void RaiseExited(Process service) {
    var method = typeof(Process).GetMethod("OnExited", BindingFlags.Instance | BindingFlags.NonPublic);
    Require(method != null, "Missing Process.OnExited");
    method.Invoke(service, null);
  }
  static void Cleanup(Studio form, Process service) {
    try {
      if(service != null) {
        if(!service.HasExited) {
          try { service.StandardInput.Close(); } catch { }
          if(!service.WaitForExit(1000)) {
            service.Kill();
            service.WaitForExit();
          }
        }
        service.Dispose();
      }
    } finally {
      if(form != null) form.Dispose();
    }
  }
  static void DelayedExitClearsStaleState() {
    var form = NewForm();
    Process service = null;
    try {
      Environment.SetEnvironmentVariable("STUDIO_TEST_EXIT_DELAY", "5500");
      Call(form, "StartService");
      service = Field<Process>(form, "service");
      service.EnableRaisingEvents = false;
      var open = Field<Button>(form, "open");
      var status = Field<Label>(form, "status");
      open.Enabled = false; // Bypass only the modal prompt; the original close event still runs.
      form.Close();
      Require(!form.IsDisposed, "Timed-out close was not canceled");
      Require(status.Text == Waiting, "Timed-out close did not show the waiting message");
      open.Enabled = true; // Represents the ready control left stale by the original exit handler.
      Require(service.WaitForExit(3000), "Synthetic delayed service did not exit");
      RaiseExited(service);
      Require(status.Text == Stopped, "Service exit left the stale waiting message");
      Require(!open.Enabled, "Service exit left Open workspace enabled");
      Require(Field<Button>(form, "stop").Enabled, "Stop and close must remain available");
      Console.WriteLine("Delayed exit clears the stale shutdown state.");
    } finally { Cleanup(form, service); }
  }
  static void CanceledClosePreservesWorkspace() {
    var form = NewForm();
    Process service = null;
    try {
      service = StartSynthetic(form, 5000);
      var open = Field<Button>(form, "open");
      var status = Field<Label>(form, "status");
      open.Enabled = true;
      status.Text = "Synthetic workspace running";
      var closing = new FormClosingEventArgs(CloseReason.UserClosing, false);
      Call(form, "CloseService", closing, (bool?)false, 25);
      Require(closing.Cancel, "Canceled confirmation did not cancel close");
      Require(!Flag(form, "stopping"), "Canceled confirmation requested shutdown");
      Require(open.Enabled, "Canceled confirmation disabled the workspace");
      Require(status.Text == "Synthetic workspace running", "Canceled confirmation changed status");
      Require(!service.HasExited, "Canceled confirmation stopped the service");
      Console.WriteLine("Canceled close preserves the running workspace.");
    } finally { Cleanup(form, service); }
  }
  static void OrdinaryCloseExitsGracefully() {
    var form = NewForm();
    Process service = null;
    try {
      service = StartSynthetic(form, 0);
      Field<Button>(form, "open").Enabled = false;
      var closing = new FormClosingEventArgs(CloseReason.UserClosing, false);
      Call(form, "CloseService", closing, (bool?)true, 1000);
      Require(!closing.Cancel, "Graceful shutdown was canceled");
      Require(service.HasExited, "Graceful shutdown did not exit the synthetic service");
      Require(Flag(form, "stopping"), "Graceful shutdown did not record the stop request");
      Console.WriteLine("Ordinary close exits gracefully.");
    } finally { Cleanup(form, service); }
  }
  static void UnexpectedExitKeepsDiagnostic() {
    var form = NewForm();
    try {
      var open = Field<Button>(form, "open");
      open.Enabled = true;
      Set(form, "stopping", false);
      Call(form, "ServiceStopped");
      Require(!open.Enabled, "Unexpected exit left Open workspace enabled");
      Require(Field<Label>(form, "status").Text == "The service stopped. Close any other running Studio instance and check local storage before retrying.", "Unexpected-exit diagnostic changed");
      Console.WriteLine("Unexpected exit retains its diagnostic.");
    } finally { Cleanup(form, null); }
  }
  static void FreshLauncherStartsClean() {
    var form = NewForm();
    Process service = null;
    try {
      Require(!Flag(form, "stopping"), "New launcher retained stop state");
      Require(!Flag(form, "started"), "New launcher retained start state");
      Require(!Field<Button>(form, "open").Enabled, "New launcher enabled the workspace prematurely");
      service = StartSynthetic(form, 5000);
      Require(Flag(form, "started"), "Fresh launcher did not start its synthetic service");
      Require(!Flag(form, "stopping"), "Fresh launcher inherited stop state");
      Console.WriteLine("Fresh launcher starts with clean instance state.");
    } finally { Cleanup(form, service); }
  }

  [STAThread]
  static void Main(string[] args) {
    if(args.Length == 2 && args[0] == "service.mjs") {
      Console.In.ReadToEnd();
      Thread.Sleep(Int32.Parse(Environment.GetEnvironmentVariable("STUDIO_TEST_EXIT_DELAY") ?? "0"));
      return;
    }
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    File.Copy(Application.ExecutablePath, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "node.exe"), true);
    try {
      DelayedExitClearsStaleState();
      CanceledClosePreservesWorkspace();
      OrdinaryCloseExitsGracefully();
      UnexpectedExitKeepsDiagnostic();
      FreshLauncherStartsClean();
      Console.WriteLine("Launcher shutdown transitions verified.");
    } finally {
      Environment.SetEnvironmentVariable("STUDIO_TEST_EXIT_DELAY", null);
    }
  }
}
```

Append this test to `tests/launcher.test.mjs`:

```js
test('launcher delayed exit, canceled close and restart keep accurate state', (t) => {
  const dir = mkdtempSync(join(process.env.TEMP || tmpdir(), 'studio-shutdown-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const executable = join(dir, 'ShutdownTest.exe')
  const compiler = join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  execFileSync(compiler, [
    '/nologo',
    '/target:exe',
    '/platform:x64',
    '/optimize+',
    '/out:' + executable,
    '/codepage:65001',
    '/main:TestShutdown',
    resolve('windows/Profile.cs'),
    resolve('windows/Studio.cs'),
    resolve('windows/TestShutdown.cs'),
  ], { stdio: 'inherit' })
  assert.doesNotThrow(() => execFileSync(executable, [], { stdio: 'inherit', timeout: 30000 }))
})
```

Record in `CHANGELOG.md` that the new harness reproduces NEXT-10 using only a synthetic child process and does not access a real profile.

- [ ] **Step 2: Run the focused harness and confirm the original defect**

Run:

```bash
node --test tests/launcher.test.mjs
```

Expected: the existing clipboard test passes; the new shutdown test FAILS after the delayed close because `Service exit left the stale waiting message` (and the workspace control remains enabled). The failure must come from the original `Exited` early return, not a missing named method.

- [ ] **Step 3: Commit the red regression checkpoint**

```bash
git add windows/TestShutdown.cs tests/launcher.test.mjs CHANGELOG.md
git commit -m "test: reproduce NEXT-10 stale launcher shutdown"
```

---

### Task 2: Correct close and service-exit transitions

**Files:**
- Modify: `windows/Studio.cs:57-65,112-117`
- Test: `windows/TestShutdown.cs`
- Test: `tests/launcher.test.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: `CloseService(FormClosingEventArgs e, bool? confirmed = null, int waitMilliseconds = 5000)` for the real `FormClosing` handler and harness-only confirmation/short-wait invocation.
- Produces: `ServiceStopped()` for the real `Process.Exited` handler and direct synthetic transition checks.
- Preserves: all existing public behavior, production five-second wait and confirmation text.

- [ ] **Step 1: Replace the anonymous close handler with the named production method**

In `windows/Studio.cs`, replace the existing `FormClosing` lambda with:

```csharp
    FormClosing+=(s,e)=>CloseService(e);
```

Add this method immediately before `ShowSetupCode`:

```csharp
  void CloseService(FormClosingEventArgs e, bool? confirmed = null, int waitMilliseconds = 5000) {
    if(!started || service.HasExited)return;
    if(open.Enabled){
      bool approved = confirmed ?? MessageBox.Show("Wait for Saved in the workspace before stopping. Stop the service now?",Text,MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes;
      if(!approved){e.Cancel=true;return;}
    }
    if(!stopping){
      stopping=true;
      service.StandardInput.Close();
    }
    if(!service.WaitForExit(waitMilliseconds)){e.Cancel=true;status.Text="Waiting for local storage to finish. Please try closing again.";}
  }
```

The optional arguments are used only by the synthetic harness. The actual event call retains the production confirmation and five-second wait. Keeping `stopping` set after a timeout continues to suppress late output; subsequent close attempts do not close standard input again.

- [ ] **Step 2: Always update launcher state when the service exits**

Replace the existing `service.Exited` lambda with:

```csharp
      service.Exited+=(s,e)=>ServiceStopped();
```

Add this method immediately before `CloseService`:

```csharp
  void ServiceStopped() {
    HideSetupCode();
    open.Enabled=false;
    status.Text=stopping
      ? "The local service stopped. You can close this window."
      : "The service stopped. Close any other running Studio instance and check local storage before retrying.";
  }
```

Do not add an early return for `stopping`, do not force termination and do not change `OutputDataReceived` suppression.

- [ ] **Step 3: Run focused verification**

Run:

```bash
node --test tests/launcher.test.mjs && npm run check
```

Expected: both launcher tests PASS, including the original delayed-event reproduction, canceled confirmation, graceful close, unexpected exit and fresh-instance checks; TypeScript PASS.

- [ ] **Step 4: Record and commit the correction**

Add a `CHANGELOG.md` entry stating that delayed exit now clears the waiting state and disables **Open workspace**, canceled close preserves the running workspace, and ordinary shutdown/restart checks pass without forced termination.

```bash
git add windows/Studio.cs CHANGELOG.md
git commit -m "fix: clear launcher state after delayed service exit"
```

---

### Task 3: Add the default-on installer launch option

**Files:**
- Modify: `tests/setup.test.mjs`
- Modify: `windows/studio.iss`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: one Inno Setup `[Run]` entry targeting `{app}\Studio.exe` with `nowait postinstall skipifsilent runasoriginaluser` and no `unchecked`.

- [ ] **Step 1: Add the failing installer-source regression**

Append to `tests/setup.test.mjs`:

```js
test('installer offers default-on Studio launch only after interactive setup', () => {
  const source = readFileSync('windows/studio.iss', 'utf8')
  const runSection = source.split('[Run]')[1]?.split(/\r?\n\[/)[0]
  assert.ok(runSection, 'Missing installer Run section')
  const entries = runSection.split(/\r?\n/).filter((line) => line.includes('{app}\\Studio.exe'))
  assert.equal(entries.length, 1)
  const entry = entries[0]
  assert.match(entry, /Description:\s*"\{cm:LaunchProgram,Fire Alarm Design Studio\}"/i)
  for (const flag of ['nowait', 'postinstall', 'skipifsilent', 'runasoriginaluser']) {
    assert.match(entry, new RegExp(`Flags:[^\\r\\n]*\\b${flag}\\b`, 'i'))
  }
  assert.doesNotMatch(entry, /\bunchecked\b/i)
})
```

- [ ] **Step 2: Confirm the installer regression fails before implementation**

Run:

```bash
node --test tests/setup.test.mjs
```

Expected: the existing setup regression passes; the new test FAILS with `Missing installer Run section`.

- [ ] **Step 3: Add the standard post-install entry**

Insert this section between `[Icons]` and `[Code]` in `windows/studio.iss`:

```ini
[Run]
Filename: "{app}\Studio.exe"; Description: "{cm:LaunchProgram,Fire Alarm Design Studio}"; Flags: nowait postinstall skipifsilent runasoriginaluser
```

Do not add `unchecked`, a second launch entry or any silent-install override.

- [ ] **Step 4: Run focused installer verification**

Run:

```bash
node --test tests/setup.test.mjs && npm run check
```

Expected: both setup tests PASS and TypeScript PASS. This proves the installer contract; interactive default/selected/cleared behavior remains an owner acceptance check.

- [ ] **Step 5: Record and commit the installer change**

Add a `CHANGELOG.md` entry for the default-on finish-page launch option and silent-install suppression.

```bash
git add tests/setup.test.mjs windows/studio.iss CHANGELOG.md
git commit -m "feat: offer Studio launch at installer finish"
```

---

### Task 4: Full verification, contracts, packaging and private checkpoint

**Files:**
- Modify: `README.md`
- Modify: `TESTING.md`
- Modify: `KNOWN_ISSUES.md`
- Modify: `CHANGELOG.md`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `STATUS.md` through `npm run status`
- Modify: `evidence/current.json`

**Interfaces:**
- Documents the named shutdown transitions, synthetic child harness and installer launch contract.
- Produces a tested unsigned installer and a privately pushed checkpoint with NEXT-10 **Implemented; awaiting interactive verification**, not Verified.

- [ ] **Step 1: Update user, testing and issue contracts**

In `README.md`, document the default-on finish-page launch checkbox and the cleared-checkbox opt-out. In `TESTING.md`, name `windows/TestShutdown.cs` and explain its synthetic child process, original delayed-event reproduction, canceled confirmation, graceful close, unexpected exit and fresh-instance coverage. In `KNOWN_ISSUES.md`, keep NEXT-10 **Implemented; awaiting interactive verification** until owner acceptance; include delayed exit, canceled close, normal restart, profile persistence and installer checkbox checks.

Update `CHANGELOG.md`, `PROGRESS.md`, `HANDOFF.md` and `TASKS.md` with actual focused results and the remaining acceptance gates. Update `evidence/current.json` with actual results and run `npm run status`; do not invent hosted or interactive evidence.

- [ ] **Step 2: Run complete local verification**

Run:

```bash
npm ci --ignore-scripts && npm run status && npm run verify
```

Expected: clean dependency installation, TypeScript PASS, **50 Node tests** PASS, production build PASS and **21 browser scenarios** PASS with zero failures or skips. Record actual totals from the commands rather than relying on these expected values.

- [ ] **Step 3: Build and hash the Windows development bundle**

Run:

```bash
npm run package:windows
bundle=$(< artifacts/package-path.txt)
sha256sum "$bundle/Studio.exe"
```

Expected: packaged startup, static assets, orderly shutdown and persisted project verification PASS; independent SHA-256 printed. Do not install the bundle on the owner PC.

- [ ] **Step 4: Check the final diff and repository consistency**

Run:

```bash
git diff --check && npm run status && git status --short
```

Expected: no whitespace errors and only intended source/test/documentation changes. Confirm no profiles, databases, setup codes, screenshots, recovery kits or credentials are staged.

- [ ] **Step 5: Commit and push the local verification checkpoint**

```bash
git add README.md TESTING.md KNOWN_ISSUES.md CHANGELOG.md PROGRESS.md HANDOFF.md TASKS.md STATUS.md evidence/current.json
git commit -m "docs: verify NEXT-10 launcher and installer changes"
git push origin dev/0.3.1-incomplete
printf 'LOCAL ' && git rev-parse HEAD
printf 'REMOTE ' && git ls-remote origin refs/heads/dev/0.3.1-incomplete
```

Expected: matching local and remote commit IDs. Inspect both hosted Windows runs and record actual totals from their logs. Download the selected unsigned installer, verify its sidecar and independently calculated SHA-256, and update the evidence/PR body without merging.

- [ ] **Step 6: Obtain interactive Windows acceptance**

Using the hash-verified unsigned installer and synthetic/disposable profiles only, ask the owner to verify:

1. Finish-page **Launch Fire Alarm Design Studio** is checked by default.
2. Selected launch starts Studio; repeating setup with the checkbox cleared does not.
3. Delayed close changes from the waiting message to **The local service stopped. You can close this window.** after service exit, with **Open workspace** disabled.
4. Canceling close preserves the running workspace.
5. Normal stop/close and fresh restart preserve project data.

Record pass/fail text only. Do not retain secrets or account data. Mark NEXT-10 Verified only after all applicable checks pass. Keep PR 4 draft and unmerged; independent review and release gates remain separate.

## Execution Note

Use `superpowers:executing-plans` for inline execution. Do not dispatch subagents unless the owner explicitly authorizes that different execution mode.
