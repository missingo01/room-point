#Requires -Version 7.4
param([Parameter(Mandatory)][ValidateSet('local', 'staging')][string]$Environment)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Split-Path -Parent $PSScriptRoot
$fixtures = Join-Path $root 'supabase/fixtures/stage1.sql'
$target = @()
if ($Environment -eq 'staging') {
  $target = @('--remote=ggoqxphkqmivoikxolgt', '--yes')
}

# Inspect the configured target only. Ignore ambient local stack or CLI link selection.
if ($Environment -eq 'local' -and $env:SUPABASE_STACK) {
  throw 'Unset SUPABASE_STACK to use the local Room Point stack.'
}

npx --no-install supabase --workdir $root db query @target --file $fixtures
