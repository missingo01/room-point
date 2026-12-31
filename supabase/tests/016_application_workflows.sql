begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/discovery.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1810000-0000-4000-8000-000000000001','full-owner@example.test',now(),'{"role":"owner"}'),
 ('e1810000-0000-4000-8000-000000000002','full-other@example.test',now(),'{"role":"owner"}'),
 ('e1810000-0000-4000-8000-000000000003','full-student@example.test',now(),'{}'),
 ('e1810000-0000-4000-8000-000000000004','full-admin@example.test',now(),'{}'),
 ('e1810000-0000-4000-8000-000000000005','full-moderator@example.test',now(),'{}');
select private.grant_staff_membership('e1810000-0000-4000-8000-000000000004','admin',null,'Synthetic admin acceptance','TEST-APPLICATION');
select private.grant_staff_membership('e1810000-0000-4000-8000-000000000005','moderator',null,'Synthetic moderator acceptance','TEST-APPLICATION');
create temp table application_case(name text primary key,value jsonb);
insert into application_case values('snapshot',jsonb_build_object('title','Synthetic application residence',
 'description','Synthetic residence used only in transactional application acceptance.',
 'kind','residential','category','pg','city_id',(select id from cities where name='Meerut'),
 'locality_id',(select l.id from localities l join cities c on c.id=l.city_id where c.name='Meerut' order by l.name limit 1),
 'monthly_rent',5000,'security_deposit',0,'occupancy','Single','bedrooms',null,'meals','not_included',
 'furnishing','Furnished','amenities','[]'::jsonb,'house_rules','[]'::jsonb,'availability','available_now',
 'available_from',null,'shop_category',null,'business_hours',null,'authorization_attested',true));
select ok(not has_function_privilege('anon','public.create_owner_listing(uuid,jsonb,text)','EXECUTE'),'anonymous cannot create owner listings');
select ok(not has_function_privilege('authenticated','public.create_owner_listing(uuid,jsonb,text)','EXECUTE'),'JWT cannot forge owner actor in raw RPC');
select ok(has_function_privilege('service_role','public.create_owner_listing(uuid,jsonb,text)','EXECUTE'),'verified API writer can create owner drafts');
insert into application_case select 'created',public.create_owner_listing('e1810000-0000-4000-8000-000000000001',value,'application-create-key') from application_case where name='snapshot';
select is((select value->>'status' from application_case where name='created'),'draft','creation returns draft state');
select ok((select (value->>'revision_id')::uuid is not null from application_case where name='created'),'creation includes durable draft revision');
select is((select public.create_owner_listing('e1810000-0000-4000-8000-000000000001',s.value,'application-create-key') from application_case s where s.name='snapshot'),
 (select value from application_case where name='created'),'same creation retry returns exact committed result');
select throws_ok($q$select public.create_owner_listing('e1810000-0000-4000-8000-000000000001',value||'{"monthly_rent":6000}','application-create-key') from application_case where name='snapshot'$q$,
 '22023','IDEMPOTENCY_KEY_REUSED','creation key cannot change payload');
select throws_ok($q$select public.create_owner_listing('e1810000-0000-4000-8000-000000000003',value,'application-student-key') from application_case where name='snapshot'$q$,
 '42501','AUTHORIZATION_DENIED','student cannot create owner draft even through trusted writer');
