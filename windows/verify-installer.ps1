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
$target = Join-Path $env:RUNNER_TEMP 'StudioFixture'
$profile = Join-Path $env:RUNNER_TEMP 'StudioData'
foreach ($stage in 'clean','reinstall') {
  $argsInstall = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/CURRENTUSER',"/DIR=`"$target`"")
  $result = Start-Process -FilePath $installer -ArgumentList $argsInstall -WindowStyle Hidden -Wait -PassThru
  if ($result.ExitCode -ne 0) { throw "Installer failed at $stage" }
  node tests/package.mjs "$target" "$profile" $stage
  if ($LASTEXITCODE -ne 0) { throw "Packaged service failed at $stage" }
}
$uninstaller = Join-Path $target 'unins000.exe'
$result = Start-Process -FilePath $uninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -WindowStyle Hidden -Wait -PassThru
if ($result.ExitCode -ne 0 -or (Test-Path -LiteralPath (Join-Path $target 'Studio.exe'))) {
  throw 'Uninstall failed'
}
if (-not (Test-Path -LiteralPath (Join-Path $profile 'studio.sqlite'))) { throw 'Data file lost' }
Write-Output "Clean install, reinstall and uninstall completed for $hash"
