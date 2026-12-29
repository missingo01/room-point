#Requires -Version 7.4
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('staging','production')][string]$Environment,
  [switch]$RunPolicyTests)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
if ($RunPolicyTests -and $Environment -ne 'staging') { throw 'Synthetic hosted policy tests are staging-only.' }
$rpRoot=Split-Path -Parent $PSScriptRoot
$rpProject=@{staging='ggoqxphkqmivoikxolgt';production='xlixjbcuvlpkdjdysqaw'}[$Environment]
$rpOrigin=@{staging='http://localhost:3001';production='https://missingo01.github.io'}[$Environment]
$rpTemp=[IO.Directory]::CreateTempSubdirectory('room-point-stage4-hosted-').FullName
$rpKey=$null
function Invoke-RpQuery([string]$Sql) {
  $rpQueryFile=Join-Path $rpTemp 'readonly-query.sql'
  [IO.File]::WriteAllText($rpQueryFile,$Sql,[Text.UTF8Encoding]::new($false))
  $rpOutput=@(& npx --yes supabase@3.8.0 --agent yes db query "--remote=$rpProject" --read-only --file $rpQueryFile --output-format json)
  (($rpOutput -join "`n") | ConvertFrom-Json).rows
}
try {
  $rpBoundary=Invoke-RpQuery @'
select (select max(version) from supabase_migrations.schema_migrations) latest,
 not has_table_privilege('anon','public.listings','SELECT') base_private,
 has_table_privilege('anon','public.public_listings','SELECT') projection_granted,
 (select count(*)=3 and bool_and(convalidated) from pg_constraint where conname in
 ('listings_published_revision_fk','listings_locality_city_fk','media_revision_listing_fk')) validated_links,
 not has_function_privilege('authenticated','public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text)','EXECUTE') browser_writer_denied,
 (select not public from storage.buckets where id='listing-media') private_bucket,
 (select count(*) from auth.users) auth_users,(select count(*) from public.listings) listings,
 (select count(*) from public.enquiries) enquiries,(select count(*) from public.listing_reports) reports,
 (select count(*) from public.staff_memberships) staff,(select count(*) from storage.objects) storage_objects;
'@
  if ($rpBoundary.latest -ne '20261229043000' -or -not $rpBoundary.base_private -or
    -not $rpBoundary.projection_granted -or -not $rpBoundary.validated_links -or
    -not $rpBoundary.browser_writer_denied -or -not $rpBoundary.private_bucket) { throw 'Hosted schema boundary failed.' }
  if ($Environment -eq 'production' -and ($rpBoundary.auth_users -ne 0 -or $rpBoundary.listings -ne 0 -or
    $rpBoundary.enquiries -ne 0 -or $rpBoundary.reports -ne 0 -or $rpBoundary.staff -ne 0 -or $rpBoundary.storage_objects -ne 0)) {
    throw 'Expected empty disabled-login production data boundary.'
  }
  $rpMedia=Invoke-RpQuery @'
select (select count(*)=2 and bool_and(not public) from storage.buckets where id in('listing-media','listing-media-quarantine')) private_buckets,
 not has_function_privilege('authenticated','public.reserve_media_upload(uuid,uuid,bigint,bigint,text,text,integer,smallint,text)','EXECUTE') protected_reservations,
 not has_function_privilege('authenticated','public.complete_media_processing(uuid,uuid,jsonb,jsonb)','EXECUTE') protected_provenance,
 (select count(*)=5 and bool_and(relrowsecurity) from pg_class where oid in('public.media_capacity'::regclass,'public.media_uploads'::regclass,
 'public.media_variants'::regclass,'public.media_holds'::regclass,'public.media_deletions'::regclass)) media_rls,
 (select project_ref from public.media_capacity where id) project_ref,
 (select byte_limit from public.media_capacity where id) byte_limit,
 (select not uploads_enabled from public.media_capacity where id) uploads_disabled,
 exists(select 1 from cron.job where jobname='room-point-media-cleanup' and active and schedule='*/15 * * * *') cleanup_scheduled,
 exists(select 1 from vault.secrets where name='room_point_retention_cron_secret') cleanup_credential_present;
'@
  $rpBudget=if($Environment -eq 'production'){750000000}else{50000000}
  if (-not $rpMedia.private_buckets -or -not $rpMedia.protected_reservations -or -not $rpMedia.protected_provenance -or
      -not $rpMedia.media_rls -or $rpMedia.project_ref -cne $rpProject -or $rpMedia.byte_limit -ne $rpBudget -or
      -not $rpMedia.uploads_disabled -or -not $rpMedia.cleanup_scheduled -or -not $rpMedia.cleanup_credential_present) {
    throw 'Hosted media isolation, closed upload gate or cleanup schedule verification failed.'
  }
  $rpQueue=Invoke-RpQuery @'
select has_function_privilege('authenticated','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') caller_granted,
 not has_function_privilege('anon','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') anon_denied,
 not has_function_privilege('service_role','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') service_denied,
 to_regclass('public.revisions_pending_queue_idx') is not null queue_index;
'@
  if (-not $rpQueue.caller_granted -or -not $rpQueue.anon_denied -or -not $rpQueue.service_denied -or -not $rpQueue.queue_index) {
    throw 'Hosted Stage 5.1 queue privilege/index boundary failed.'
  }
  $rpDecisions=Invoke-RpQuery @'
select has_function_privilege('authenticated','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') caller_granted,
 not has_function_privilege('anon','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') anon_denied,
 not has_function_privilege('service_role','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') service_denied,
 exists(select 1 from pg_trigger where tgrelid='public.listing_reports'::regclass and tgname='listing_reports_bump_version') report_versions,
 exists(select 1 from pg_trigger where tgrelid='public.listing_revisions'::regclass and tgname='revision_reviewable_approval') reviewable_approval;
'@
  if (-not $rpDecisions.caller_granted -or -not $rpDecisions.anon_denied -or -not $rpDecisions.service_denied -or
      -not $rpDecisions.report_versions -or -not $rpDecisions.reviewable_approval) { throw 'Hosted Stage 5.2 decision boundary failed.' }
  $rpAudit=Invoke-RpQuery @'
select has_table_privilege('authenticated','public.audit_events','SELECT') staff_read,
 not has_table_privilege('anon','public.audit_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') anon_denied,
 not has_table_privilege('authenticated','public.audit_events','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') staff_write_denied,
 has_table_privilege('service_role','public.audit_events','INSERT') service_insert,
 not has_table_privilege('service_role','public.audit_events','SELECT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') service_other_denied;
'@
  if (-not $rpAudit.staff_read -or -not $rpAudit.anon_denied -or -not $rpAudit.staff_write_denied -or
      -not $rpAudit.service_insert -or -not $rpAudit.service_other_denied) { throw 'Hosted explicit audit privilege boundary failed.' }
  $rpHistory=Invoke-RpQuery @'
select has_function_privilege('authenticated','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') caller_granted,
 not has_function_privilege('anon','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') anon_denied,
 not has_function_privilege('service_role','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') service_denied,
 (select count(*)=3 from pg_trigger where tgrelid='public.audit_events'::regclass and tgenabled='O'
   and tgname in ('audit_prepare','audit_immutable','audit_no_truncate')) audit_triggers,
 not exists(select 1 from pg_constraint where conrelid='public.audit_events'::regclass and contype='f') stable_identifiers,
 to_regclass('public.audit_events_history_idx') is not null history_index,
 to_regclass('public.audit_events_entity_history_idx') is not null entity_index,
 to_regclass('public.audit_events_request_idx') is not null correlation_index;
'@
  if (@($rpHistory.PSObject.Properties | Where-Object { -not $_.Value }).Count) { throw 'Hosted Stage 5.5 history grant/trigger/index boundary failed.' }
  $rpDiscovery=Invoke-RpQuery @'
select not exists(select 1 from unnest(array[
 'public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text)',
 'public.listing_filter_options(text,uuid,text,integer,text,uuid)']) signature
 cross join unnest(array['anon','authenticated','service_role']) actor
 where not has_function_privilege(actor,signature,'EXECUTE') or not exists(
  select 1 from pg_proc where oid=to_regprocedure(signature) and prosecdef and proconfig @> array['search_path=""'])) safe_rpcs,
 not exists(select 1 from unnest(array['anon','authenticated','service_role']) actor where has_function_privilege(actor,'private.discovery_query(text)','EXECUTE')) private_builder,
 (select count(*)=2 from pg_index where indexrelid in('public.listings_discovery_recent_idx'::regclass,'public.listings_discovery_rent_idx'::regclass)
  and indisvalid and indisready and indpred is not null) discovery_indexes;
'@
  if (@($rpDiscovery.PSObject.Properties | Where-Object { -not $_.Value }).Count) { throw 'Hosted Stage 6.1 discovery boundary failed.' }
  if ($RunPolicyTests) {
    $rpHelper=Get-Content -LiteralPath (Join-Path $rpRoot 'supabase/tests/helpers/domain.inc') -Raw
    $rpQueueHelper=Get-Content -LiteralPath (Join-Path $rpRoot 'supabase/tests/helpers/moderation.inc') -Raw
    $rpDiscoveryHelper=Get-Content -LiteralPath (Join-Path $rpRoot 'supabase/tests/helpers/discovery.inc') -Raw
    $rpPolicyFiles=@()
    foreach ($rpTest in Get-ChildItem -LiteralPath (Join-Path $rpRoot 'supabase/tests') -Filter '*.sql' | Sort-Object Name) {
      $rpSql=Get-Content -LiteralPath $rpTest.FullName -Raw
      $rpSql=$rpSql -replace '(?im)^begin;[ \t]*\r?$',"begin;`nset local role postgres;"
      $rpSql=$rpSql -replace '(?im)^reset role;[ \t]*\r?$','set local role postgres;'
      if ($rpSql -notmatch '(?im)^set local role postgres;') { throw 'Hosted test adapter did not set the operator role.' }
      $rpSql=$rpSql.Replace('\ir helpers/domain.inc',$rpHelper)
      $rpSql=$rpSql.Replace('\ir helpers/moderation.inc',$rpQueueHelper)
      $rpSql=$rpSql.Replace('\ir helpers/discovery.inc',$rpDiscoveryHelper)
      if ($rpSql -match '(?im)^\s*\\ir\s') { throw 'A policy helper was not inlined for hosted execution.' }
      $rpFile=Join-Path $rpTemp $rpTest.Name
      [IO.File]::WriteAllText($rpFile,$rpSql,[Text.UTF8Encoding]::new($false))
      $rpPolicyFiles+=$rpFile
    }
    $rpNativePreference=$PSNativeCommandUseErrorActionPreference
    try {
      $PSNativeCommandUseErrorActionPreference=$false
      $rpOutput=@(& npx --yes supabase@3.8.0 test db "--remote=$rpProject" --yes $rpPolicyFiles)
      $rpExit=$LASTEXITCODE
    } finally { $PSNativeCommandUseErrorActionPreference=$rpNativePreference }
    $rpText=$rpOutput -join "`n"
    if ($rpExit -ne 0 -or $rpText -notmatch 'Tests=784\b' -or $rpText -notmatch 'Result: PASS') {
      $rpSummary=($rpOutput|Where-Object { $_ -match 'not ok|Failed|ERROR|Non-zero|Files=|Result:' }) -join "`n"
      throw "Hosted pgTAP did not pass all 784 assertions. $rpSummary"
    }
    Write-Output 'Hosted staging: all 784 pgTAP assertions in fourteen files passed and rolled back.'
    $rpAfter=Invoke-RpQuery 'select (select count(*) from auth.users) auth_users,(select count(*) from public.listings) listings,(select count(*) from public.staff_memberships) staff;'
    if ($rpAfter.auth_users -ne $rpBoundary.auth_users -or $rpAfter.listings -ne $rpBoundary.listings -or $rpAfter.staff -ne $rpBoundary.staff) {
      throw 'Hosted rollback did not preserve environment fixture counts.'
    }
  }
  $rpKeys=@(& npx --yes supabase@3.8.0 projects api-keys "--remote=$rpProject" --output-format json)
  $rpKey=[regex]::Match(($rpKeys -join "`n"),'sb_publishable_[A-Za-z0-9_-]+').Value
  $rpKeys=$null
  if (-not $rpKey) { throw 'No public verification key available.' }
  $rpBase="https://$rpProject.supabase.co"
  $rpHeaders=@{apikey=$rpKey}
  $rpSettings=Invoke-RestMethod "$rpBase/auth/v1/settings" -Headers $rpHeaders -TimeoutSec 25
  if (-not $rpSettings.disable_signup -or $rpSettings.external.email -or $rpSettings.external.google) { throw 'Real login must remain disabled.' }
  foreach ($rpPath in @('/auth/v1/health','/functions/v1/api/v1/health','/functions/v1/api/v1/listings')) {
    $rpResponse=Invoke-WebRequest "$rpBase$rpPath" -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
    if ($rpResponse.StatusCode -ne 200) { throw "Hosted health failed: $rpPath" }
    if ($rpPath.EndsWith('/listings') -and @(($rpResponse.Content|ConvertFrom-Json).data).Count -ne 0) { throw 'Expected no public fixtures.' }
  }
  foreach ($rpPath in @('listings?kind=shop','listing-filters','listing-filters?kind=shop')) {
    $rpResponse=Invoke-WebRequest "$rpBase/functions/v1/api/v1/$rpPath" -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
    if ($rpResponse.StatusCode -ne 200 -or ([string]$rpResponse.Headers['Cache-Control']) -ne 'no-store') { throw 'Hosted public discovery response/cache boundary failed.' }
    $rpPublic=$rpResponse.Content|ConvertFrom-Json
    if ($rpPublic.meta.has_more -or $rpPublic.meta.next_cursor) { throw 'Expected empty discovery catalog.' }
    if ($rpPath.StartsWith('listing-filters') -and (@($rpPublic.data.cities).Count -or @($rpPublic.data.localities).Count)) { throw 'Private-only locations leaked into catalog.' }
  }
  foreach ($rpQuery in @('limit=51','kind=shop&category=pg','min_rent=10&max_rent=1','cursor=invalid','status=draft')) {
    $rpResponse=Invoke-WebRequest "$rpBase/functions/v1/api/v1/listings?$rpQuery" -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
    if ($rpResponse.StatusCode -ne 400 -or ($rpResponse.Content|ConvertFrom-Json).error.code -ne 'INVALID_DISCOVERY_QUERY' -or
        ([string]$rpResponse.Headers['Cache-Control']) -ne 'no-store') { throw 'Invalid public filter must fail safely.' }
  }
  foreach ($rpPath in @('me/enquiries','owner/enquiries','moderation/listings','moderation/audit-events')) {
    $rpResponse=Invoke-WebRequest "$rpBase/functions/v1/api/v1/$rpPath" -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
    if ($rpResponse.StatusCode -ne 401) { throw "Anonymous private access not denied: $rpPath" }
    if ($rpPath -like 'moderation/*') {
      $rpCache=([string]$rpResponse.Headers['Cache-Control']) -split ',\s*'
      if ('private' -notin $rpCache -or 'no-store' -notin $rpCache) { throw 'Staff queue denial must be private/no-store.' }
    }
  }
  $rpResponse=Invoke-WebRequest "$rpBase/rest/v1/listings?select=*&limit=1" -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
  if ($rpResponse.StatusCode -notin @(401,403)) { throw 'Anonymous base table must be denied.' }
  $rpResponse=Invoke-WebRequest "$rpBase/functions/v1/api/v1/moderation/listings/00000000-0000-4000-8000-000000000001/decisions" `
    -Method Post -Body '{}' -ContentType application/json -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
  if ($rpResponse.StatusCode -ne 401 -or ([string]$rpResponse.Headers['Cache-Control']) -notmatch 'no-store') {
    throw 'Anonymous moderation mutation must be denied and not cached.'
  }
  foreach ($rpBody in @('{"p_limit":1000}','{"p_category":"pg; select 1"}')) {
    $rpResponse=Invoke-WebRequest "$rpBase/rest/v1/rpc/browse_listings" -Method Post -Body $rpBody -ContentType application/json -Headers $rpHeaders -SkipHttpErrorCheck -TimeoutSec 25
    if ($rpResponse.StatusCode -ne 400 -or ($rpResponse.Content|ConvertFrom-Json).code -ne '22023') { throw 'Typed public query did not reject invalid parameters.' }
  }
  $rpResponse=Invoke-WebRequest "$rpBase/functions/v1/api/v1/listings" -Method Options -Headers @{Origin=$rpOrigin;'Access-Control-Request-Method'='GET'} -SkipHttpErrorCheck -TimeoutSec 25
  if ($rpResponse.StatusCode -ne 204 -or [string]$rpResponse.Headers['Access-Control-Allow-Origin'] -ne $rpOrigin) { throw 'Environment CORS failed.' }
  $rpSupabase=Join-Path $rpTemp 'supabase'
  New-Item -ItemType Directory -Path $rpSupabase | Out-Null
  "project_id = `"stage4-source-check`"" | Set-Content -LiteralPath (Join-Path $rpSupabase 'config.toml')
  foreach ($rpFunction in @('api','retention','media-processor')) {
    $rpDownload=@('--yes','supabase@3.8.0','--agent','yes','--workdir',$rpTemp,'functions','download',$rpFunction,"--remote=$rpProject",'--yes')
    # The provider's server-side unbundler returns HTTP 500 for this large
    # static-WASM bundle. Its supported local Docker mode exports it correctly.
    if($rpFunction -ne 'media-processor'){$rpDownload+='--use-api'}
    & npx @rpDownload | Out-Null
  }
  node (Join-Path $PSScriptRoot 'verify-media-source.mjs') (Join-Path $rpSupabase 'functions')
  if($LASTEXITCODE -ne 0){throw 'Hosted executable source verification failed.'}
  $rpWasm=Join-Path $rpSupabase 'functions/media-processor/vendor/magick.wasm'
  if (Test-Path -LiteralPath $rpWasm) {
    if ((Get-FileHash -LiteralPath $rpWasm -Algorithm SHA256).Hash.ToLowerInvariant() -cne
        'c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157') { throw 'Hosted WASM asset digest mismatch.' }
    Write-Output 'Exported processor WASM digest verified.'
  } else {
    Write-Output 'Source export omitted binary static assets; deployed asset integrity must pass in the hosted processor benchmark.'
  }
  Write-Output "$Environment verified: migration, queue RPC/index privileges, validated FKs, private bucket/base rows, login/uploads disabled, Auth/API health, CORS, typed query rejection, private-route/no-store denial and all deployed application/media source files."
} finally {
  $rpKey=$null; $rpHeaders=$null; $rpKeys=$null
  $rpResolved=[IO.Path]::GetFullPath($rpTemp)
  if ([IO.Path]::GetDirectoryName($rpResolved).TrimEnd([char[]]'\/') -cne [IO.Path]::GetTempPath().TrimEnd([char[]]'\/') -or
    [IO.Path]::GetFileName($rpResolved) -cnotlike 'room-point-stage4-hosted-*') { throw 'Refusing cleanup outside verified temporary workspace.' }
  Remove-Item -LiteralPath $rpResolved -Recurse -Force
}
