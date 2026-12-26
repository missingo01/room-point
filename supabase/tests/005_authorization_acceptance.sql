-- Stage 2.5: positive controls and unchanged-resource authorization acceptance.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data)
select ('e1250000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'stage25-' || n || '@example.test', now(), jsonb_build_object('full_name', 'Synthetic acceptance actor ' || n,
    'role', case when n in (1,2) then 'owner' else 'student' end,
    'staff_role', case when n = 5 then 'moderator' else null end)
from generate_series(1,8) n;
insert into public.listings(id, owner_id, slug, category, title, city_id, locality_id, monthly_rent, description, status)
select f.id::uuid, f.owner_id::uuid, f.slug, 'pg', f.title, c.id, l.id, 5000,
  'Synthetic acceptance listing with no real property information.', f.status
from public.cities c join public.localities l on l.city_id = c.id cross join (values
 ('e1251000-0000-4000-8000-000000000001', 'e1250000-0000-4000-8000-000000000001', 'acceptance-owner-a', 'Owner A Draft', 'draft'),
 ('e1251000-0000-4000-8000-000000000002', 'e1250000-0000-4000-8000-000000000002', 'acceptance-owner-b', 'Owner B Draft', 'draft'),
 ('e1251000-0000-4000-8000-000000000003', 'e1250000-0000-4000-8000-000000000001', 'acceptance-review', 'Pending Acceptance Listing', 'pending_review')
) f(id,owner_id,slug,title,status) where c.name = 'Meerut' and l.name = 'Daurli';
insert into public.listing_revisions(id,listing_id,submitted_by,payload,status) values
 ('e1252000-0000-4000-8000-000000000001', 'e1251000-0000-4000-8000-000000000003', 'e1250000-0000-4000-8000-000000000001', '{}', 'pending_review'),
 ('e1252000-0000-4000-8000-000000000002', 'e1251000-0000-4000-8000-000000000003', 'e1250000-0000-4000-8000-000000000004', '{}', 'pending_review'),
 ('e1252000-0000-4000-8000-000000000003', 'e1251000-0000-4000-8000-000000000003', 'e1250000-0000-4000-8000-000000000001', '{}', 'approved');
do $$declare actor_number integer; begin
  foreach actor_number in array array[1,4,6,7,8] loop
    perform private.grant_staff_membership(('e1250000-0000-4000-8000-' || lpad(actor_number::text,12,'0'))::uuid,
      case when actor_number = 1 then 'admin' else 'moderator' end, null, 'Synthetic acceptance grant', 'TEST-STAGE25');
  end loop;
  perform private.revoke_staff_membership((select id from public.staff_memberships
    where user_id = 'e1250000-0000-4000-8000-000000000006' and active), null, 'Synthetic inactive reviewer', 'TEST-STAGE25-REVOKE');
end$$;
update public.profiles set status = 'suspended' where id = 'e1250000-0000-4000-8000-000000000008';

select is((select count(*) from public.profiles where id::text like 'e1250000-%'), 8::bigint, 'acceptance fixture has all eight real Auth-linked actors');
select ok((select status = 'pending_review' and version = 1 from public.listings where id = 'e1251000-0000-4000-8000-000000000003'), 'decision parent is reviewable at version one');
select ok((select status = 'pending_review' and version = 1 from public.listing_revisions where id = 'e1252000-0000-4000-8000-000000000001'), 'decision target is pending at version one');

select is(private.can_access(('e1250000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
  'revision.decide', 'e1252000-0000-4000-8000-000000000001'), allowed,
  'review role matrix: ' || label)
from (values (1,false,'owner with active admin grant'), (2,false,'ordinary other owner'), (3,false,'ordinary student'),
 (4,true,'active independent moderator'), (5,false,'metadata-only moderator without membership'),
 (6,false,'revoked moderator'), (7,true,'second independent moderator'), (8,false,'suspended moderator')) cases(n,allowed,label);

select lives_ok($test$ do $$begin
  perform private.assert_authorized('e1250000-0000-4000-8000-000000000002', 'listing.edit', 'e1251000-0000-4000-8000-000000000002', 1);
  update public.listings set title = 'Accepted Owner B Change' where id = 'e1251000-0000-4000-8000-000000000002';
end$$ $test$, 'owner mutation positive control uses the guard and write in one transaction');
select ok((select title = 'Accepted Owner B Change' and version = 2 from public.listings where id = 'e1251000-0000-4000-8000-000000000002'), 'authorized owner mutation actually changed the fixture');
select throws_ok($test$ do $$begin
  perform private.assert_authorized('e1250000-0000-4000-8000-000000000001', 'listing.edit', 'e1251000-0000-4000-8000-000000000002', 2);
  update public.listings set title = 'Forbidden Cross Owner Change' where id = 'e1251000-0000-4000-8000-000000000002';
end$$ $test$, '42501', 'AUTHORIZATION_DENIED', 'even an admin cannot use another owner mutation authority');
select ok((select title = 'Accepted Owner B Change' and version = 2 from public.listings where id = 'e1251000-0000-4000-8000-000000000002'), 'rejected cross-owner attempt has no write side effect');

set local role authenticated;
set local request.jwt.claim.sub = 'e1250000-0000-4000-8000-000000000001';
select ok(public.is_staff(array['admin']), 'self-review denial is tested with an actually active admin');
select ok(not public.can_access('revision.decide', 'e1252000-0000-4000-8000-000000000001'), 'active owner/admin cannot approve their own listing');
select throws_ok($$select private.grant_staff_membership(auth.uid(),'admin',null,'Synthetic forbidden grant','TEST-SELF')$$,
  '42501', null, 'active admin browser cannot enter the protected operator schema');
select throws_ok($$update public.staff_memberships set role = 'admin' where user_id = auth.uid()$$,
  '42501', null, 'active admin browser cannot edit its grant');
reset role;
select throws_ok($$select private.grant_staff_membership('e1250000-0000-4000-8000-000000000001','admin','e1250000-0000-4000-8000-000000000001','Synthetic self grant','TEST-SELF')$$,
  '42501', 'STAFF_SELF_GRANT_FORBIDDEN', 'operator function rejects self-attributed admin grants');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000001','revision.decide','e1252000-0000-4000-8000-000000000001',1,1)$$,
  '42501', 'AUTHORIZATION_DENIED', 'transaction guard also prevents active admin self-review');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000005','revision.decide','e1252000-0000-4000-8000-000000000001',1,1)$$,
  '42501', 'AUTHORIZATION_DENIED', 'metadata-only reviewer cannot decide a valid pending revision');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000006','revision.decide','e1252000-0000-4000-8000-000000000001',1,1)$$,
  '42501', 'AUTHORIZATION_DENIED', 'revoked reviewer cannot decide a valid pending revision');
