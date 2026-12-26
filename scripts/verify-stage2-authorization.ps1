#Requires -Version 7.4
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$rpRoot = Split-Path -Parent $PSScriptRoot
$rpPreviousRequired = $env:ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED
Push-Location -LiteralPath $rpRoot
try {
  $env:ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED = 'true'
  npm run test:backend
  npm run test:auth
  & (Join-Path $PSScriptRoot 'verify-stage2-auth.ps1') -VerifyDatabasePolicies
  Write-Host 'Stage 2.5 authorization acceptance passed with the required disposable backend.'
} finally {
  $env:ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED = $rpPreviousRequired
  Pop-Location
}
