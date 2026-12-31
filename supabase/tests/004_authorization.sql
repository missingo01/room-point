begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();
\ir helpers/domain.inc
insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values
 ('e1240000-0000-4000-8000-000000000001', 'authz-owner-a@example.test', now(), '{"role":"owner"}'),
 ('e1240000-0000-4000-8000-000000000002', 'authz-owner-b@example.test', now(), '{"role":"owner"}'),
 ('e1240000-0000-4000-8000-000000000003', 'authz-student-a@example.test', now(), '{}'),
 ('e1240000-0000-4000-8000-000000000004', 'authz-student-b@example.test', now(), '{}'),
 ('e1240000-0000-4000-8000-000000000005', 'authz-moderator@example.test', now(), '{}');
insert into public.listings(id, owner_id, slug, category, title, city_id, locality_id, monthly_rent, description, status, availability)
select f.id::uuid, f.owner_id::uuid, f.slug, 'pg', 'Synthetic authorization listing', c.id, l.id, 5000,
  'Synthetic listing used only by database authorization tests.', f.status, f.availability
from public.cities c join public.localities l on l.city_id = c.id cross join (values
 ('e1241000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', 'authz-public-a', 'published', 'available_now'),
 ('e1241000-0000-4000-8000-000000000002', 'e1240000-0000-4000-8000-000000000001', 'authz-draft-a', 'draft', 'available_now'),
 ('e1241000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000002', 'authz-draft-b', 'draft', 'available_now'),
 ('e1241000-0000-4000-8000-000000000004', 'e1240000-0000-4000-8000-000000000001', 'authz-pending-a', 'pending_review', 'available_now'),
 ('e1241000-0000-4000-8000-000000000005', 'e1240000-0000-4000-8000-000000000002', 'authz-unavailable', 'published', 'unavailable'),
 ('e1241000-0000-4000-8000-000000000006', 'e1240000-0000-4000-8000-000000000002', 'authz-public-b', 'published', 'available_now')
) f(id, owner_id, slug, status, availability) where c.name = 'Meerut' and l.name = 'Daurli';
insert into public.listing_revisions(id, listing_id, submitted_by, payload, status) values
 ('e1242000-0000-4000-8000-000000000001', 'e1241000-0000-4000-8000-000000000004', 'e1240000-0000-4000-8000-000000000001', '{}', 'pending_review'),
 ('e1242000-0000-4000-8000-000000000002', 'e1241000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000003', '{}', 'pending_review'),
 ('e1242000-0000-4000-8000-000000000003', 'e1241000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', '{}', 'approved'),
 ('e1242000-0000-4000-8000-000000000004', 'e1241000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', '{}', 'pending_review');
insert into public.listing_media(id, listing_id, revision_id, uploaded_by, storage_path, mime_type, byte_size, approved) values
 ('e1244000-0000-4000-8000-000000000001', 'e1241000-0000-4000-8000-000000000001', 'e1242000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000001', 'authz/approved.jpg', 'image/jpeg', 10, true),
 ('e1244000-0000-4000-8000-000000000002', 'e1241000-0000-4000-8000-000000000001', 'e1242000-0000-4000-8000-000000000004', 'e1240000-0000-4000-8000-000000000001', 'authz/pending.jpg', 'image/jpeg', 10, true);
-- Cross-listing media is prevented by the new composite FK (tested in 006).
insert into storage.objects(bucket_id, name, owner_id) values ('listing-media', 'authz/approved.jpg', 'e1240000-0000-4000-8000-000000000001');
-- New enquiries capture an already approved revision at creation time.
select pg_temp.publish_fixture('e1241000-0000-4000-8000-000000000001',null,'e1244000-0000-4000-8000-000000000001');
select pg_temp.publish_fixture(id) from public.listings where slug in ('authz-unavailable','authz-public-b');
insert into public.enquiries(id, listing_id, student_id, owner_id, message, state) values
 ('e1243000-0000-4000-8000-000000000001', 'e1241000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000001', 'Synthetic private message A', 'open'),
 ('e1243000-0000-4000-8000-000000000002', 'e1241000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000004', 'e1240000-0000-4000-8000-000000000001', 'Synthetic private message B', 'closed'),
 ('e1243000-0000-4000-8000-000000000003', 'e1241000-0000-4000-8000-000000000006', 'e1240000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000002', 'Synthetic private message C', 'open');