select is((select count(*)::int from listing_revisions where listing_id=(select (value->>'id')::uuid from application_case where name='created')),1,'retry created exactly one draft revision');
select ok(not has_table_privilege('anon','public.platform_settings','SELECT'),'private settings table not readable anonymously');
select ok(not has_table_privilege('authenticated','public.platform_settings','UPDATE'),'JWT cannot bypass admin settings transaction');
select is(public.platform_availability(),' {"maintenance":false}'::jsonb,'public availability exposes only safe maintenance boolean');
select throws_ok('select public.admin_workspace()','42501','AUTHORIZATION_DENIED','anonymous caller has no admin workspace');
select set_config('request.jwt.claims','{"sub":"e1810000-0000-4000-8000-000000000005","role":"authenticated"}',true);
select throws_ok('select public.admin_workspace()','42501','AUTHORIZATION_DENIED','moderator cannot enter administrator workspace');
select set_config('request.jwt.claims','{"sub":"e1810000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select ok(public.admin_workspace()->'counts' ? 'owners','active admin can read operational counts');
select ok(not(public.admin_workspace()::text like '%@example.test%'),'admin projection excludes account email addresses');
select is(jsonb_array_length(public.admin_workspace(1,0)->'owners'),1,'admin owner page size is bounded');
select ok((public.admin_workspace(1,0)->'owner_page'->>'has_more')::boolean,'admin owner page advertises further accounts');
select isnt(public.admin_workspace(1,0)->'owners'->0->>'id',public.admin_workspace(1,1)->'owners'->0->>'id','admin owner pages have stable distinct rows');
select throws_ok('select public.admin_workspace(1000,0)','22023','VALIDATION_ERROR','admin raw RPC cannot request an unbounded account directory');
select lives_ok($q$select public.set_platform_maintenance(true,1,'Synthetic operational rehearsal')$q$,'admin changes maintenance transactionally');
select is(public.platform_availability(),' {"maintenance":true}'::jsonb,'availability reflects stored setting');
select throws_ok($q$select public.set_platform_maintenance(false,1,'Synthetic stale settings retry')$q$,'40001','VERSION_CONFLICT','stale settings CAS fails');
select lives_ok($q$select public.set_platform_maintenance(false,2,'Synthetic operational recovery')$q$,'admin can leave maintenance');
select throws_ok($q$select public.set_owner_account_status('e1810000-0000-4000-8000-000000000004','suspended',now(),'Synthetic forbidden self action')$q$,
 '42501','AUTHORIZATION_DENIED','admin cannot suspend own account');
select lives_ok($q$select public.set_owner_account_status('e1810000-0000-4000-8000-000000000002','suspended',updated_at,'Synthetic owner suspension') from profiles where id='e1810000-0000-4000-8000-000000000002'$q$,'admin can suspend nonstaff owner');
select is((select status from profiles where id='e1810000-0000-4000-8000-000000000002'),'suspended','suspension persisted');
select lives_ok($q$select public.set_owner_account_status('e1810000-0000-4000-8000-000000000002','active',updated_at,'Synthetic owner recovery') from profiles where id='e1810000-0000-4000-8000-000000000002'$q$,'admin can reactivate owner');
select private.grant_staff_membership('e1810000-0000-4000-8000-000000000002','moderator',null,'Synthetic owner staff isolation','TEST-APPLICATION');
select throws_ok($q$select public.set_owner_account_status('e1810000-0000-4000-8000-000000000002','suspended',updated_at,'Synthetic forbidden staff change') from profiles where id='e1810000-0000-4000-8000-000000000002'$q$,
 '42501','AUTHORIZATION_DENIED','owner controls cannot suspend active staff');
update profiles set status='suspended' where id='e1810000-0000-4000-8000-000000000002';
select throws_ok($q$select public.set_owner_account_status('e1810000-0000-4000-8000-000000000002','active',updated_at,'Synthetic forbidden staff reactivation') from profiles where id='e1810000-0000-4000-8000-000000000002'$q$,
 '42501','AUTHORIZATION_DENIED','suspended staff cannot regain authority through owner reactivation');
select ok(not exists(select 1 from audit_events where action in('platform.maintenance_changed','account.suspended','account.active')
 and (reason is not null or metadata::text like '%Synthetic%')),'new operational audits contain no free-text reasons');
select set_config('request.jwt.claims','{}',true);
insert into application_case values('published',jsonb_build_object('id',pg_temp.discovery_fixture('e1810000-0000-4000-8000-000000000001','full-stack-enquiry')));
insert into application_case select 'enquiry',public.create_enquiry((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','Synthetic private question','application-enquiry-key','synthetic-request-hash') from application_case where name='published';
select lives_ok($q$select public.close_enquiry((value->'data'->>'id')::uuid,'e1810000-0000-4000-8000-000000000003',1) from application_case where name='enquiry'$q$,'student closes retained enquiry');
delete from idempotency_keys where user_id='e1810000-0000-4000-8000-000000000003' and scope='create_enquiry';
select is((select public.create_enquiry((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','Synthetic private question','application-enquiry-key','synthetic-request-hash')->'data' from application_case where name='published'),
 (select value->'data' from application_case where name='enquiry'),'late retry after cache expiry preserves original closed thread identity');
select is((select count(*)::int from enquiries where student_id='e1810000-0000-4000-8000-000000000003'),1,'late retry never creates duplicate closed thread');
select throws_ok($q$select public.create_enquiry((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','Changed content','application-enquiry-key','different-hash') from application_case where name='published'$q$,
 '22023','IDEMPOTENCY_KEY_REUSED','late retry cannot change private message');
select throws_ok($q$select public.create_listing_report((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','unrecognized','', 'application-report-key','synthetic-hash') from application_case where name='published'$q$,
 '22023','VALIDATION_ERROR','report category validated before write');
do $$declare i integer;l uuid;begin
 for i in 2..20 loop
  l:=pg_temp.discovery_fixture('e1810000-0000-4000-8000-000000000001','application-enquiry-limit-'||i);
  perform public.create_enquiry(l,'e1810000-0000-4000-8000-000000000003','Synthetic limit question','application-limit-'||i,'synthetic-hash-'||i);
 end loop;
end;$$;
select is((select count(*)::int from enquiries where student_id='e1810000-0000-4000-8000-000000000003'),20,'twenty accepted daily enquiries are retained');
select throws_ok($q$select public.create_enquiry((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','Another question','application-limit-overflow','synthetic-overflow') from application_case where name='published'$q$,
 '54000','RATE_LIMITED','daily enquiry quota is enforced inside the writer transaction');
do $$declare i integer;l uuid;begin
 for i in 1..10 loop
  l:=pg_temp.discovery_fixture('e1810000-0000-4000-8000-000000000001','application-report-limit-'||i);
  perform public.create_listing_report(l,'e1810000-0000-4000-8000-000000000003','other_concern','Synthetic limit concern','application-report-limit-'||i,'synthetic-hash-'||i);
 end loop;
end;$$;
select is((select count(*)::int from listing_reports where reporter_id='e1810000-0000-4000-8000-000000000003'),10,'ten accepted daily reports are retained');
select throws_ok($q$select public.create_listing_report((value->>'id')::uuid,'e1810000-0000-4000-8000-000000000003','other_concern','','application-report-overflow','synthetic-overflow') from application_case where name='published'$q$,
 '54000','RATE_LIMITED','daily account report quota rejects overflow without partial report');
select set_config('request.jwt.claims','{"sub":"e1810000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select lives_ok($q$select * from public.audit_history(p_target_type=>'platform')$q$,'new operational events support safe staff entity filters');
select lives_ok($q$select * from public.audit_history(p_target_type=>'profile')$q$,'account status audit remains queryable through canonical history');
select * from finish();
rollback;
