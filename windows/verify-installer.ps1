$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
  throw 'This install test must run in a disposable GitHub-hosted Windows job.'
}
$bundle = (Get-Content -Raw -LiteralPath 'artifacts/package-path.txt').Trim()
$version = (Get-Content -Raw -LiteralPath 'package.json' | ConvertFrom-Json).version
$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
  choco install innosetup --yes --no-progress --limit-output
  if ($LASTEXITCODE -ne 0) { throw 'Inno Setup installation failed.' }
  $compiler = (Get-Command ISCC.exe -ErrorAction SilentlyContinue).Source
  if (-not $compiler) {
    $compiler = Get-ChildItem -Path "${env:ProgramFiles(x86)}\Inno Setup *\ISCC.exe" | Select-Object -First 1 -ExpandProperty FullName
  }
}
& $compiler "/DBundle=$bundle" "/DVersion=$version" 'windows\studio.iss'
if ($LASTEXITCODE -ne 0) { throw 'Installer compilation failed.' }
$installer = (Resolve-Path -LiteralPath "artifacts\Studio-$version-unsigned-dev-x64.exe").Path
$hash = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
"$hash  $(Split-Path -Leaf $installer)" | Set-Content -LiteralPath "$installer.sha256" -Encoding ascii
$baseline = (Resolve-Path -LiteralPath "artifacts\baseline\Studio-0.1.0-unsigned-dev-x64.exe").Path
if ((Get-FileHash -LiteralPath $baseline).Hash -ne '2CCC6C3126E78D49FE417A9F438BA62E4FDAFF42AD9DA2BB0111469F71379209'){throw 'Wrong upgrade baseline.'}
function Invoke-FixtureSetup([string]$program, [string[]]$options) {
  $logFile = Join-Path $env:RUNNER_TEMP ("studio-" + [guid]::NewGuid() + ".log")
  Write-Output "Testing $program $options"
  $params = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',"/LOG=`"$logFile`"") + $options
  $result = Start-Process -FilePath $program -ArgumentList $params -WindowStyle Hidden -Wait -PassThru
  if (!(Test-Path -LiteralPath $logFile)) { throw 'Missing install or uninstall log.' }
  if (Select-String -LiteralPath $logFile -Pattern 'Internal error:|Expression error|Runtime error \(at|Cannot call "UninstallSilent"|Exception message:' -Quiet) {
    Get-Content -LiteralPath $logFile -Tail 50
    throw 'Installer reported a script error, even if its exit code was zero.'
  }
  if ($result.ExitCode -ne 0) { if(Test-Path -LiteralPath $logFile){ Get-Content -LiteralPath $logFile -Tail 45 }; throw "Installer $program failed with $($result.ExitCode)" }
}
function Test-StudioShortcut([string]$folder, [string]$expected) {
  $link = Join-Path $folder 'Fire Alarm Design Studio.lnk'
  if(!(Test-Path -LiteralPath $link)){throw "Missing shortcut at $link"}
  $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
  $icon = ($shortcut.IconLocation -replace ',\s*0$','').Trim('"')
  if($shortcut.TargetPath -ne $expected -or $icon -ne $expected){throw "Unexpected shortcut target or icon at $link, got $($shortcut.TargetPath) and $icon"}
}
$target = Join-Path $env:RUNNER_TEMP 'StudioFixture'
$profile = Join-Path $env:RUNNER_TEMP 'StudioData'
$legacy = Join-Path $env:RUNNER_TEMP 'LegacyStudioData'
$mode = @('/CURRENTUSER',"/DIR=`"$target`"")
$env:STUDIO_FIXTURE_PASSWORD = [guid]::NewGuid().ToString()
Invoke-FixtureSetup $baseline $mode
node tests/package.mjs "$target" "$legacy" baseline
if($LASTEXITCODE -ne 0){throw 'Baseline check failed'}
$env:STUDIO_LEGACY = Join-Path $legacy 'studio.sqlite'
$menu = [Environment]::GetFolderPath('Programs')
$desk = [Environment]::GetFolderPath('DesktopDirectory')
$uninstaller = Join-Path $target 'unins000.exe'
foreach($choice in @('startmenu,desktopicon','desktopicon','startmenu','!desktopicon,!startmenu')){
  Invoke-FixtureSetup $installer ($mode + @("/TASKS=`"$choice`""))
  $hasMenu = Test-Path -LiteralPath (Join-Path $menu 'Fire Alarm Design Studio.lnk')
  $hasDesktop = Test-Path -LiteralPath (Join-Path $desk 'Fire Alarm Design Studio.lnk')
  if($hasMenu -ne ($choice -match '(^|,)startmenu') -or $hasDesktop -ne ($choice -match '(^|,)desktopicon')){throw "Wrong shortcuts for $choice. Menu=$hasMenu Desktop=$hasDesktop"}
  if($hasDesktop){Test-StudioShortcut $desk (Join-Path $target 'Studio.exe')}
  if($hasMenu){Test-StudioShortcut $menu (Join-Path $target 'Studio.exe')}
  if($choice -eq 'startmenu,desktopicon'){
    node tests/package.mjs "$target" "$profile" upgrade
    if ($LASTEXITCODE -ne 0) { throw 'Upgrade lost data' }
    if(!(Test-Path (Join-Path $env:RUNNER_TEMP 'Backups\before-0.1.1.sqlite'))){throw 'Missing backup'}
    $env:STUDIO_LEGACY=''
  }
}
# Reinstall into the retained disposable project profile with only the catalog removed.
Invoke-FixtureSetup $uninstaller @()
if ((Test-Path -LiteralPath (Join-Path $target 'Studio.exe')) -or !(Test-Path -LiteralPath (Join-Path $profile 'studio.sqlite'))) { throw 'Catalog-removal uninstall fixture failed' }
$catalog = Join-Path $profile 'studio.catalog.sqlite'
if (!(Test-Path -LiteralPath $catalog)) { throw 'Packaged upgrade did not create its disposable catalog' }
$sources = "$catalog.sources"
$managedPdf = Join-Path $sources ([guid]::NewGuid().ToString() + '.pdf')
$managedPending = Join-Path $sources ([guid]::NewGuid().ToString() + '.pending')
$unrelatedSource = Join-Path $sources 'unrelated.txt'
New-Item -ItemType Directory -Path $sources -Force | Out-Null
Set-Content -LiteralPath $managedPdf -Value 'synthetic managed source' -NoNewline
Set-Content -LiteralPath $managedPending -Value 'synthetic pending source' -NoNewline
Set-Content -LiteralPath $unrelatedSource -Value 'retain unrelated content' -NoNewline
$catalogFiles = @($catalog, "$catalog-journal", "$catalog-wal", "$catalog-shm")
foreach ($path in $catalogFiles) {
  if (!(Test-Path -LiteralPath $path)) { Set-Content -LiteralPath $path -Value 'synthetic catalog sidecar' -NoNewline }
}
Remove-Item -LiteralPath ($catalogFiles + $managedPdf + $managedPending) -Force
foreach ($path in $catalogFiles + $managedPdf + $managedPending) {
  if (Test-Path -LiteralPath $path) { throw "Catalog fixture was not removed: $path" }
}
if (!(Test-Path -LiteralPath $unrelatedSource)) { throw 'Unrelated catalog source content was removed' }
Invoke-FixtureSetup $installer $mode
node tests/package.mjs "$target" "$profile" reinstall
if ($LASTEXITCODE -ne 0) { throw 'Reinstallation or catalog-independent historical replay failed' }
Invoke-FixtureSetup $uninstaller @()
if((Test-Path (Join-Path $target 'Studio.exe')) -or !(Test-Path (Join-Path $profile 'studio.sqlite'))){throw 'Uninstall verification failed'}
foreach($scope in @('/CURRENTUSER','/ALLUSERS')){
  $baseDir = if($scope -eq '/ALLUSERS'){$env:ProgramFiles}else{Join-Path $env:LOCALAPPDATA 'Programs'}
  $path = Join-Path $baseDir 'Fire Alarm Design Studio'
  Invoke-FixtureSetup $installer @($scope)
  if(!(Test-Path (Join-Path $path 'Studio.exe'))){ throw "Default path not found at $path" }
  if ($scope -eq '/ALLUSERS') {
    # Repair the existing Program Files build in place, with its uninstall data present.
    Invoke-FixtureSetup $installer @($scope, "/DIR=`"$path`"")
    if ((Get-FileHash (Join-Path $path 'Studio.exe')).Hash -ne (Get-FileHash (Join-Path $bundle 'Studio.exe')).Hash) { throw 'Repair did not restore the launcher.' }
  }
  $menuFolder = if($scope -eq '/ALLUSERS'){[Environment]::GetFolderPath('CommonPrograms')}else{$menu}
  $deskFolder = if($scope -eq '/ALLUSERS'){[Environment]::GetFolderPath('CommonDesktopDirectory')}else{$desk}
  Test-StudioShortcut $menuFolder (Join-Path $path 'Studio.exe')
  Test-StudioShortcut $deskFolder (Join-Path $path 'Studio.exe')
  node tests/package.mjs "$path" (Join-Path $env:RUNNER_TEMP ($scope.Substring(1)+'-data')) clean
  if($LASTEXITCODE -ne 0){throw "Clean $scope installation failed"}
  Invoke-FixtureSetup (Join-Path $path 'unins000.exe') @()
  foreach($folder in @($menuFolder,$deskFolder)){
    if(Test-Path -LiteralPath (Join-Path $folder 'Fire Alarm Design Studio.lnk')){throw "Shortcut left after $scope uninstall."}
  }
}
Write-Output "Verified both install scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall and silent uninstall for $hash"
