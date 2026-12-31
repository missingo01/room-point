#Requires -Version 7.4
[CmdletBinding()]
param([switch]$VerifyDatabasePolicies, [switch]$MediaOnly, [switch]$MediaSecurityOnly, [switch]$ModerationOnly, [switch]$DiscoveryOnly, [switch]$FullStackBrowser, [switch]$RestoreAfterBrowser)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if($MediaSecurityOnly -and -not $VerifyDatabasePolicies){throw 'Media security acceptance requires the disposable Edge/Storage database stack.'}
if($ModerationOnly -and -not $VerifyDatabasePolicies){throw 'Moderation acceptance requires the disposable Edge/database stack.'}
if($DiscoveryOnly -and -not $VerifyDatabasePolicies){throw 'Discovery acceptance requires the disposable Edge/database stack.'}
if(@($MediaOnly,$MediaSecurityOnly,$ModerationOnly,$DiscoveryOnly).Where({$_}).Count -gt 1){throw 'Choose only one focused acceptance suite.'}
$root = Split-Path -Parent $PSScriptRoot
$workspace = [IO.Directory]::CreateTempSubdirectory('room-point-auth-').FullName
$configDir = Join-Path $workspace 'supabase'
$project = 'rp-auth-' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$ports = @()
foreach ($index in 1..5) {
  do {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $port = $listener.LocalEndpoint.Port
    $listener.Stop()
  } while ($port -in $ports)
  $ports += $port
}
$oldGateway = $env:ROOM_POINT_AUTH_TEST_GATEWAY
$oldAnon = $env:ROOM_POINT_AUTH_TEST_ANON_KEY
$oldService = $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY
$oldMail = $env:ROOM_POINT_AUTH_TEST_MAIL
$oldWorkspace = $env:ROOM_POINT_AUTH_TEST_WORKSPACE
$oldMediaSecret = $env:ROOM_POINT_AUTH_TEST_MEDIA_SECRET
$rpMediaSecret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
function Test-LocalApiSmoke {
  $rpPreviousGateway=$env:ROOM_POINT_TEST_GATEWAY
  $rpPreviousHealthKey=$env:ROOM_POINT_LOCAL_HEALTH_KEY
  try {
    $env:ROOM_POINT_TEST_GATEWAY=$env:ROOM_POINT_AUTH_TEST_GATEWAY
    $env:ROOM_POINT_LOCAL_HEALTH_KEY=$env:ROOM_POINT_AUTH_TEST_ANON_KEY
    npm run test:api
  } finally {
    $env:ROOM_POINT_TEST_GATEWAY=$rpPreviousGateway
    $env:ROOM_POINT_LOCAL_HEALTH_KEY=$rpPreviousHealthKey
  }
}
try {
  node (Join-Path $PSScriptRoot 'prepare-media-processor.mjs')
  New-Item -ItemType Directory -Path $configDir | Out-Null
  foreach ($name in @('migrations', 'seed.sql', 'tests', 'functions')) {
    Copy-Item -LiteralPath (Join-Path $root "supabase/$name") -Destination $configDir -Recurse
  }
  "ROOM_POINT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$($ports[0])`nCORS_ALLOWED_ORIGINS=http://localhost:3001`nRETENTION_CRON_SECRET=$rpMediaSecret" | Set-Content -LiteralPath (Join-Path $configDir 'functions/.env')
  @"
project_id = "$project"
[api]
enabled = true
port = $($ports[0])
[db]
port = $($ports[1])
shadow_port = $($ports[2])
major_version = 17
[local_smtp]
enabled = true
port = $($ports[3])
smtp_port = $($ports[4])
[auth]
enabled = true
jwt_expiry = 3600
site_url = "http://localhost:3001"
additional_redirect_urls = ["http://localhost:3001/auth/callback", "http://localhost:3001/reset-password", "http://localhost:3001/room-point/auth/callback", "http://localhost:3001/room-point/reset-password"]
enable_signup = true
[auth.email]
enabled = true
enable_confirmations = true
max_frequency = "0s"
[edge_runtime]
enabled = $($VerifyDatabasePolicies.IsPresent.ToString().ToLowerInvariant())
policy = "per_worker"
[functions.api]
verify_jwt = false
[functions.media-processor]
verify_jwt = false
static_files = ["./functions/media-processor/vendor/magick.wasm"]
"@ | Set-Content -LiteralPath (Join-Path $configDir 'config.toml')

  $rpExcluded = @('realtime', 'imgproxy', 'postgres-meta', 'studio', 'logflare', 'vector', 'supavisor')
  if (-not $VerifyDatabasePolicies) { $rpExcluded += 'edge-runtime' }
  & (Join-Path $PSScriptRoot 'start-local-supabase.ps1') -Workspace $workspace -Exclude $rpExcluded
  $statusLines = npx --yes supabase@3.8.0 --workdir $workspace status --output env
  $status = @{}
  foreach ($line in $statusLines) {
    if ($line -match '^([A-Z_]+)="(.*)"$') { $status[$Matches[1]] = $Matches[2] }
  }
  if (-not $status.ANON_KEY -or -not $status.SERVICE_ROLE_KEY) { throw 'Missing disposable Auth test credentials.' }
  $env:ROOM_POINT_AUTH_TEST_GATEWAY = "http://127.0.0.1:$($ports[0])"
  $env:ROOM_POINT_AUTH_TEST_MAIL = "http://127.0.0.1:$($ports[3])"
  $env:ROOM_POINT_AUTH_TEST_ANON_KEY = $status.ANON_KEY
  $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY = $status.SERVICE_ROLE_KEY
  $env:ROOM_POINT_AUTH_TEST_WORKSPACE = if ($VerifyDatabasePolicies) { $workspace } else { $null }
  $env:ROOM_POINT_AUTH_TEST_MEDIA_SECRET = $rpMediaSecret
  if ($VerifyDatabasePolicies) {
    npx --yes supabase@3.8.0 --workdir $workspace test db
    $rpOperatorUser = 'e1238000-0000-4000-8000-000000000001'
    $rpDatabase = "supabase_db_$project"
    @"
insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data)
values ('$rpOperatorUser', 'operator-rehearsal@example.test', now(), '{"full_name":"Operator Rehearsal"}');
"@ | docker exec -i $rpDatabase psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1
    $rpGrant = @(& (Join-Path $PSScriptRoot 'manage-staff-membership.ps1') -Environment local -Workspace $workspace `
      -Action grant -UserId $rpOperatorUser -StaffRole moderator -Reason "Synthetic operator's rehearsal; select 'safe';" -OperatorReference 'TEST-OPERATOR')
    $rpMembership = [guid]::Parse([string]$rpGrant[-1])
    & (Join-Path $PSScriptRoot 'manage-staff-membership.ps1') -Environment local -Workspace $workspace `
      -Action revoke -MembershipId $rpMembership -Reason 'Synthetic rehearsal finished' -OperatorReference 'TEST-OPERATOR-REVOKE' | Out-Null
    & (Join-Path $PSScriptRoot 'manage-staff-membership.ps1') -Environment local -Workspace $workspace `
      -Action revoke -MembershipId $rpMembership -Reason 'Repeated synthetic revocation' -OperatorReference 'TEST-OPERATOR-REPEAT' | Out-Null
    $rpOperatorCheck = @"
select jsonb_build_object(
  'revoked', exists(select 1 from public.staff_memberships where id = '$rpMembership' and not active and revoked_at >= granted_at),
  'audit_count', (select count(*) from public.audit_events where target_id = '$rpMembership'),
  'context', (select bool_and(metadata->>'operator_context' like 'local:%') from public.audit_events where target_id = '$rpMembership'),
  'quoted_reason', exists(select 1 from public.staff_memberships where id = '$rpMembership' and reason = 'Synthetic operator''s rehearsal; select ''safe'';')
)::text;
"@ | docker exec -i $rpDatabase psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1
    $rpOperatorEvidence = $rpOperatorCheck | ConvertFrom-Json
    if (-not $rpOperatorEvidence.revoked -or $rpOperatorEvidence.audit_count -ne 2 -or
        -not $rpOperatorEvidence.context -or -not $rpOperatorEvidence.quoted_reason) {
      throw 'Protected staff operator rehearsal did not preserve the expected history and audit evidence.'
    }
    "delete from auth.users where id = '$rpOperatorUser';" | docker exec -i $rpDatabase psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1
    Write-Host 'Staff operator grant, revocation, repeat revocation, SQL quoting and audit context passed.'
  }
  Push-Location -LiteralPath $root
  try {
    if ($FullStackBrowser) {
      npm run test:auth:integration
      Test-LocalApiSmoke
      node tests/integration/full-stack-browser.mjs
      if($RestoreAfterBrowser){node scripts/operations/restore-rehearsal.mjs}
    }
    elseif ($DiscoveryOnly) { node --test tests/integration/public-discovery.test.mjs }
    elseif ($ModerationOnly) { node --test --test-concurrency=1 tests/integration/moderation-queue.test.mjs tests/integration/moderation-decisions.test.mjs tests/integration/publication-transaction.test.mjs tests/integration/revision-safety.test.mjs tests/integration/audit-history.test.mjs }
    elseif ($MediaSecurityOnly) { node --test --test-concurrency=1 tests/integration/media-security.test.mjs }
    elseif ($MediaOnly) { node --test --test-concurrency=1 tests/integration/media-upload.test.mjs }
    else {
      npm run test:auth:integration
      Test-LocalApiSmoke
    }
  } finally { Pop-Location }
} finally {
  $env:ROOM_POINT_AUTH_TEST_GATEWAY = $oldGateway
  $env:ROOM_POINT_AUTH_TEST_ANON_KEY = $oldAnon
  $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY = $oldService
  $env:ROOM_POINT_AUTH_TEST_MAIL = $oldMail
  $env:ROOM_POINT_AUTH_TEST_WORKSPACE = $oldWorkspace
  $env:ROOM_POINT_AUTH_TEST_MEDIA_SECRET = $oldMediaSecret
  $rpMediaSecret = $null
  if ($env:ROOM_POINT_KEEP_AUTH_TEST_WORKSPACE -ceq 'true' -or ($FullStackBrowser -and $env:ROOM_POINT_KEEP_FAILED_BROWSER_WORKSPACE -ceq 'true')) {
    Write-Host "Disposable acceptance workspace retained for local debugging: $workspace"
  } else {
  try { npx --yes supabase@3.8.0 --workdir $workspace stop --no-backup | Out-Null }
  finally {
    $resolved = (Resolve-Path -LiteralPath $workspace).ProviderPath
    if ($resolved -cne $workspace -or (Split-Path -Leaf $resolved) -cnotlike 'room-point-auth-*') {
      throw 'Refusing cleanup outside the disposable Auth workspace.'
    }
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
  }
}
