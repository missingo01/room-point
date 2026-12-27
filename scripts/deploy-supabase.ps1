#Requires -Version 7.4
param(
  [Parameter(Mandatory = $true)][ValidateSet("staging", "production")][string]$Environment,
  [Parameter(Mandatory = $true)][string]$ProjectRef,
  [switch]$MigrationsOnly
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $true

$targets = @{ staging = 'ggoqxphkqmivoikxolgt'; production = 'xlixjbcuvlpkdjdysqaw' }
if ($ProjectRef -cne $targets[$Environment]) {
  throw "The project reference does not match the selected environment."
}

$expectedWorkflow = "$env:GITHUB_REPOSITORY/.github/workflows/deploy-backend.yml@refs/heads/main"
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:GITHUB_REF -cne 'refs/heads/main' -or
    $env:GITHUB_WORKFLOW_REF -cne $expectedWorkflow -or $env:ROOM_POINT_RELEASE_ENVIRONMENT -cne $Environment -or
    $env:ROOM_POINT_CI_RESULT -cne 'success') {
  throw 'Hosted deployment requires successful CI from the protected Deploy Supabase backend workflow on main.'
}
if (-not $env:SUPABASE_ACCESS_TOKEN) {
  throw "Set SUPABASE_ACCESS_TOKEN in the $Environment GitHub environment before applying a release."
}
if (-not $MigrationsOnly -and $env:ROOM_POINT_MEDIA_RETENTION_SECRET -cnotmatch '^[A-F0-9]{64}$') {
  throw 'Full media deployment requires the existing retention credential in the protected GitHub environment.'
}

$root = Split-Path -Parent $PSScriptRoot
$migrationFlags = @("--remote=$ProjectRef", '--yes')
if ($MigrationsOnly) { $migrationFlags += '--skip-vault' }
Write-Host "Pushing migrations to $Environment ($ProjectRef)"
supabase --workdir $root db push @migrationFlags
if ($MigrationsOnly) {
  Write-Host "Database migration completed for $Environment."
  return
}

Write-Host "Deploying Edge Functions"
supabase --workdir $root functions deploy api "--remote=$ProjectRef" --yes
supabase --workdir $root functions deploy retention "--remote=$ProjectRef" --yes
node (Join-Path $PSScriptRoot 'prepare-media-processor.mjs')
supabase --workdir $root functions deploy media-processor "--remote=$ProjectRef" --yes
& (Join-Path $PSScriptRoot 'configure-stage4-media.ps1') -Environment $Environment

Write-Host "Deployment completed for $Environment. Configure public variables and protected function secrets separately."

