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
        service.SynchronizingObject = null;
        try { service.CancelOutputRead(); } catch { }
        Application.DoEvents();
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
      Require(Flag(form, "started"), "Synthetic service did not start: " + Field<Label>(form, "status").Text);
      Require(!service.HasExited, "Synthetic service exited before close");
      service.EnableRaisingEvents = false;
      var open = Field<Button>(form, "open");
      var status = Field<Label>(form, "status");
      open.Enabled = false; // Bypass only the modal prompt; the original close event still runs.
      var handle = form.Handle; // Create the native window so Close raises FormClosing without Shown.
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
