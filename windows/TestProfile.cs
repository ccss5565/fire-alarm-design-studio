using System;
using System.IO;
class VerifyProfile {
 static void Main(){
  for(int i=0;i<16;i++){
   var root=Path.Combine(Path.GetTempPath(),"Studio-fixture-"+Guid.NewGuid());
   var legacy=root+" Dev";
   Directory.CreateDirectory(root);
   string[] owned={"Data/preferences.json","Data/studio.sqlite","References/catalog.sqlite","Backups/before-0.1.1.sqlite"};
   bool[] keep=new bool[4];
   for(int n=0;n<4;n++){
    string path=Path.Combine(root,owned[n]);Directory.CreateDirectory(Path.GetDirectoryName(path));File.WriteAllText(path,"fixture");
    keep[n]=(i & (1<<n))!=0;
   }
   var accounts=Path.Combine(root,"Data","studio.sqlite.accounts.sqlite");
   File.WriteAllText(accounts,"account fixture");
   var locks=Path.Combine(root,"Data","studio.sqlite.leases.sqlite");
   File.WriteAllText(locks,"lease");
   var external=Path.Combine(root,"Data","Customer.pdf");
   File.WriteAllText(external,"external");
   Directory.CreateDirectory(Path.Combine(legacy,"Data"));
   var prior=Path.Combine(legacy,"Data","studio.sqlite");
   File.WriteAllText(prior,"test");
   Profile.Clean(root,legacy,keep);
   for(int n=0;n<4;n++){
    if(File.Exists(Path.Combine(root,owned[n]))!=keep[n])throw new Exception("Retention failed on "+owned[n]+" at "+i);
   }
   if(File.Exists(accounts)!=keep[1])throw new Exception("Account retention failed.");
   if(File.Exists(locks)!=keep[1])throw new Exception("Lease retention failed.");
   if(!File.Exists(external)||File.Exists(prior)!=keep[1])throw new Exception("External file or legacy database retention failed.");
  }
  Console.WriteLine("All 16 retention combinations passed.");
 }
}
