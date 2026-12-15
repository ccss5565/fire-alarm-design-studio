using System;
using System.Diagnostics;
using System.IO;
class VerifyProfile {
 static void Write(string root,string relative){
  string path=Path.Combine(root,relative);Directory.CreateDirectory(Path.GetDirectoryName(path));File.WriteAllText(path,"fixture");
 }
 static void Retained(string root,string relative,bool expected,int combination){
  if(File.Exists(Path.Combine(root,relative))!=expected)throw new Exception("Retention failed on "+relative+" at "+combination);
 }
 static void Main(){
  for(int i=0;i<16;i++){
   var root=Path.Combine(Path.GetTempPath(),"Studio-fixture-"+Guid.NewGuid());
   var legacy=root+" Dev";
   Directory.CreateDirectory(root);
   string[] owned={"Data/preferences.json","Data/studio.sqlite","References/catalog.sqlite","Backups/before-0.1.1.sqlite"};
   bool[] keep=new bool[4];
   for(int n=0;n<4;n++){
    Write(root,owned[n]);
    keep[n]=(i & (1<<n))!=0;
   }
   Write(root,"Data/studio.sqlite.accounts.sqlite");
   Write(root,"Data/studio.sqlite.leases.sqlite");
   string[] catalog={"Data/studio.catalog.sqlite","Data/studio.catalog.sqlite-journal","Data/studio.catalog.sqlite-wal","Data/studio.catalog.sqlite-shm"};
   foreach(var path in catalog)Write(root,path);
   string id=Guid.NewGuid().ToString();
   string managedPdf="Data/studio.catalog.sqlite.sources/"+id+".pdf";
   string managedPending="Data/studio.catalog.sqlite.sources/"+Guid.NewGuid()+".pending";
   Write(root,managedPdf);Write(root,managedPending);
   Write(root,"Data/studio.catalog.sqlite.sources/unrelated.txt");
   Write(root,"Data/studio.catalog.sqlite.sources/nested/retained.pdf");
   Write(root,"Data/Customer.pdf");
   Write(legacy,"Data/studio.sqlite");
   var external=root+"-external";Write(external,"backup.fadsenc");
   Profile.Clean(root,legacy,keep);
   for(int n=0;n<4;n++)Retained(root,owned[n],keep[n],i);
   Retained(root,"Data/studio.sqlite.accounts.sqlite",keep[1],i);
   Retained(root,"Data/studio.sqlite.leases.sqlite",keep[1],i);
   foreach(var path in catalog)Retained(root,path,keep[2],i);
   Retained(root,managedPdf,keep[2],i);
   Retained(root,managedPending,keep[2],i);
   Retained(root,"Data/studio.catalog.sqlite.sources/unrelated.txt",true,i);
   Retained(root,"Data/studio.catalog.sqlite.sources/nested/retained.pdf",true,i);
   Retained(root,"Data/Customer.pdf",true,i);
   Retained(legacy,"Data/studio.sqlite",keep[1],i);
   Retained(external,"backup.fadsenc",true,i);
  }
  var linkedRoot=Path.Combine(Path.GetTempPath(),"Studio-linked-fixture-"+Guid.NewGuid());
  var linkedDestination=linkedRoot+"-external";
  Write(linkedDestination,Guid.NewGuid()+".pdf");
  Directory.CreateDirectory(Path.Combine(linkedRoot,"Data"));
  var link=Path.Combine(linkedRoot,"Data","studio.catalog.sqlite.sources");
  var start=new ProcessStartInfo("cmd.exe","/c mklink /J \""+link+"\" \""+linkedDestination+"\""){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
  using(var process=Process.Start(start)){process.WaitForExit();if(process.ExitCode!=0)throw new Exception("Could not create disposable directory junction: "+process.StandardError.ReadToEnd());}
  bool blocked=false;
  try{Profile.Clean(linkedRoot,linkedRoot+" Dev",new[]{true,true,false,true});}catch(IOException){blocked=true;}
  if(!blocked||Directory.GetFiles(linkedDestination).Length!=1)throw new Exception("Linked catalog source directory was not retained safely.");
  Console.WriteLine("All 16 retention combinations passed for current and legacy catalogs, managed sources, unrelated/external files and linked paths.");
 }
}
