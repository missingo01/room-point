-- Synthetic, transaction-scoped audit contract and retention acceptance.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/moderation.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1550000-0000-4000-8000-000000000001','audit-owner@example.test',now(),'{"account_type":"owner"}'),
 ('e1550000-0000-4000-8000-000000000002','audit-student@example.test',now(),'{"account_type":"student"}'),
 ('e1550000-0000-4000-8000-000000000003','audit-staff@example.test',now(),'{"account_type":"student"}');
select private.grant_staff_membership('e1550000-0000-4000-8000-000000000003','moderator',null,'Synthetic audit test','TEST-AUDIT');
create temp table audit_case as select pg_temp.queue_fixture('e1550000-0000-4000-8000-000000000001','audit-history-fixture',now(),'pg',true) body;
grant select on audit_case to authenticated;
select set_config('request.headers','{"x-request-id":"e1550000-0000-4000-8000-000000000099"}',true);
insert into public.audit_events(id,actor_id,actor_role,action,target_type,target_id,reason,metadata,created_at)
 select 'e1550000-0000-4000-8000-000000000010','e1550000-0000-4000-8000-000000000001','admin','listing.pause','listing',
 (body->>'listing_id')::uuid,'PRIVATE REASON https://private.test/?token=secret',
 '{"password":"PRIVATE PASSWORD","access_token":"PRIVATE TOKEN","signed_url":"https://private.test", "explanation":"PRIVATE REPORT BODY", "message":"PRIVATE ENQUIRY", "version":2,"actor_role":"admin","nested":{"password":"PRIVATE"},"status":"paused"}',now()-interval '30 months' from audit_case;
select is(actor_role,'owner','actor role is resolved live; supplied admin claim is ignored') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select is(event_version,1::smallint,'new records always use the complete version 1 envelope') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select is(request_id,'e1550000-0000-4000-8000-000000000099'::uuid,'request header correlation is preserved') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select ok(created_at>=now(),'new timestamp is server generated, not caller backdated') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select ok(revision_id is not null,'listing-wide action records the current relevant revision') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select is(reason,null::text,'new audit omits free-text reasons') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select is(metadata,'{"version":2,"actor_role":"owner","status":"paused","reason_present":true}'::jsonb,'only safe typed metadata and reason presence survive') from public.audit_events where id='e1550000-0000-4000-8000-000000000010';
select is(private.safe_audit_metadata(input),'{}'::jsonb,'unknown, nested, malformed or sensitive values are omitted: '||input::text)
 from (values ('[]'::jsonb),('null'::jsonb),('"PRIVATE"'::jsonb),('{"version":-1}'),('{"version":1.5}'),('{"version":1000000000000000}'),
 ('{"role":"PRIVATE"}'),('{"listing_id":"PRIVATE EMAIL"}'),('{"operator_context":"production:https://private.test"}'),('{"status":{"nested":"PRIVATE"}}')) q(input);
select throws_ok('update public.audit_events set action=action where id=''e1550000-0000-4000-8000-000000000010''','42501','AUDIT_APPEND_ONLY','table owner cannot rewrite recent history');
select throws_ok('delete from public.audit_events where id=''e1550000-0000-4000-8000-000000000010''','42501','AUDIT_APPEND_ONLY','table owner cannot delete unexpired history');
select throws_ok('truncate public.audit_events','42501','AUDIT_APPEND_ONLY','even operator TRUNCATE cannot bypass retention');
select ok(not has_table_privilege(actor,'public.audit_events',privilege),'API role lacks '||privilege||': '||actor)
 from unnest(array['anon','authenticated','service_role']) actor cross join unnest(array['UPDATE','DELETE','TRUNCATE','TRIGGER']) privilege;
