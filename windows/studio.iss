#ifndef Bundle
#error Bundle directory required
#endif
[Setup]
AppId=FireAlarmDesignStudio-Development
AppName=Fire Alarm Design Studio (Development)
AppVersion={#Version}
AppVerName=Fire Alarm Design Studio {#Version} (Unsigned development)
DefaultDirName={localappdata}\Programs\Fire Alarm Design Studio Dev
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\artifacts
OutputBaseFilename=Studio-{#Version}-unsigned-dev-x64
Compression=lzma2/fast
SolidCompression=yes
UninstallDisplayIcon={app}\Studio.exe
WizardStyle=modern
InfoBeforeFile={#Bundle}\START.txt
[Tasks]
Name: "desktopicon"; Description: "Add a desktop shortcut"; Flags: unchecked
[Files]
Source: "{#Bundle}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs
[Icons]
Name: "{userprograms}\Fire Alarm Design Studio (Development)"; Filename: "{app}\Studio.exe"
Name: "{userdesktop}\Fire Alarm Design Studio (Development)"; Filename: "{app}\Studio.exe"; Tasks: desktopicon
