#Requires -Version 7.4
$ErrorActionPreference='Stop'
if([Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64' -or (-not $IsWindows -and -not $IsLinux)){throw 'This pinned helper supports Windows/Linux x64 only.'}
$root=Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$directory=Join-Path $root 'test-results/tools/age-v1.4.0'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$name=if($IsWindows){'age-v1.4.0-windows-amd64.zip'}else{'age-v1.4.0-linux-amd64.tar.gz'}
$archive=Join-Path $directory $name
$expected=if($IsWindows){'127128b0b996b289f83515cf623665c720260cbfbb3546fbf5954e5f50b7b45f'}else{'63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd'}
if(-not(Test-Path -LiteralPath $archive)){Invoke-WebRequest "https://github.com/FiloSottile/age/releases/download/v1.4.0/$name" -OutFile $archive}
if((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected){throw 'Official age archive digest mismatch'}
if($IsWindows){Expand-Archive -LiteralPath $archive -DestinationPath $directory -Force}else{tar -xzf $archive -C $directory;if($LASTEXITCODE -ne 0){throw 'Verified age extraction failed'}}
$binary=if($IsWindows){'age/age.exe'}else{'age/age'}
& (Join-Path $directory $binary) --version
if($LASTEXITCODE -ne 0){throw 'Verified age binary did not start'}