select ok(not has_function_privilege(actor,'public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)','EXECUTE'),'history RPC denied: '||actor) from unnest(array['anon','service_role']) actor;
select ok(not has_function_privilege(actor,'private.prepare_audit_event()','EXECUTE'),'enrichment trigger is not an RPC: '||actor) from unnest(array['anon','authenticated','service_role']) actor;
select ok(not exists(select 1 from pg_constraint where conrelid='public.audit_events'::regclass and contype='f'),'deletion cannot null or cascade retained audit identifiers');
set local role authenticated;
select set_config('request.jwt.claim.sub','e1550000-0000-4000-8000-000000000002',true);
select throws_ok('select * from public.audit_history()','42501','STAFF_REQUIRED','student cannot query audit history RPC');
select is((select count(*) from public.audit_events),0::bigint,'student cannot read raw history under RLS');
select set_config('request.jwt.claim.sub','e1550000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.audit_history(20,'listing',(select (body->>'listing_id')::uuid from audit_case),null,null,null,null) where id='e1550000-0000-4000-8000-000000000010'),1::bigint,'independent live staff can query entity history');
select is((select count(*) from public.audit_history(20,null,null,null,'e1550000-0000-4000-8000-000000000099',null,null) where id='e1550000-0000-4000-8000-000000000010'),1::bigint,'correlation filter finds the exact event');
select throws_ok('select * from public.audit_history(52)','22023','INVALID_AUDIT_QUERY','RPC rejects unbounded pages');
select throws_ok('select * from public.audit_history(20,null,null,null,null,''infinity'',gen_random_uuid())','22023','INVALID_AUDIT_QUERY','RPC rejects infinite cursor timestamps');
reset role;
-- Report + first audit are one transaction; idempotent replay appends nothing.
select public.create_listing_report((body->>'listing_id')::uuid,'e1550000-0000-4000-8000-000000000002','other_concern','PRIVATE REPORT BODY','audit-report-key','audit-report-hash') from audit_case;
select public.create_listing_report((body->>'listing_id')::uuid,'e1550000-0000-4000-8000-000000000002','other_concern','PRIVATE REPORT BODY','audit-report-key','audit-report-hash') from audit_case;
select is((select count(*) from public.audit_events where action='listing.reported' and target_id=(select (body->>'listing_id')::uuid from audit_case)),1::bigint,'report replay emits exactly one audit event');
select ok(metadata ? 'report_id' and actor_role='student' and request_id='e1550000-0000-4000-8000-000000000099' and metadata::text not like '%PRIVATE%', 'report event records safe IDs/category, role and correlation only') from public.audit_events where action='listing.reported' and target_id=(select (body->>'listing_id')::uuid from audit_case);
create function pg_temp.fail_report_audit() returns trigger language plpgsql as $$begin
 if new.action='listing.reported' then raise exception 'SYNTHETIC_AUDIT_FAILURE'; end if; return new; end;$$;
create trigger zz_test_report_audit before insert on public.audit_events for each row execute function pg_temp.fail_report_audit();
select throws_ok(format('insert into public.listing_reports(listing_id,reporter_id,category) values(%L,%L,''misleading_description'')',(select body->>'listing_id' from audit_case),'e1550000-0000-4000-8000-000000000003'),'P0001','SYNTHETIC_AUDIT_FAILURE','report cannot commit when its audit append fails');
select is((select count(*) from public.listing_reports where reporter_id='e1550000-0000-4000-8000-000000000003'),0::bigint,'failed audit rolls back report row');
drop trigger zz_test_report_audit on public.audit_events;
-- Physical deletion requires provider object absence and logs no storage path.
insert into public.media_deletions(bucket_id,storage_path,ticket,lease_until) values('listing-media','PRIVATE-ORPHAN-PATH','e1550000-0000-4000-8000-000000000055',now());
select public.finish_media_cleanup('[{"bucket":"listing-media","path":"PRIVATE-ORPHAN-PATH","ticket":"e1550000-0000-4000-8000-000000000055","ok":true}]');
select public.finish_media_cleanup('[{"bucket":"listing-media","path":"PRIVATE-ORPHAN-PATH","ticket":"e1550000-0000-4000-8000-000000000055","ok":true}]');
select is((select count(*) from public.audit_events where action='media.deleted' and target_id='e1550000-0000-4000-8000-000000000055'),1::bigint,'confirmed physical deletion is audited once despite replay');
select ok(actor_id is null and actor_role='system' and target_type='media_deletion' and metadata::text not like '%PRIVATE%', 'orphan deletion uses ticket UUID/system role, never storage path') from public.audit_events where target_id='e1550000-0000-4000-8000-000000000055';
-- Operator-created legacy-age fixtures only: ordinary writes cannot backdate.
alter table public.audit_events disable trigger audit_prepare;
insert into public.audit_events(id,action,target_type,created_at) values
 ('e1550000-0000-4000-8000-000000000070','listing.legacy','listing',now()-interval '24 months 1 second'),
 ('e1550000-0000-4000-8000-000000000071','listing.legacy','listing',now()-interval '24 months'),
 ('e1550000-0000-4000-8000-000000000072','listing.legacy','listing',now()-interval '23 months');
alter table public.audit_events enable trigger audit_prepare;
select throws_ok('update public.audit_events set action=''listing.changed'' where id=''e1550000-0000-4000-8000-000000000070''','42501','AUDIT_APPEND_ONLY','expired records still cannot be edited');
select public.run_retention_jobs();
select is((select count(*) from public.audit_events where id='e1550000-0000-4000-8000-000000000070'),0::bigint,'retention deletes strictly expired events');
select is((select count(*) from public.audit_events where id in ('e1550000-0000-4000-8000-000000000071','e1550000-0000-4000-8000-000000000072')),2::bigint,'cutoff and recent events remain');
create temp table audit_actor_before as select to_jsonb(a) body from public.audit_events a where id='e1550000-0000-4000-8000-000000000010';
delete from public.listing_reports where listing_id in (select id from public.listings where owner_id='e1550000-0000-4000-8000-000000000001');
delete from public.listings where owner_id='e1550000-0000-4000-8000-000000000001';
delete from auth.users where id='e1550000-0000-4000-8000-000000000001';
select is((select to_jsonb(a) from public.audit_events a where id='e1550000-0000-4000-8000-000000000010'),(select body from audit_actor_before),'resource and account deletion preserve complete immutable actor/revision evidence');
select * from finish();
rollback;
