using System;
using System.IO;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Drawing;
using System.Text.RegularExpressions;
internal static class Profile {
  internal static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Fire Alarm Design Studio");
  internal static readonly string Legacy = Root + " Dev";
  static readonly string[] labels={"User settings and preferences","Saved projects, accounts and drawings (both versions)","Downloaded catalogs and references","Studio backups"};
  internal static void Ask(){
    using(var form=new Form()){
      form.Text="Fire Alarm Design Studio · Uninstall";
      form.StartPosition=FormStartPosition.CenterScreen;
      form.FormBorderStyle=FormBorderStyle.FixedDialog;
      form.MaximizeBox=false;form.MinimizeBox=false;
      form.Font=new Font("Segoe UI",10);
      form.AutoScaleMode=AutoScaleMode.Dpi;
      form.ClientSize=new Size(570,385);
      form.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      form.Controls.Add(new Label{Left=22,Top=18,Height=36,Width=520,Text="What would you like to keep?",Font=new Font("Segoe UI",15,FontStyle.Bold)});
      form.Controls.Add(new Label{Left=24,Top=60,Height=58,Width=520,Text="The program will be removed. Clear a box to remove that data for "+Environment.UserName+". Closing this window keeps all data."});
      var checks=new CheckBox[4];
      for(int i=0;i<4;i++){
        checks[i]=new CheckBox{Text=labels[i],Left=24,Top=112+31*i,Width=526,Height=27,Checked=true};
        form.Controls.Add(checks[i]);
      }
      form.Controls.Add(new Label{Text="Profile folders:\r\n"+Root+"\r\n"+Legacy,Left=24,Top=245,Width=524,Height=75,AutoEllipsis=true});
      var next=new Button{Left=339,Top=330,Width=205,Height=36,Text="Continue uninstall"};
      form.Controls.Add(next);
      next.Click+=(sender,e)=>{
        bool[] keep=Array.ConvertAll(checks,x=>x.Checked);
        var remove=new List<string>();
        for(int i=0;i<4;i++)if(!keep[i])remove.Add(labels[i]);
        if(remove.Count!=0){
          var question="Permanently delete the following data?\r\n\r\n"+String.Join("\r\n",remove)+"\r\n\r\nThis cannot be undone.";
          if(MessageBox.Show(form,question,"Confirm permanent removal",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
          try{Clean(Root,Legacy,keep);}catch(Exception err){MessageBox.Show(form,"Some files were retained. "+err.Message,"Review profile folders");}
        }
        form.Close();
      };
      form.ShowDialog();
    }
  }
  // Never traverse arbitrary profile content or reparse points.
  static void Known(string root,string folder,params string[] files){
    string dir=Path.Combine(root,folder);
    if(!Directory.Exists(dir))return;
    foreach(var path in new[]{root,dir}){
      if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked folder retained: "+path);
    }
    foreach(var name in files){
      var path=Path.Combine(dir,name);
      if(File.Exists(path)&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0) File.Delete(path);
    }
    if(Directory.GetFileSystemEntries(dir).Length==0) Directory.Delete(dir,false);
  }
  static void Sources(string root){
    string data=Path.Combine(root,"Data"),dir=Path.Combine(data,"studio.catalog.sqlite.sources");
    if(!Directory.Exists(dir))return;
    foreach(var path in new[]{root,data,dir}){
      if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked folder retained: "+path);
    }
    foreach(var path in Directory.GetFiles(dir)){
      string name=Path.GetFileName(path);
      bool managed=Regex.IsMatch(name,@"\A[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:pdf|pending)\z");
      if(managed&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0)File.Delete(path);
    }
    if(Directory.GetFileSystemEntries(dir).Length==0)Directory.Delete(dir,false);
  }
  internal static void Clean(string root,string legacy,bool[] keep){
    if(keep.Length!=4)throw new ArgumentException("Choose each data category.");
    if(!keep[0])Known(root,"Data","preferences.json","preferences.json.tmp");
    if(!keep[1])foreach(var location in new[]{root,legacy})Known(location,"Data","studio.sqlite","studio.sqlite-wal","studio.sqlite-shm","studio.sqlite-journal","studio.sqlite.accounts.sqlite","studio.sqlite.accounts.sqlite-journal","studio.sqlite.accounts.sqlite-wal","studio.sqlite.accounts.sqlite-shm","studio.sqlite.leases.sqlite","studio.sqlite.leases.sqlite-journal","studio.sqlite.leases.sqlite-shm","studio.sqlite.leases.sqlite-wal","studio.restore","studio.restore-wal","studio.restore-shm");
    if(!keep[2]){
      Known(root,"Data","studio.catalog.sqlite","studio.catalog.sqlite-journal","studio.catalog.sqlite-wal","studio.catalog.sqlite-shm");
      Sources(root);
      Known(root,"References","catalog.sqlite","catalog.sqlite-wal","catalog.sqlite-shm","resources.json");
    }
    if(!keep[3])Known(root,"Backups","before-0.1.1.sqlite","before-0.1.1.pending","before-0.1.1.pending-shm","before-0.1.1.pending-wal");
    foreach(var location in new[]{root,legacy})if(Directory.Exists(location)&&(File.GetAttributes(location)&FileAttributes.ReparsePoint)==0&&Directory.GetFileSystemEntries(location).Length==0)Directory.Delete(location,false);
  }
}
