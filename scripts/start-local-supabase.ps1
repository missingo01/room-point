#Requires -Version 7.4
[CmdletBinding()]
param(
  [switch]$DatabaseOnly,
  [string[]]$Exclude = @(),
  [string]$Workspace = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
if ($env:SUPABASE_STACK) { throw 'Unset SUPABASE_STACK before starting the repository local stack.' }
. (Join-Path $PSScriptRoot 'local-supabase-bootstrap.ps1')

$Workspace = (Resolve-Path -LiteralPath $Workspace).ProviderPath
$sourceDir = Join-Path $Workspace 'supabase'
$configPath = Join-Path $sourceDir 'config.toml'
$config = Get-Content -LiteralPath $configPath -Raw
$project = [regex]::Match($config, '(?m)^project_id\s*=\s*"([a-z0-9-]+)"').Groups[1].Value
if (-not $project) { throw 'Set a local Supabase project_id in config.toml.' }

$running = @(docker ps --format '{{.Names}}')
if ($LASTEXITCODE -ne 0) { throw 'Start the Docker engine before starting Supabase.' }
$bootstrap = [IO.Directory]::CreateTempSubdirectory('room-point-migrations-').FullName
try {
  $bootstrapConfig = Join-Path $bootstrap 'supabase'
  $bootstrapMigrations = Join-Path $bootstrapConfig 'migrations'
  New-Item -ItemType Directory -Path $bootstrapMigrations -Force | Out-Null
  Copy-Item -LiteralPath $configPath -Destination $bootstrapConfig
  $seedPath = Join-Path $sourceDir 'seed.sql'
  if (Test-Path -LiteralPath $seedPath -PathType Leaf) { Copy-Item -LiteralPath $seedPath -Destination $bootstrapConfig }
  foreach ($file in (Get-ChildItem -LiteralPath (Join-Path $roomPointRoot 'supabase/migrations') -File -Filter '*.sql')) {
    Copy-LocalMigration $file.FullName $bootstrapMigrations
  }

  if ("supabase_db_$project" -cin $running) {
    Invoke-LocalSupabase $bootstrap @('migration', 'up')
  } else {
    Invoke-LocalSupabase $bootstrap @('db', 'start') | Out-Null
  }
  if ($DatabaseOnly) { return }

  if ("supabase_kong_$project" -cnotin $running) {
    # Keep the initialized volume so full startup can mount the real source tree.
    Invoke-LocalSupabase $bootstrap @('stop') | Out-Null
  }
  $startArgs = @('start')
  if ($Exclude.Count) { $startArgs += @('--exclude', ($Exclude -join ',')) }
  Invoke-LocalSupabase $Workspace $startArgs | Out-Null
  Write-Host "Local Supabase stack $project started."
} finally {
  Remove-LocalMigrationWorkspace $bootstrap
}