do $$begin
 perform private.grant_staff_membership('e1240000-0000-4000-8000-000000000001', 'admin', null, 'Synthetic owner conflict test', 'TEST-AUTHZ-OWNER');
 perform private.grant_staff_membership('e1240000-0000-4000-8000-000000000005', 'moderator', null, 'Synthetic reviewer test', 'TEST-AUTHZ-MOD');
end$$;

set constraints all immediate;
set constraints all deferred;
set local role anon;
select is((select count(*) from public.public_listings where slug like 'authz-%'), 2::bigint, 'only published available listings are public');
select ok(not public.can_access('unknown', null), 'unknown actions deny by default');
select ok(not public.can_access('enquiry.read', 'e1243000-0000-4000-8000-000000000001'), 'anonymous private enquiry predicate denies');
reset role;
select ok(private.can_access(null, 'media.read', 'e1244000-0000-4000-8000-000000000001'), 'approved revision media may be public');
select ok(not private.can_access(null, 'media.read', 'e1244000-0000-4000-8000-000000000002'), 'an approved flag cannot expose a pending revision');
select ok(not private.can_access(null, 'media.read', 'e1244000-0000-4000-8000-000000000003'), 'cross-listing revision media fails closed');

set local role authenticated;
set local request.jwt.claim.sub = 'e1240000-0000-4000-8000-000000000003';
select is((select count(*) from public.enquiries where id::text like 'e1243000-%'), 2::bigint, 'student reads only their own enquiries');
select is((select count(*) from public.listing_revisions where id = 'e1242000-0000-4000-8000-000000000002'), 0::bigint, 'forged submitted_by does not confer revision ownership');
select ok(not public.can_access('storage.upload', null), 'student cannot upload as an owner');
select throws_ok($$update public.listings set title = 'Bypass title'$$, '42501', null, 'raw listing writes are unavailable');
select throws_ok($$update public.listing_revisions set status = 'approved'$$, '42501', null, 'raw revision decisions are unavailable');
set local request.jwt.claim.sub = 'e1240000-0000-4000-8000-000000000002';
select is((select count(*) from public.enquiries where id::text like 'e1243000-%'), 1::bigint, 'owner sees only enquiries for their listing');
select ok(public.can_access('listing.edit', 'e1241000-0000-4000-8000-000000000003'), 'owner may edit their own unpublished draft');
select ok(not public.can_access('listing.edit', 'e1241000-0000-4000-8000-000000000002'), 'owner cannot edit another owner draft');
set local request.jwt.claim.sub = 'e1240000-0000-4000-8000-000000000005';
select is((select count(*) from public.enquiries where id::text like 'e1243000-%'), 0::bigint, 'staff receives no automatic private enquiry access');
select ok(public.can_access('revision.decide', 'e1242000-0000-4000-8000-000000000001'), 'active independent moderator may decide pending review');
set local request.jwt.claim.sub = 'e1240000-0000-4000-8000-000000000001';
select ok(not public.can_access('revision.decide', 'e1242000-0000-4000-8000-000000000001'), 'admin cannot review their own listing/revision');
select ok(not public.can_access('listing.edit', 'e1241000-0000-4000-8000-000000000001'), 'published projection cannot be edited in place');
select ok(not public.can_access('storage.delete', (select id from storage.objects where name = 'authz/approved.jpg')),
  'Storage deletion predicate denies tracked approved media');
reset role;

