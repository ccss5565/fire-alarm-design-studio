#ifndef Bundle
#error Bundle directory required
#endif
[Setup]
AppId=FireAlarmDesignStudio-Development
AppName=Fire Alarm Design Studio (Development)
AppVersion={#Version}
AppVerName=Fire Alarm Design Studio {#Version} (Unsigned development)
DefaultDirName={autopf}\Fire Alarm Design Studio
DefaultGroupName=Fire Alarm Design Studio
DisableProgramGroupPage=yes
DisableDirPage=no
UsePreviousAppDir=yes
UsePreviousTasks=yes
UsePreviousPrivileges=no
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\artifacts
OutputBaseFilename=Studio-{#Version}-unsigned-dev-x64
Compression=lzma2/fast
SolidCompression=yes
SetupIconFile={#Bundle}\studio.ico
UninstallDisplayIcon={app}\Studio.exe
AppMutex=FireAlarmDesignStudioLocal
WizardStyle=modern
InfoBeforeFile={#Bundle}\START.txt
[Messages]
PrivilegesRequiredOverrideAllUsers=&All users (Program Files, administrator approval required)
PrivilegesRequiredOverrideCurrentUser=&Just me (no administrator approval needed)
PrivilegesRequiredOverrideCurrentUserRecommended=&Just me (recommended, no administrator approval needed)
PrivilegesRequiredOverrideAllUsersRecommended=&All users (administrator approval required)
WizardSelectTasks=Create shortcuts
SelectTasksDesc=Where should Fire Alarm Design Studio shortcuts appear?
[Tasks]
Name: "startmenu"; Description: "Start menu"
Name: "desktopicon"; Description: "Desktop"
[Files]
Source: "{#Bundle}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs
[InstallDelete]
Type: files; Name: "{autoprograms}\Fire Alarm Design Studio (Development).lnk"
Type: files; Name: "{autodesktop}\Fire Alarm Design Studio (Development).lnk"
Type: files; Name: "{autoprograms}\Fire Alarm Design Studio.lnk"; Check: not WizardIsTaskSelected('startmenu')
Type: files; Name: "{autodesktop}\Fire Alarm Design Studio.lnk"; Check: not WizardIsTaskSelected('desktopicon')
[Icons]
Name: "{autoprograms}\Fire Alarm Design Studio"; Filename: "{app}\Studio.exe"; IconFilename: "{app}\Studio.exe"; Tasks: startmenu
Name: "{autodesktop}\Fire Alarm Design Studio"; Filename: "{app}\Studio.exe"; IconFilename: "{app}\Studio.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\Studio.exe"; Description: "{cm:LaunchProgram,Fire Alarm Design Studio}"; Flags: nowait postinstall skipifsilent runasoriginaluser
[Code]
// Setup evaluates declarative Check expressions when caching uninstall entries.
// The retention decision must run only inside the uninstaller, before file deletion.
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Launcher: String;
  ExitCode: Integer;
begin
  if CurUninstallStep <> usUninstall then Exit;
  if UninstallSilent then Exit;
  Launcher := ExpandConstant('{app}\Studio.exe');
  if not FileExists(Launcher) then Exit;
  if not Exec(Launcher, '--retention', ExpandConstant('{app}'), SW_SHOWNORMAL,
              ewWaitUntilTerminated, ExitCode) then
    Log('Could not open retention options. Preserving profile data.');
end;

function DestinationError: String;
var
  ParentDir, Probe: String;
begin
  Result := '';
  ParentDir := RemoveBackslashUnlessRoot(ExpandFileName(WizardDirValue));
  if not IsAdminInstallMode and (Pos(Uppercase(AddBackslash(ExpandConstant('{commonpf}'))), Uppercase(AddBackslash(ParentDir))) = 1) then begin
    Result := 'Program Files requires All users. Choose a folder under ' + ExpandConstant('{userpf}') + ' for Just me, or restart setup and select All users.';
    exit;
  end;
  while not DirExists(ParentDir) do begin
    if ExtractFileDir(ParentDir) = ParentDir then begin
      Result := 'Choose an accessible destination drive.';
      exit;
    end;
    ParentDir := ExtractFileDir(ParentDir);
  end;
  Probe := AddBackslash(ParentDir) + 'FADS-check-' + GetDateTimeString('yyyymmddhhnnsszzz','-','-');
  if not CreateDir(Probe) then begin
    Result := 'Setup cannot write here. Choose a writable folder or restart setup and select Just me.';
    exit;
  end;
  if not RemoveDir(Probe) then Result := 'Setup could not remove the empty check folder. Check access to ' + Probe;
end;
function NextButtonClick(CurPageID: Integer): Boolean;
var
  Problem: String;
begin
  Result := True;
  if CurPageID = wpSelectDir then begin
    Problem := DestinationError;
    Result := Problem = '';
    if not Result and not WizardSilent then MsgBox(Problem, mbError, MB_OK);
  end;
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := DestinationError;
end;
