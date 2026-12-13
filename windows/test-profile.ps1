$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$fixture=Join-Path $env:TEMP ("StudioRetention-"+[guid]::NewGuid().ToString("N")+".exe")
& $compiler /nologo /codepage:65001 "/out:$fixture" windows\Profile.cs windows\TestProfile.cs
if ($LASTEXITCODE -ne 0) {throw 'Failed to compile retention tests'}
& $fixture
if ($LASTEXITCODE -ne 0) {throw 'Retention checks failed'}