select ok(not private.can_access('e1250000-0000-4000-8000-000000000004','revision.decide','e1252000-0000-4000-8000-000000000002'), 'active reviewer cannot decide their submitted revision');
select ok(private.can_access('e1250000-0000-4000-8000-000000000007','revision.decide','e1252000-0000-4000-8000-000000000002'), 'same submitted revision is reviewable by an independent moderator');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000007','revision.decide','e1252000-0000-4000-8000-000000000003',1,1)$$,
  '55000', 'STATE_NOT_ALLOWED', 'already approved revision cannot be decided again');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000007','revision.decide','e1252000-0000-4000-8000-000000000001',2,1)$$,
  '40001', 'VERSION_CONFLICT', 'stale revision token fails for an otherwise eligible moderator');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000007','revision.decide','e1252000-0000-4000-8000-000000000001',1,2)$$,
  '40001', 'VERSION_CONFLICT', 'stale parent token fails for an otherwise eligible moderator');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000007','revision.decide','e1252000-0000-4000-8000-000000000001',1)$$,
  '22023', 'REQUEST_VERSION_REQUIRED', 'a revision decision requires the parent token too');

select lives_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000004','revision.decide','e1252000-0000-4000-8000-000000000001',1,1)$$,
  'same actor/resource/tokens are allowed immediately before revocation');
do $$begin
 perform private.revoke_staff_membership((select id from public.staff_memberships
   where user_id = 'e1250000-0000-4000-8000-000000000004' and active), null, 'Synthetic live revocation', 'TEST-LIVE-REVOKE');
end$$;
select ok((select status = 'pending_review' and version = 1 from public.listing_revisions where id = 'e1252000-0000-4000-8000-000000000001')
  and (select status = 'pending_review' and version = 1 from public.listings where id = 'e1251000-0000-4000-8000-000000000003'), 'revocation did not change review eligibility or either version');
select throws_ok($$select private.assert_authorized('e1250000-0000-4000-8000-000000000004','revision.decide','e1252000-0000-4000-8000-000000000001',1,1)$$,
  '42501', 'AUTHORIZATION_DENIED', 'only the membership changed and the next decision is denied');

select ok(bool_and(coalesce(c.relrowsecurity,false)), 'every protected application table has RLS enabled')
from (values ('profiles'),('staff_memberships'),('listings'),('listing_revisions'),('listing_media'),
  ('enquiries'),('enquiry_replies'),('listing_reports'),('audit_events'),('idempotency_keys'),('rate_limit_buckets')) required(name)
left join pg_class c on c.oid = to_regclass('public.' || required.name);
select ok(not has_schema_privilege('anon','private','USAGE') and not has_schema_privilege('authenticated','private','USAGE')
  and not has_schema_privilege('service_role','private','USAGE'), 'operator and transaction helpers stay outside application role access');
select ok(bool_and(not has_function_privilege('authenticated','public.' || signature,'EXECUTE')
  and not has_function_privilege('anon','public.' || signature,'EXECUTE')), 'all server-only RPC signatures reject client execution')
from unnest(array['create_enquiry(uuid,uuid,text,text,text)','create_listing_report(uuid,uuid,text,text,text,text)',
 'reply_to_enquiry(uuid,uuid,text)','reply_to_enquiry(uuid,uuid,text,bigint)','close_enquiry(uuid,uuid)',
 'close_enquiry(uuid,uuid,bigint)','authorization_context(uuid)','authorized_media_path(uuid,uuid)',
 'consume_rate_limit(text,integer,integer)','run_retention_jobs()']) signatures(signature);
select * from finish();
rollback;
