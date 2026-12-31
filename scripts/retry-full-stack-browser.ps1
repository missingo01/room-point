#Requires -Version 7.4
param([Parameter(Mandatory)][string]$Workspace,[switch]$RestoreOnly,[switch]$SyncRuntime)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$resolved=(Resolve-Path -LiteralPath $Workspace).Path
if((Split-Path -Parent $resolved) -cne [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\','/') -or (Split-Path -Leaf $resolved) -cnotlike 'room-point-auth-*'){throw 'Only an existing disposable Auth workspace may be reused'}
$status=@{}
foreach($line in (npx --yes supabase@3.8.0 --workdir $resolved status --output env)){if($line -match '^([A-Z_]+)="(.*)"$'){$status[$Matches[1]]=$Matches[2]}}
if(-not $status.ANON_KEY -or -not $status.SERVICE_ROLE_KEY -or $status.API_URL -notmatch '^http://127\.0\.0\.1:\d+$'){throw 'Disposable credentials or loopback gateway unavailable'}
if($SyncRuntime){
  $projectMatch=[regex]::Match([IO.File]::ReadAllText((Join-Path $resolved 'supabase/config.toml')),'(?m)^project_id = "(rp-auth-[a-z0-9]+)"')
  if(-not $projectMatch.Success){throw 'Disposable container identity unavailable'}
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../supabase/functions/api/index.ts') -Destination (Join-Path $resolved 'supabase/functions/api/index.ts') -Force
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../supabase/functions/_shared/application.ts') -Destination (Join-Path $resolved 'supabase/functions/_shared/application.ts') -Force
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../supabase/functions/_shared/observability.ts') -Destination (Join-Path $resolved 'supabase/functions/_shared/observability.ts') -Force
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../supabase/functions/_shared/request-policy.ts') -Destination (Join-Path $resolved 'supabase/functions/_shared/request-policy.ts') -Force
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../supabase/functions/_shared/audit-history.ts') -Destination (Join-Path $resolved 'supabase/functions/_shared/audit-history.ts') -Force
  docker restart ('supabase_edge_runtime_'+$projectMatch.Groups[1].Value) | Out-Null
}
$env:ROOM_POINT_AUTH_TEST_WORKSPACE=$resolved
$env:ROOM_POINT_AUTH_TEST_GATEWAY=$status.API_URL
$env:ROOM_POINT_AUTH_TEST_ANON_KEY=$status.ANON_KEY
$env:ROOM_POINT_AUTH_TEST_SERVICE_KEY=$status.SERVICE_ROLE_KEY
try{if($RestoreOnly){node scripts/operations/restore-rehearsal.mjs}else{node tests/integration/full-stack-browser.mjs}}
finally{$env:ROOM_POINT_AUTH_TEST_WORKSPACE=$null;$env:ROOM_POINT_AUTH_TEST_GATEWAY=$null;$env:ROOM_POINT_AUTH_TEST_ANON_KEY=$null;$env:ROOM_POINT_AUTH_TEST_SERVICE_KEY=$null}
