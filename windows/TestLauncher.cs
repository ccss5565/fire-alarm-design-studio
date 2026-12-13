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
  static bool RequestedVisible(Control control) {
    var state = typeof(Control).GetMethod("GetState", BindingFlags.Instance | BindingFlags.NonPublic);
    return (bool)state.Invoke(control, new object[]{2});
  }
  static void Click(Button button) {
    var click = typeof(Button).GetMethod("OnClick", BindingFlags.Instance | BindingFlags.NonPublic);
    click.Invoke(button, new object[]{EventArgs.Empty});
  }
  [STAThread]
  static void Main() {
    const string synthetic = "synthetic-setup-code";
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    var form = (Studio)Activator.CreateInstance(typeof(Studio), true);
    try {
      var panel = Field<Panel>(form, "setup");
      var field = Field<TextBox>(form, "setupCode");
      var copy = Field<Button>(form, "copySetup");
      var status = Field<Label>(form, "status");
      Call(form, "ShowSetupCode", synthetic);
      Require(RequestedVisible(panel), "Setup panel was not shown");
      Require(field.ReadOnly, "Setup code must be read-only");
      Require(field.Text == synthetic, "Setup code changed");
      field.Focus();
      field.SelectAll();
      field.Copy();
      Require(Clipboard.GetText() == synthetic, "Native selection copy failed");
      Clipboard.SetText("synthetic-before-button");
      Click(copy);
      Require(Clipboard.GetText() == synthetic, "Copy button failed");
      Require(status.Text == "Setup code copied. Paste it into the Setup code field in Studio.", "Missing copy confirmation");
      Require(!status.Text.Contains(synthetic), "Confirmation repeated the code");
      Call(form, "HideSetupCode");
      Require(field.Text.Length == 0, "Setup code was not cleared");
      Require(!RequestedVisible(panel), "Setup panel was not hidden");
      Console.WriteLine("Launcher setup-code selection, button copy, confirmation and clearing verified.");
    } finally {
      form.Dispose();
      try { Clipboard.Clear(); } catch { }
    }
  }
}
