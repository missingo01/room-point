begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/discovery.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1830000-0000-4000-8000-000000000001','escalate-owner@example.test',now(),'{"role":"owner"}'),
 ('e1830000-0000-4000-8000-000000000002','escalate-student@example.test',now(),'{}'),
 ('e1830000-0000-4000-8000-000000000003','escalate-other@example.test',now(),'{}'),
 ('e1830000-0000-4000-8000-000000000004','escalate-moderator@example.test',now(),'{}');
select private.grant_staff_membership('e1830000-0000-4000-8000-000000000004','moderator',null,'Synthetic escalation review','TEST-REPORT');
create temp table escalation_case(name text primary key,id uuid);
insert into escalation_case values('listing',pg_temp.discovery_fixture('e1830000-0000-4000-8000-000000000001','escalation-synthetic-listing'));
insert into escalation_case select 'report',(public.create_listing_report(id,'e1830000-0000-4000-8000-000000000002','other_concern','Synthetic private concern','escalation-synthetic-key','synthetic-hash')->'data'->>'id')::uuid from escalation_case where name='listing';
select ok(not has_function_privilege('anon','public.escalate_listing_report(uuid,bigint,text)','EXECUTE'),'anonymous has no escalation capability');
select ok(not has_table_privilege('authenticated','public.listing_reports','UPDATE'),'JWT cannot bypass the escalation transaction');
select throws_ok($q$select public.escalate_listing_report(id,1,'Synthetic escalation') from escalation_case where name='report'$q$,'42501','AUTHORIZATION_DENIED','missing identity is rejected');
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select throws_ok($q$select public.escalate_listing_report(id,1,'Synthetic escalation') from escalation_case where name='report'$q$,'42501','AUTHORIZATION_DENIED','reporter cannot act as staff');
select private.grant_staff_membership('e1830000-0000-4000-8000-000000000002','moderator',null,'Synthetic reporter conflict test','TEST-REPORT');
select throws_ok($q$select public.escalate_listing_report(id,1,'Synthetic own report') from escalation_case where name='report'$q$,'42501','AUTHORIZATION_DENIED','staff cannot escalate a report they filed');
select is((select count(*)::int from public.staff_reports()),0,'staff reporter must use their safe participant history rather than internal review notes');
select private.revoke_staff_membership(id,null,'Synthetic reporter conflict verified','TEST-REPORT') from public.staff_memberships where user_id='e1830000-0000-4000-8000-000000000002' and active;
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select throws_ok($q$select public.escalate_listing_report(id,2,'Synthetic escalation') from escalation_case where name='report'$q$,'40001','VERSION_CONFLICT','stale report version is rejected');
select throws_ok($q$select public.escalate_listing_report(id,1,' ') from escalation_case where name='report'$q$,'22023','VALIDATION_ERROR','blank escalation reason is rejected');
select lives_ok($q$select public.escalate_listing_report(id,1,'Synthetic escalation for staff') from escalation_case where name='report'$q$,'active staff can escalate the exact open report');
select is((select version::int from listing_reports where id=(select id from escalation_case where name='report')),2,'escalation advances the report concurrency version');
select is((select status from listing_reports where id=(select id from escalation_case where name='report')),'open','escalation does not resolve or hide a report');
select is((select escalated_by from listing_reports where id=(select id from escalation_case where name='report')),'e1830000-0000-4000-8000-000000000004'::uuid,'verified staff identity is recorded');
select is((select count(*)::int from audit_events where action='report.escalated' and target_id=(select id from escalation_case where name='report')),1,'escalation creates exactly one atomic audit event');
select ok(not exists(select 1 from audit_events where action='report.escalated' and (reason is not null or metadata::text like '%Synthetic%')),'audit excludes explanation and free-text escalation reason');
select throws_ok($q$select public.escalate_listing_report(id,2,'Synthetic repeat') from escalation_case where name='report'$q$,'55000','STATE_NOT_ALLOWED','repeated escalation cannot duplicate its audit event');
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select is((select count(id)::int from public.listing_reports),1,'reporter can read only their own retained report');
select throws_ok('select escalation_reason from public.listing_reports','42501',null,'reporter cannot read internal escalation notes through raw SQL');
select throws_ok('select * from public.staff_reports()','42501','AUTHORIZATION_DENIED','reporter cannot use the staff projection');
reset role;
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
select is((select count(id)::int from public.listing_reports),0,'another student cannot read the private report');
reset role;
select private.grant_staff_membership('e1830000-0000-4000-8000-000000000001','moderator',null,'Synthetic conflict-of-interest test','TEST-REPORT');
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select is((select count(*)::int from public.staff_reports()),0,'staff projection preserves own-property report privacy');
select throws_ok($q$select public.escalate_listing_report(id,2,'Synthetic own listing') from escalation_case where name='report'$q$,'42501','AUTHORIZATION_DENIED','staff cannot decide a concern for their own listing');
select set_config('request.jwt.claims','{"sub":"e1830000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select is((select count(*)::int from public.staff_reports(p_escalated=>true)),1,'active staff can page the escalated queue');
select is((select count(*)::int from public.staff_reports(p_escalated=>false)),0,'non-escalated filter excludes escalations');
select throws_ok('select * from public.staff_reports(p_limit=>1000)','22023','VALIDATION_ERROR','raw RPC page size is bounded');
update public.profiles set status='suspended' where id='e1830000-0000-4000-8000-000000000004';
select throws_ok($q$select public.escalate_listing_report(id,2,'Synthetic suspended staff') from escalation_case where name='report'$q$,'42501','AUTHORIZATION_DENIED','suspended staff immediately loses escalation access');
select * from finish();
rollback;
