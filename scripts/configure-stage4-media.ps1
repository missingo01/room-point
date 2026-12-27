#Requires -Version 7.4
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('staging','production')][string]$Environment
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
$rpWorkflow='missingo01/room-point/.github/workflows/deploy-backend.yml@refs/heads/main'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:GITHUB_REPOSITORY -cne 'missingo01/room-point' -or
    $env:GITHUB_REF -cne 'refs/heads/main' -or $env:GITHUB_WORKFLOW_REF -cne $rpWorkflow -or
    $env:ROOM_POINT_RELEASE_ENVIRONMENT -cne $Environment -or $env:ROOM_POINT_CI_RESULT -cne 'success') {
  throw 'Hosted media configuration requires successful CI from the protected backend deployment workflow.'
}
$rpRefs=@{staging='ggoqxphkqmivoikxolgt';production='xlixjbcuvlpkdjdysqaw'}
$rpRef=$rpRefs[$Environment]
$rpLimit=if($Environment -eq 'production'){750000000}else{50000000}
$rpSecret=$env:ROOM_POINT_MEDIA_RETENTION_SECRET
if ($rpSecret -cnotmatch '^[A-F0-9]{64}$') { throw 'Unexpected protected retention credential format.' }
# Secret is sent only on stdin, never a file, command argument, transcript or output.
$rpSql=@'
begin;
set local role postgres;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $rp$ declare sid uuid; begin
 select id into sid from vault.secrets where name='room_point_retention_cron_secret' limit 1;
 if sid is null then perform vault.create_secret('__SECRET__','room_point_retention_cron_secret','Room Point protected retention dispatch');
 else perform vault.update_secret(sid,'__SECRET__'); end if;
end $rp$;
update public.media_capacity set byte_limit=__LIMIT__,project_ref='__PROJECT__',uploads_enabled=false where id;
select cron.schedule('room-point-media-cleanup','*/15 * * * *','select private.dispatch_media_cleanup()');
commit;
'@
$rpEvidence=@'
select jsonb_build_object('project_ref',project_ref,'byte_limit',byte_limit,'uploads_enabled',uploads_enabled,
 'schedule',(select schedule from cron.job where jobname='room-point-media-cleanup'),
 'scheduled',(select active from cron.job where jobname='room-point-media-cleanup'),
 'credential_present',exists(select 1 from vault.secrets where name='room_point_retention_cron_secret')) evidence
from public.media_capacity where id;
'@
$rpSql=$rpSql.Replace('__SECRET__',$rpSecret).Replace('__LIMIT__',[string]$rpLimit).Replace('__PROJECT__',$rpRef)
try {
  $rpOutput=@($rpSql | npx --yes supabase@3.8.0 --agent yes db query "--remote=$rpRef" --yes --output-format json 2>&1)
  if ($LASTEXITCODE -ne 0) { throw 'Media configuration failed; provider output suppressed to protect the Vault credential.' }
  # Mutation responses can contain several JSON documents (one per statement).
  # Verify with a separate single read-only query, never parse or print mutation
  # output that might contain a provider diagnostic near secret-bearing SQL.
  # CLI --agent auto emits a bare array in CI and a rows envelope under Codex.
  # Select the documented envelope explicitly rather than depending on detection.
  $rpOutput=@($rpEvidence | npx --yes supabase@3.8.0 --agent yes db query "--remote=$rpRef" --read-only --output-format json 2>&1)
  if ($LASTEXITCODE -ne 0) { throw 'Media configuration verification query failed.' }
  $rpText=$rpOutput -join "`n"
  $rpFirst=$rpText.IndexOf('{');$rpLast=$rpText.LastIndexOf('}')
  if($rpFirst -lt 0 -or $rpLast -le $rpFirst){throw 'Missing media configuration evidence JSON.'}
  $rpJson=$rpText.Substring($rpFirst,$rpLast-$rpFirst+1)
  $rpResult=($rpJson | ConvertFrom-Json).rows[0].evidence
  if ($rpResult -is [string]) { $rpResult=$rpResult|ConvertFrom-Json }
  if ($rpResult.project_ref -cne $rpRef -or $rpResult.byte_limit -ne $rpLimit -or
      $rpResult.uploads_enabled -or -not $rpResult.credential_present -or
      -not $rpResult.scheduled -or $rpResult.schedule -cne '*/15 * * * *') { throw 'Media configuration evidence did not match the intended target.' }
  $rpResult|ConvertTo-Json -Compress
} finally {
  $rpSecret=$null;$rpSql=$null;$rpOutput=$null;$rpJson=$null;$rpText=$null
}
