do $$
begin
  if to_regclass('public.enquiry_messages') is null or
     not exists(select 1 from pg_class where oid='public.enquiry_messages'::regclass and relrowsecurity) or
     exists(select 1 from unnest(array['anon','authenticated','service_role']) actor
      where has_table_privilege(actor,'public.enquiry_messages','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) or
     not has_table_privilege('authenticated','public.enquiry_messages','SELECT') or
     has_table_privilege('anon','public.enquiry_messages','SELECT') or
     not exists(select 1 from pg_constraint where conrelid='public.enquiries'::regclass and conname='enquiries_revision_listing_fk' and convalidated) or
     not exists(select 1 from information_schema.columns where table_schema='public' and table_name='enquiries' and column_name='status' and is_generated='ALWAYS') then
    raise exception 'Stage 7.1 enquiry history, provenance, generated status or private grant boundary missing';
  end if;
  if exists(select 1 from public.enquiries where id::text like 'e1719100-%') then
    if (select count(*) from public.enquiry_messages where enquiry_id::text like 'e1719100-%')<>6 or
       exists(select 1 from public.enquiries where id::text like 'e1719100-%'
        and (revision_snapshot_status<>'legacy_unknown' or published_revision_id is not null or version<>1
         or updated_at<>'2026-01-04T00:00:00Z'::timestamptz or last_activity_at<>'2026-01-04T00:00:00Z'::timestamptz)) or
       (select count(*) from public.enquiry_messages where enquiry_id::text like 'e1719100-%' and redaction_status='legacy_missing')<>2 or
       (select idempotency_key from public.enquiries where id='e1719100-0000-4000-8000-000000000001') is distinct from 'stage71-upgrade-key' or
       exists(select 1 from public.enquiries where id::text like 'e1719100-%' and id<>'e1719100-0000-4000-8000-000000000001' and idempotency_key is not null) then
      raise exception 'Legacy enquiry upgrade fabricated provenance/content/key or changed versions/timestamps';
    end if;
  end if;
  if exists(select 1 from unnest(array[
    'public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text)',
    'public.listing_filter_options(text,uuid,text,integer,text,uuid)']) signature
    cross join unnest(array['anon','authenticated','service_role']) actor
    where not has_function_privilege(actor,signature,'EXECUTE') or not exists(
      select 1 from pg_proc where oid=to_regprocedure(signature) and prosecdef and proconfig @> array['search_path=""'])) or
    exists(select 1 from unnest(array['anon','authenticated','service_role'])actor where has_function_privilege(actor,'private.discovery_query(text)','EXECUTE')) then
    raise exception 'Public discovery must use fixed definer boundaries with an inaccessible structural SQL helper';
  end if;
  if not exists(select 1 from pg_trigger where tgrelid='public.audit_events'::regclass
     and tgname='audit_prepare' and tgenabled='O') or
     not exists(select 1 from pg_trigger where tgrelid='public.audit_events'::regclass and tgname='audit_immutable' and tgenabled='O') or
     not exists(select 1 from pg_trigger where tgrelid='public.audit_events'::regclass and tgname='audit_no_truncate' and tgenabled='O') or
     exists(select 1 from pg_constraint where conrelid='public.audit_events'::regclass and contype='f') or
     not has_function_privilege('authenticated','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') or
     has_function_privilege('service_role','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') or
     has_function_privilege('anon','public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE') then
    raise exception 'Audit immutable/enrichment triggers, noncascading identifiers and caller-only staff history boundary are required';
  end if;
  if exists(select 1 from public.audit_events where id='e1559000-0000-4000-8000-000000000001') and
    not exists(select 1 from public.audit_events where id='e1559000-0000-4000-8000-000000000001'
     and event_version=0 and actor_role='legacy_unknown' and revision_id is null and request_id is null
     and action='listing.legacy_upgrade' and reason='SYNTHETIC LEGACY REASON: preserve verbatim'
     and metadata='{"legacy":"SYNTHETIC PRESERVE VERBATIM"}'::jsonb and created_at='2026-01-01T00:00:00Z') then
    raise exception 'Legacy audit values must survive upgrade verbatim without fabricated historical role/correlation';
  end if;
  if exists(select 1 from public.audit_events where id='e1559000-0000-4000-8000-000000000002') and
    not exists(select 1 from public.audit_events where id='e1559000-0000-4000-8000-000000000002'
     and event_version=0 and actor_role='legacy_unknown' and request_id is null
     and conflict_owner_id='e1100000-0000-4000-8000-000000000001') then
    raise exception 'Legacy complaint history must retain its source-owner conflict marker';
  end if;
  if not exists(select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
     where t.tgrelid='public.listing_revisions'::regclass and t.tgname='revision_submission_safety'
       and t.tgenabled='O' and p.oid='private.guard_revision_safety()'::regprocedure
       and p.prosecdef and p.proconfig @> array['search_path=""']) or
     exists(select 1 from unnest(array['anon','authenticated','service_role']) actor
       where has_function_privilege(actor,'private.guard_revision_safety()','EXECUTE')) then
    raise exception 'Canonical submission guard must be active, isolated and inaccessible to API roles';
  end if;
  if not exists(select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
     where t.tgrelid='public.listing_revisions'::regclass and t.tgname='revision_reviewable_approval'
       and t.tgenabled='O' and p.oid='private.guard_reviewable_approval()'::regprocedure
       and p.prosecdef and p.proconfig @> array['search_path=""']) or
     exists(select 1 from unnest(array['anon','authenticated','service_role']) actor
       where has_function_privilege(actor,'private.guard_reviewable_approval()','EXECUTE')) then
    raise exception 'Shared publication guard must be active, isolated and inaccessible to API roles';
  end if;
  if not has_table_privilege('authenticated','public.audit_events','SELECT') or
     has_table_privilege('anon','public.audit_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or
     has_table_privilege('authenticated','public.audit_events','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or
     not has_table_privilege('service_role','public.audit_events','INSERT') or
     has_table_privilege('service_role','public.audit_events','SELECT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then
    raise exception 'Explicit audit read/insert-only privileges are missing or provider defaults leaked destructive access';
  end if;
  if exists(select 1 from public.listing_reports where id='e1529000-0000-4000-8000-000000000001') and
    not exists(select 1 from public.listing_reports where id='e1529000-0000-4000-8000-000000000001'
      and version=1 and status='open' and resolved_at is null and resolution_reason is null
      and explanation='SYNTHETIC UPGRADE REPORT: preserve verbatim') then
    raise exception 'Stage 5.2 upgrade changed an existing report instead of adding its initial version';
  end if;
  if not has_function_privilege('authenticated','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') or
    has_function_privilege('anon','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') or
    has_function_privilege('service_role','public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)','EXECUTE') or
    not exists(select 1 from information_schema.columns where table_schema='public' and table_name='listing_reports' and column_name='version') or
    not exists(select 1 from pg_trigger where tgrelid='public.listing_reports'::regclass and tgname='listing_reports_bump_version') then
    raise exception 'Stage 5.2 JWT decision and report-version boundary missing';
  end if;
  if not has_function_privilege('authenticated','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') or
    has_function_privilege('anon','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') or
    has_function_privilege('service_role','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE') or
    to_regclass('public.revisions_pending_queue_idx') is null then
    raise exception 'Stage 5.1 staff queue RPC/index boundary missing';
  end if;
  if has_table_privilege('anon','public.listings','SELECT') or
    not has_table_privilege('anon','public.public_listings','SELECT') or
    has_function_privilege('authenticated','public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text)','EXECUTE') then
    raise exception 'Phase 3 public projection or domain writer boundary missing';
  end if;
  if exists(select 1 from public.listings where slug='phase3-legacy-publication') then
    if not exists(select 1 from public.listings where slug='phase3-legacy-publication'
      and status='hidden' and published_revision_id is null) or
      not exists(select 1 from public.listing_revisions where id='e1309000-0000-4000-8000-000000000002'
      and schema_version=0 and attested_at is null and approved_at is null
      and payload='{"legacy":"PRESERVE VERBATIM","title":"Unproven legacy review"}'::jsonb) then
      raise exception 'Legacy publication was not safely quarantined with its original snapshot';
    end if;
  end if;
  if exists (
    select 1 from unnest(array[
      'profiles', 'staff_memberships', 'cities', 'localities', 'listings',
      'listing_revisions', 'listing_media', 'enquiries', 'enquiry_replies',
      'listing_reports', 'audit_events', 'idempotency_keys', 'rate_limit_buckets',
      'media_capacity','media_uploads','media_variants','media_holds','media_deletions'
    ]) as t(name)
    where not exists (
      select 1 from pg_class c
      where c.oid = to_regclass(format('public.%I', t.name)) and c.relrowsecurity
    )
  ) then
    raise exception 'An application table is missing or does not enforce row-level security';
  end if;

  if not exists (select 1 from pg_class where oid = 'public.staff_members'::regclass
      and relkind = 'v' and reloptions @> array['security_invoker=true']) or
     has_table_privilege('authenticated', 'public.staff_memberships', 'INSERT') or
     has_table_privilege('service_role', 'public.staff_memberships', 'INSERT') or
     has_table_privilege('authenticated', 'public.profiles', 'UPDATE') or
     has_schema_privilege('service_role', 'private', 'USAGE') or
     not has_column_privilege('authenticated', 'public.profiles', 'display_name', 'UPDATE') then
    raise exception 'Profile or staff operator permissions do not match the expected boundary';
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.profiles'::regclass
      and attname = 'account_type' and attgenerated = 's') then
    raise exception 'The canonical account type must track the compatibility role';
  end if;
  if exists (select 1 from auth.users where id = 'e1239000-0000-4000-8000-000000000001') then
    if not exists (select 1 from public.staff_memberships where user_id = 'e1239000-0000-4000-8000-000000000001'
        and role = 'moderator' and not active and granted_by = 'e1100000-0000-4000-8000-000000000001'
        and granted_at < revoked_at and revocation_reference = 'migration:20261226042054') or
       not exists (select 1 from public.profiles where id = 'e1239000-0000-4000-8000-000000000002'
        and account_type = 'owner' and display_name = 'Missing Profile' and status = 'active') then
      raise exception 'Legacy staff history or missing-profile backfill was not preserved';
    end if;
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'listing-media' and public is false and file_size_limit = 5242880
  ) then
    raise exception 'The private 5 MiB listing-media bucket is missing';
  end if;

  if exists(select 1 from unnest(array['listings', 'listing_revisions', 'enquiries']) t(name)
    where not exists(select 1 from pg_attribute where attrelid = to_regclass('public.' || t.name)
      and attname = 'version' and attnotnull)) or
    has_table_privilege('authenticated', 'public.listings', 'UPDATE') or
    has_table_privilege('service_role', 'public.enquiries', 'UPDATE') or
    has_function_privilege('authenticated', 'public.authorization_context(uuid)', 'EXECUTE') or
    not has_function_privilege('service_role', 'public.reply_to_enquiry(uuid,uuid,text,bigint)', 'EXECUTE') then
    raise exception 'Authorization version or mutation privilege boundaries are missing';
  end if;
  if exists(select 1 from public.enquiries where id = 'e1249000-0000-4000-8000-000000000002') then
    if public.create_enquiry((select listing_id from public.enquiries where id = 'e1249000-0000-4000-8000-000000000002'),
      'e1249000-0000-4000-8000-000000000001', 'Synthetic historical enquiry for upgrade verification.',
      'upgrade-authz-replay', 'synthetic-upgrade-hash')->>'replayed' <> 'true' then
      raise exception 'Existing owned idempotency replay was not preserved across authorization upgrade';
    end if;
  end if;

  if exists (
    select 1 from (values
      ('listing_media_owner_insert', 'INSERT'),
      ('listing_media_owner_read', 'SELECT'),
      ('listing_media_owner_delete', 'DELETE')
    ) as expected(name, command)
    where not exists (
      select 1 from pg_policies p
      where p.schemaname = 'storage' and p.tablename = 'objects'
        and p.policyname = expected.name and p.cmd = expected.command
        and p.roles = array['authenticated']::name[]
    )
  ) then
    raise exception 'A required private listing-media access policy is missing';
  end if;

  if exists (
    select 1 from (values
      ('listings_public_idx', false), ('listings_owner_idx', false),
      ('listing_revisions_queue_idx', false), ('listing_media_listing_idx', false),
      ('enquiries_student_idx', false), ('enquiries_owner_idx', false),
      ('enquiries_creation_key_idx', true), ('enquiries_student_activity_idx', false),
      ('enquiries_owner_activity_idx', false), ('enquiry_messages_thread_order_idx', false),
      ('listing_reports_queue_idx', false), ('audit_events_entity_history_idx', false),
      ('audit_events_history_idx', false), ('audit_events_request_idx', false), ('listings_owner_slug_idx', true),
      ('listings_discovery_recent_idx', false), ('listings_discovery_rent_idx', false),
      ('one_open_enquiry_per_student_listing', true), ('one_open_report_per_student_listing', true)
    ) as expected(name, partial_unique)
    where not exists (
      select 1 from pg_index i
      where i.indexrelid = to_regclass(format('public.%I', expected.name))
        and i.indisvalid and i.indisready
        and (not expected.partial_unique or (i.indisunique and i.indpred is not null))
    )
  ) then
    raise exception 'A required application index or partial unique index is missing or invalid';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.listings'::regclass and conname = 'listings_owner_id_fkey'
      and contype = 'f' and convalidated and confrelid = 'private.retained_subjects'::regclass and confdeltype = 'r'
  ) or not exists (
    select 1 from pg_constraint
    where conrelid = 'public.enquiry_replies'::regclass and conname = 'enquiry_replies_enquiry_id_key'
      and contype = 'u' and convalidated
  ) then
    raise exception 'The retained listing owner foreign key or reply uniqueness constraint is missing';
  end if;

  if exists (
    select 1 from unnest(array[
      'consume_rate_limit(text,integer,integer)', 'create_enquiry(uuid,uuid,text,text,text)',
      'reply_to_enquiry(uuid,uuid,text)', 'close_enquiry(uuid,uuid)',
      'create_listing_report(uuid,uuid,text,text,text,text)', 'run_retention_jobs()'
    ]) as rpc(signature)
    where to_regprocedure('public.' || rpc.signature) is null
      or has_function_privilege('anon', 'public.' || rpc.signature, 'EXECUTE')
      or has_function_privilege('authenticated', 'public.' || rpc.signature, 'EXECUTE')
      or not has_function_privilege('service_role', 'public.' || rpc.signature, 'EXECUTE')
  ) then
    raise exception 'Server-only RPC permissions do not match the expected access boundary';
  end if;

  if not has_schema_privilege('service_role', 'public', 'USAGE') or exists (
    select 1 from unnest(array[
      'profiles', 'staff_members', 'cities', 'localities', 'listings', 'listing_media',
      'enquiries', 'enquiry_replies'
    ]) as t(name)
    where not has_table_privilege('service_role', format('public.%I', t.name), 'SELECT')
  ) or not has_table_privilege('service_role', 'public.audit_events', 'INSERT') then
    raise exception 'The Edge Function service role is missing a required grant';
  end if;
end $$;
