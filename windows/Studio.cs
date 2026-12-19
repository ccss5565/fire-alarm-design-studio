using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("Fire Alarm Design Studio · Development")]
[assembly: AssemblyVersion("0.10.0.0")]
internal sealed class Studio : Form {
  const string Address = "http://127.0.0.1:4317";
  readonly Process service = new Process();
  readonly Button open = new Button();
  readonly Button stop = new Button();
  readonly Label status = new Label();
  readonly Panel setup = new Panel();
  readonly TextBox setupCode = new TextBox();
  readonly Button copySetup = new Button();
  bool stopping;
  bool started;
  Studio(){
    Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    Text = "Fire Alarm Design Studio";
    ClientSize = new Size(470,200);
    StartPosition = FormStartPosition.CenterScreen;
    FormBorderStyle = FormBorderStyle.FixedDialog;
    MaximizeBox = false;
    Font = new Font("Segoe UI",10);
    BackColor = Color.White;
    var title = new Label { Left=24,Top=18,Width=425,Height=35,Text="Fire Alarm Design Studio",Font=new Font("Segoe UI",15,FontStyle.Bold) };
    status.SetBounds(24,60,424,65);
    status.Text="Starting your local workspace…";
    open.SetBounds(24,133,245,40);
    open.Enabled=false;
    open.Text="Open workspace";
    open.BackColor=Color.FromArgb(206,33,48);
    open.ForeColor=Color.White;
    open.FlatStyle=FlatStyle.Flat;
    open.Click+=(s,e)=>Browse();
    stop.SetBounds(290,133,148,40);
    stop.Text="Stop and close";
    stop.Click+=(s,e)=>Close();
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
    Controls.AddRange(new Control[]{title,status,setup,open,stop});
    Shown+=(s,e)=>StartService();
    FormClosing+=(s,e)=>CloseService(e);
  }
  void ServiceStopped() {
    HideSetupCode();
    open.Enabled=false;
    status.Text=stopping
      ? "The local service stopped. You can close this window."
      : "The service stopped. Close any other running Studio instance and check local storage before retrying.";
  }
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
  void Browse(){
    try { Process.Start(new ProcessStartInfo(Address){UseShellExecute=true}); }
    catch { status.Text="Open "+Address+" in your browser."; }
  }
  void StartService(){
    try {
      var dir=AppDomain.CurrentDomain.BaseDirectory;
      var info=new ProcessStartInfo(Path.Combine(dir,"node.exe"),"service.mjs --desktop"){
        WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,
        RedirectStandardInput=true,RedirectStandardOutput=true
      };
      info.EnvironmentVariables["STUDIO_DATA"]=Path.Combine(Profile.Root,"Data");
      info.EnvironmentVariables["STUDIO_LEGACY"]=Path.Combine(Profile.Legacy,"Data","studio.sqlite");
      info.EnvironmentVariables["PORT"]="4317";
      var code=Guid.NewGuid().ToString("N").Substring(0,12);
      info.EnvironmentVariables["STUDIO_SETUP_CODE"]=code;
      service.StartInfo=info;
      service.EnableRaisingEvents=true;
      service.SynchronizingObject=this;
      service.Exited+=(s,e)=>ServiceStopped();
      service.OutputDataReceived+=(s,e)=>{
        if(e.Data==null || !e.Data.EndsWith(Address) || stopping || IsDisposed)return;
        BeginInvoke(new Action(()=>{
          HideSetupCode();
          status.Text="Development build · Synthetic data only\r\nKeep this window open while working in your browser.";
          if(e.Data.StartsWith("Administrator setup required ")) ShowSetupCode(code);
          open.Enabled=true;
          Browse();
        }));
      };
      started=service.Start();
      service.BeginOutputReadLine();
    } catch {status.Text="The local runtime could not start. Check the installation and local storage.";}
  }
  [STAThread] static void Main(string[] args){
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    if(args.Length==1 && args[0]=="--retention"){ Profile.Ask(); return; }
    bool first;
    using(var guard = new System.Threading.Mutex(true,"FireAlarmDesignStudioLocal",out first)){
      if(!first){MessageBox.Show("Studio is already running. Use Open workspace in the service window.");return;}
      Application.Run(new Studio());
    }
  }
}
