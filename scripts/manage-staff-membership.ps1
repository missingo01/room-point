#Requires -Version 7.4
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('local', 'staging', 'production')][string]$Environment,
  [Parameter(Mandatory)][ValidateSet('grant', 'revoke')][string]$Action,
  [guid]$UserId = [guid]::Empty,
  [guid]$MembershipId = [guid]::Empty,
  [ValidateSet('moderator', 'admin')][string]$StaffRole = 'moderator',
  [guid]$ActorId = [guid]::Empty,
  [Parameter(Mandatory)][ValidateLength(3, 500)][string]$Reason,
  [Parameter(Mandatory)][ValidateLength(3, 160)][string]$OperatorReference,
  [string]$Workspace = (Split-Path -Parent $PSScriptRoot)
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$rpRoot = Split-Path -Parent $PSScriptRoot
$rpTargets = @{ staging = 'ggoqxphkqmivoikxolgt'; production = 'xlixjbcuvlpkdjdysqaw' }
if ($Environment -ne 'local') {
  $rpWorkflow = 'missingo01/room-point/.github/workflows/manage-staff.yml@refs/heads/main'
  if ($env:GITHUB_ACTIONS -cne 'true' -or $env:GITHUB_REPOSITORY -cne 'missingo01/room-point' -or
      $env:GITHUB_REF -cne 'refs/heads/main' -or $env:GITHUB_WORKFLOW_REF -cne $rpWorkflow -or
      $env:ROOM_POINT_RELEASE_ENVIRONMENT -cne $Environment -or $env:ROOM_POINT_CI_RESULT -cne 'success') {
    throw 'Hosted staff changes require successful CI from the protected Manage staff memberships workflow on main.'
  }
  if (-not $env:SUPABASE_ACCESS_TOKEN) { throw "Missing protected $Environment operator credential." }
} elseif ($env:SUPABASE_STACK) {
  throw 'Unset SUPABASE_STACK before selecting an explicit local workspace.'
}
if ($Action -eq 'grant' -and $UserId -eq [guid]::Empty) { throw 'Grant requires an explicit UserId.' }
if ($Action -eq 'revoke' -and $MembershipId -eq [guid]::Empty) { throw 'Revoke requires an explicit MembershipId.' }
function ConvertTo-RpSqlText([string]$Value) { "'" + $Value.Replace("'", "''") + "'" }
$rpActor = if ($ActorId -eq [guid]::Empty) { 'null' } else { "'$ActorId'::uuid" }
$rpReason = ConvertTo-RpSqlText $Reason
$rpReference = ConvertTo-RpSqlText $OperatorReference
$rpCall = if ($Action -eq 'grant') {
  "private.grant_staff_membership('$UserId'::uuid, '$StaffRole', $rpActor, $rpReason, $rpReference)"
} else {
  "private.revoke_staff_membership('$MembershipId'::uuid, $rpActor, $rpReason, $rpReference)"
}
$rpContext = if ($Environment -eq 'local') { "local:$([Environment]::UserName)" }
  else { "github:$env:GITHUB_ACTOR/run:$env:GITHUB_RUN_ID" }
$rpContextSql = ConvertTo-RpSqlText $rpContext
$rpSql = "begin; set local standard_conforming_strings = on; set local room_point.operator_context = $rpContextSql; select $rpCall as membership_id; commit;"
if ($Environment -eq 'local') {
  $rpConfig = Get-Content -LiteralPath (Join-Path $Workspace 'supabase/config.toml') -Raw
  $rpProject = [regex]::Match($rpConfig, '(?m)^project_id\s*=\s*"([a-zA-Z0-9_-]+)"\s*$').Groups[1].Value
  if (-not $rpProject) { throw 'The explicit local workspace needs a valid project_id.' }
  $rpSql | docker exec -i "supabase_db_$rpProject" psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1
} else {
  $rpSqlFile = [IO.Path]::GetTempFileName()
  try {
    [IO.File]::WriteAllText($rpSqlFile, $rpSql)
    $rpArgs = @('--workdir', $rpRoot, 'db', 'query', "--remote=$($rpTargets[$Environment])", '--file', $rpSqlFile, '--yes')
    $rpInstalled = Get-Command supabase -CommandType Application -ErrorAction SilentlyContinue
    if ($rpInstalled -and (& $rpInstalled.Source --version) -ceq '3.8.0') { & $rpInstalled.Source @rpArgs }
    else { npx --yes supabase@3.8.0 @rpArgs }
  } finally { Remove-Item -LiteralPath $rpSqlFile -Force }
}
Write-Host "Staff $Action completed in $Environment. Account login settings were not changed."
