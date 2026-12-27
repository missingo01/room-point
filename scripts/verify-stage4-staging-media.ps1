#Requires -Version 7.4
[CmdletBinding()]
param([Parameter(Mandatory)][switch]$RunSyntheticRehearsal,[switch]$SecuritySuite,[switch]$PagesImages)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
if(-not $RunSyntheticRehearsal){throw 'Explicit synthetic staging rehearsal selection is required.'}
if($SecuritySuite -and $PagesImages){throw 'Select one staging rehearsal suite.'}
if(-not $IsWindows){throw 'This operator uses the existing Windows-user DPAPI staging credential.'}
$rpRoot=Split-Path -Parent $PSScriptRoot
$rpRef='ggoqxphkqmivoikxolgt'
$rpOldKeys=$env:ROOM_POINT_STAGING_OPERATOR_KEYS
$rpOldSecret=$env:ROOM_POINT_STAGING_RETENTION_SECRET
$rpOldSelector=$env:ROOM_POINT_MEDIA_STAGING_REHEARSAL
$rpPath=Join-Path $env:LOCALAPPDATA "RoomPoint/credentials/staging/$rpRef/retention-secret.dpapi"
$rpBytes=$null
try{
  $rpBytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($rpPath),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
  $rpSecret=[Text.Encoding]::UTF8.GetString($rpBytes)
  if($rpSecret -cnotmatch '^[A-F0-9]{64}$'){throw 'Unexpected staging operator credential format.'}
  $rpKeys=@(& npx --yes supabase@3.8.0 projects api-keys "--remote=$rpRef" --output-format json)
  $env:ROOM_POINT_STAGING_OPERATOR_KEYS=$rpKeys -join "`n"
  $env:ROOM_POINT_STAGING_RETENTION_SECRET=$rpSecret
  $env:ROOM_POINT_MEDIA_STAGING_REHEARSAL=$rpRef
  Push-Location -LiteralPath $rpRoot
  try{
    if($PagesImages){node scripts/verify-pages-media.mjs --live-staging}
    elseif($SecuritySuite){node --test --test-concurrency=1 tests/integration/staging-media-security.test.mjs}
    else{node --test --test-concurrency=1 tests/integration/staging-media.test.mjs}
  }finally{Pop-Location}
}finally{
  $env:ROOM_POINT_STAGING_OPERATOR_KEYS=$rpOldKeys
  $env:ROOM_POINT_STAGING_RETENTION_SECRET=$rpOldSecret
  $env:ROOM_POINT_MEDIA_STAGING_REHEARSAL=$rpOldSelector
  $rpKeys=$null;$rpSecret=$null
  if($rpBytes){[Security.Cryptography.CryptographicOperations]::ZeroMemory($rpBytes)}
}
