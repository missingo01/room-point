begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/discovery.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1820000-0000-4000-8000-000000000001','deletion-owner@example.test',now(),'{"role":"owner","full_name":"Synthetic owner"}'),
 ('e1820000-0000-4000-8000-000000000002','deletion-student@example.test',now(),'{}'),
 ('e1820000-0000-4000-8000-000000000003','deletion-admin@example.test',now(),'{}');
select private.grant_staff_membership('e1820000-0000-4000-8000-000000000003','admin',null,'Synthetic deletion staff','TEST-PRIVACY');
create temp table deletion_case(name text primary key,value jsonb);
insert into deletion_case values('listing',jsonb_build_object('id',pg_temp.discovery_fixture('e1820000-0000-4000-8000-000000000001','account-deletion-listing')));
insert into deletion_case select 'enquiry',public.create_enquiry((value->>'id')::uuid,'e1820000-0000-4000-8000-000000000002','Synthetic retained question','account-deletion-enquiry','synthetic-hash') from deletion_case where name='listing';
select ok(not has_function_privilege('anon','public.request_account_deletion(uuid,timestamptz)','EXECUTE'),'anonymous cannot request deletion');
select ok(not has_function_privilege('authenticated','public.request_account_deletion(uuid,timestamptz)','EXECUTE'),'JWT cannot forge a deletion actor');
select ok(not has_function_privilege('authenticated','public.account_deletion_jobs(text,uuid,uuid)','EXECUTE'),'browser cannot lease or complete deletion work');
select ok(not has_table_privilege('authenticated','private.retained_subjects','SELECT'),'identity tombstones are not a directory');
select ok(not has_table_privilege('service_role','private.account_deletion_requests','UPDATE'),'workers cannot bypass deletion lease guards');
select throws_ok($q$select public.request_account_deletion('e1820000-0000-4000-8000-000000000001','2000-01-01')$q$,'40001','VERSION_CONFLICT','stale profile cannot be deleted');
select throws_ok($q$select public.request_account_deletion('e1820000-0000-4000-8000-000000000003',updated_at) from profiles where id='e1820000-0000-4000-8000-000000000003'$q$,'42501','AUTHORIZATION_DENIED','active staff must use protected revocation first');
insert into deletion_case select 'request',public.request_account_deletion(id,updated_at) from profiles where id='e1820000-0000-4000-8000-000000000001';
select is((select value->>'status' from deletion_case where name='request'),'account_disabled','request returns committed disabled state');
select is((select status from profiles where id='e1820000-0000-4000-8000-000000000001'),'deleted','profile access is disabled immediately');
select is((select display_name from profiles where id='e1820000-0000-4000-8000-000000000001'),'Deleted account','profile name is anonymized immediately');
select is((select count(*)::int from public.browse_listings(p_slug=>'account-deletion-listing')),0,'owned publication is withdrawn immediately');
select is((select status from listings where id=(select(value->>'id')::uuid from deletion_case where name='listing')),'archived','listing history is archived rather than reassigned');
select is((select state from enquiries where id=(select(value->'data'->>'id')::uuid from deletion_case where name='enquiry')),'closed','open participant conversation closes on deletion');
select is((select count(*)::int from auth.sessions where user_id='e1820000-0000-4000-8000-000000000001'),0,'provider session rows are revoked in the request transaction');
select ok((select purge_after>=requested_at+interval '30 days' from private.account_deletion_requests where user_id='e1820000-0000-4000-8000-000000000001'),'Auth purge respects the frozen thirty-day window');
insert into deletion_case values('lease',public.account_deletion_jobs('claim')->0);
select is((select value->>'purge_due' from deletion_case where name='lease'),'false','initial task requests provider ban, not early hard deletion');
select lives_ok($q$select public.account_deletion_jobs('revoked',(value->>'id')::uuid,(value->>'lease_id')::uuid) from deletion_case where name='lease'$q$,'matching lease acknowledges provider revocation');
select is(jsonb_array_length(public.account_deletion_jobs('claim')),0,'revoked request waits for purge deadline');
update private.account_deletion_requests set requested_at=now()-interval '31 days',purge_after=now()-interval '1 day',on_hold=true,hold_reference='TEST-SAFETY-HOLD'
 where user_id='e1820000-0000-4000-8000-000000000001';
select is(jsonb_array_length(public.account_deletion_jobs('claim')),0,'documented operator hold prevents purge scheduling');
update private.account_deletion_requests set on_hold=false where user_id='e1820000-0000-4000-8000-000000000001';
update deletion_case set value=public.account_deletion_jobs('claim')->0 where name='lease';
select is((select value->>'purge_due' from deletion_case where name='lease'),'true','expired window schedules the actual provider purge');
select throws_ok($q$select public.account_deletion_jobs('purged',(value->>'id')::uuid,(value->>'lease_id')::uuid) from deletion_case where name='lease'$q$,'55000','STATE_NOT_ALLOWED','cannot claim completed purge while Auth user exists');
select lives_ok($q$delete from auth.users where id='e1820000-0000-4000-8000-000000000001'$q$,'Auth identity can be hard-deleted without destroying retained history');
select is((select owner_id::text from listings where id=(select(value->>'id')::uuid from deletion_case where name='listing')),'e1820000-0000-4000-8000-000000000001','immutable listing owner identifier is preserved');
select is((select count(*)::int from enquiry_messages where enquiry_id=(select(value->'data'->>'id')::uuid from deletion_case where name='enquiry')),1,'message history follows its independent closed-thread retention');
select lives_ok($q$select public.account_deletion_jobs('purged',(value->>'id')::uuid,(value->>'lease_id')::uuid) from deletion_case where name='lease'$q$,'provider deletion is recorded only after the identity is absent');
select ok((select completed_at is not null from private.account_deletion_requests where user_id='e1820000-0000-4000-8000-000000000001'),'durable deletion completion is recorded');
select * from finish();
rollback;
