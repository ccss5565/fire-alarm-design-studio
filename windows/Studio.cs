using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("Fire Alarm Design Studio · Development")]
[assembly: AssemblyVersion("0.3.1.0")]
internal sealed class Studio : Form {
  const string Address = "http://127.0.0.1:4317";
  readonly Process service = new Process();
  readonly Button open = new Button();
  readonly Label status = new Label();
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
    var stop = new Button { Left=290,Top=133,Width=148,Height=40,Text="Stop and close" };
    stop.Click+=(s,e)=>Close();
    Controls.AddRange(new Control[]{title,status,open,stop});
    Shown+=(s,e)=>StartService();
    FormClosing+=(s,e)=>{
      if(!started || service.HasExited)return;
      if(open.Enabled && MessageBox.Show("Wait for Saved in the workspace before stopping. Stop the service now?",Text,MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes){
        e.Cancel=true;return;
      }
      stopping=true;
      service.StandardInput.Close();
      if(!service.WaitForExit(5000)){e.Cancel=true;status.Text="Waiting for local storage to finish. Please try closing again.";}
    };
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
      service.Exited+=(s,e)=>{
        if(stopping)return;
        open.Enabled=false;
        status.Text="The service stopped. Close any other running Studio instance and check local storage before retrying.";
      };
      service.OutputDataReceived+=(s,e)=>{
        if(e.Data==null || !e.Data.EndsWith(Address) || stopping || IsDisposed)return;
        BeginInvoke(new Action(()=>{
          status.Text="Development build · Synthetic data only\r\nKeep this window open while working in your browser.";
          if(e.Data.StartsWith("Administrator setup required ")){
            status.Text="First administrator setup code: "+code+"\r\nEnter this code in Studio. Keep this window open.";
          }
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
