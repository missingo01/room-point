#Requires -Version 7.4
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('staging', 'production')][string]$Environment,
  [switch]$SmokeTest
)

$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'The operator copy is encrypted to a Windows user account.' }

$projects = @{ staging = 'ggoqxphkqmivoikxolgt'; production = 'xlixjbcuvlpkdjdysqaw' }
$origins = @{ staging = 'http://localhost:3001'; production = 'https://missingo01.github.io' }
$project = $projects[$Environment]
$target = "--remote=$project"
$root = Split-Path -Parent $PSScriptRoot
$directory = Join-Path $env:LOCALAPPDATA "RoomPoint/credentials/$Environment/$project"
$protectedPath = Join-Path $directory 'retention-secret.dpapi'
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser

function Get-SecretInventory {
  $inventory = npx --no-install supabase --workdir $root secrets list $target --output-format json
  if ($LASTEXITCODE -ne 0) { throw "Could not read $Environment project secret metadata." }
  return ($inventory | ConvertFrom-Json).secrets
}

function Get-TextDigest([string]$Value) {
  return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($Value)))
}

$inventory = Get-SecretInventory
$cors = $inventory | Where-Object name -eq 'CORS_ALLOWED_ORIGINS'
if ($cors.value -ne (Get-TextDigest $origins[$Environment])) { throw "The saved $Environment CORS origin does not match the approved value." }
$remote = $inventory | Where-Object name -eq 'RETENTION_CRON_SECRET'

if (Test-Path -LiteralPath $protectedPath) {
  $secretBytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($protectedPath), $null, $scope)
  $secret = [Text.Encoding]::UTF8.GetString($secretBytes)
} else {
  if ($remote -or $SmokeTest) { throw "The protected operator copy for $Environment is unavailable." }

  $secret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  New-Item -ItemType Directory -Path $directory -Force | Out-Null
  $encrypted = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($secret), $null, $scope)
  $stream = [IO.File]::Open($protectedPath, [IO.FileMode]::CreateNew)
  try { $stream.Write($encrypted, 0, $encrypted.Length) } finally { $stream.Dispose() }
}

$digest = Get-TextDigest $secret
if (-not $remote -and -not $SmokeTest) {
  $inputFile = New-TemporaryFile
  try {
    [IO.File]::WriteAllText($inputFile.FullName, "RETENTION_CRON_SECRET=$secret`n")
    $result = npx --no-install supabase --workdir $root secrets set $target --env-file $inputFile.FullName --yes 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Supabase rejected the $Environment retention secret configuration." }
  } finally {
    Remove-Item -LiteralPath $inputFile.FullName
  }
  $remote = Get-SecretInventory | Where-Object name -eq 'RETENTION_CRON_SECRET'
}

if ($remote.value -ne $digest) { throw "The $Environment retention secret digest does not match the owner copy." }
Write-Output "$Environment CORS and retention secret digests verified."

if ($SmokeTest) {
  $uri = "https://$project.supabase.co/functions/v1/retention"
  $unauthorized = Invoke-WebRequest -Method Post -Uri $uri -SkipHttpErrorCheck -TimeoutSec 20
  if ($unauthorized.StatusCode -ne 404 -or ($unauthorized.Content | ConvertFrom-Json).error -ne 'not found') {
    throw "Unexpected $Environment retention response without the secret."
  }
  $authorized = Invoke-WebRequest -Method Post -Uri $uri -Headers @{ 'x-retention-secret' = $secret } -SkipHttpErrorCheck -TimeoutSec 20
  if ($authorized.StatusCode -ne 200 -or $null -eq ($authorized.Content | ConvertFrom-Json).data) {
    throw "$Environment retention execution did not return the expected success payload. HTTP $($authorized.StatusCode)."
  }
  Write-Output "$Environment retention smoke test verified 404 without the secret and 200 with it."
}