select lives_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000002', 'listing.edit', 'e1241000-0000-4000-8000-000000000003', 1)$$, 'transactional draft authorization accepts current version');
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000002', 'listing.edit', 'e1241000-0000-4000-8000-000000000002', 999)$$, '42501', 'AUTHORIZATION_DENIED', 'ownership is checked before exposing version conflicts');
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000002', 'listing.edit', 'e1241000-0000-4000-8000-000000000003')$$, '22023', 'REQUEST_VERSION_REQUIRED', 'draft mutation guard requires a version');
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000002', 'listing.edit', 'e1241000-0000-4000-8000-000000000003', 2)$$, '40001', 'VERSION_CONFLICT', 'draft stale version fails');
select lives_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000005', 'revision.decide', 'e1242000-0000-4000-8000-000000000001', 1, 1)$$, 'review guard accepts current revision and parent versions');
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000001', 'revision.decide', 'e1242000-0000-4000-8000-000000000001', 1, 1)$$, '42501', 'AUTHORIZATION_DENIED', 'admin self-review is denied inside the transaction');
update public.listings set status = 'draft' where id = 'e1241000-0000-4000-8000-000000000004';
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000005', 'revision.decide', 'e1242000-0000-4000-8000-000000000001', 1, 1)$$, '40001', 'VERSION_CONFLICT', 'changed parent invalidates a queued decision');
select throws_ok($$select private.assert_authorized('e1240000-0000-4000-8000-000000000005', 'revision.decide', 'e1242000-0000-4000-8000-000000000001', 1, 2)$$, '55000', 'STATE_NOT_ALLOWED', 'review rejects a non-reviewable parent state');
select throws_ok($$select public.reply_to_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', 'Unversioned reply')$$, '22023', 'REQUEST_VERSION_REQUIRED', 'legacy reply signature cannot bypass version enforcement');
select throws_ok($$select public.close_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000003')$$, '22023', 'REQUEST_VERSION_REQUIRED', 'legacy close signature cannot bypass version enforcement');
select throws_ok($$select public.reply_to_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000002', 'Forged owner response', 1)$$, '42501', 'AUTHORIZATION_DENIED', 'wrong owner cannot invoke a reply even through the server RPC');
select lives_ok($$select public.reply_to_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', 'Synthetic owner response', 1)$$, 'correct owner response is atomic');
select is((select version from public.enquiries where id = 'e1243000-0000-4000-8000-000000000001'), 2::bigint, 'reply increments enquiry version');
select throws_ok($$select public.close_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000003', 1)$$, '40001', 'VERSION_CONFLICT', 'stale close cannot overwrite the response transition');
select lives_ok($$select public.close_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000003', 2)$$, 'student can close at the current version');
select throws_ok($$select public.reply_to_enquiry('e1243000-0000-4000-8000-000000000001', 'e1240000-0000-4000-8000-000000000001', 'Reply after close', 3)$$, '55000', 'STATE_NOT_ALLOWED', 'closed enquiries cannot receive replies');

update public.profiles set status = 'suspended' where id = 'e1240000-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claim.sub = 'e1240000-0000-4000-8000-000000000003';
select is((select count(*) from public.enquiries where id::text like 'e1243000-%'), 0::bigint, 'suspension removes private direct reads');
reset role;
select throws_ok($$select public.close_enquiry('e1243000-0000-4000-8000-000000000003', 'e1240000-0000-4000-8000-000000000003', 1)$$, '42501', 'AUTHORIZATION_DENIED', 'suspended actor is denied inside the mutation');
update auth.users set banned_until = now() + interval '1 day' where id = 'e1240000-0000-4000-8000-000000000002';
select ok(not private.public_listing('e1241000-0000-4000-8000-000000000006'), 'banned owner cannot retain a public listing projection');
-- Keep the resource eligible so this denial can only be explained by revocation.
update public.listings set status = 'pending_review' where id = 'e1241000-0000-4000-8000-000000000004';
select ok(private.can_access('e1240000-0000-4000-8000-000000000005', 'revision.decide', 'e1242000-0000-4000-8000-000000000001'), 'same reviewable revision is allowed immediately before staff revocation');
do $$begin
 perform private.revoke_staff_membership((select id from public.staff_memberships where user_id = 'e1240000-0000-4000-8000-000000000005' and active), null, 'Synthetic revocation', 'TEST-AUTHZ-REVOKE');
end$$;
select ok(not private.can_access('e1240000-0000-4000-8000-000000000005', 'revision.decide', 'e1242000-0000-4000-8000-000000000001'), 'revoked staff cannot decide');
select ok(not has_function_privilege('authenticated', 'public.authorization_context(uuid)', 'EXECUTE'), 'browser cannot resolve a forged actor context');
select ok(not has_function_privilege('authenticated', 'public.reply_to_enquiry(uuid,uuid,text,bigint)', 'EXECUTE'), 'browser cannot supply a forged RPC actor');
select ok(not has_table_privilege('service_role', 'public.enquiries', 'UPDATE'), 'Edge cannot bypass transactional guards with raw writes');
select ok(not has_table_privilege('authenticated', 'public.listing_revisions', 'UPDATE'), 'staff browser has no direct moderation write path');
select * from finish();
rollback;
