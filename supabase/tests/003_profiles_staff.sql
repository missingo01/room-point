begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values
 ('e1230000-0000-4000-8000-000000000001', 'records-owner@example.test', now(), '{"full_name":"Record Owner","role":"owner"}'),
 ('e1230000-0000-4000-8000-000000000002', 'records-student@example.test', now(), '{"full_name":"Record Student","account_type":"student"}'),
 ('e1230000-0000-4000-8000-000000000003', 'records-admin@example.test', now(), '{"full_name":"Record Admin","role":"admin","staff_role":"admin"}'),
 ('e1230000-0000-4000-8000-000000000004', 'records-moderator@example.test', now(), '{"full_name":"Record Moderator"}'),
 ('e1230000-0000-4000-8000-000000000005', 'a@example.test', now(), '{"full_name":" "}'),
 ('e1230000-0000-4000-8000-000000000006', 'records-unconfirmed@example.test', null, '{}');

select is((select count(*) from public.profiles where id::text like 'e1230000-%'), 6::bigint, 'Auth insertion creates exactly one linked profile');
select is((select account_type from public.profiles where id = 'e1230000-0000-4000-8000-000000000001'), 'owner', 'legacy owner selection is preserved');
select is((select account_type from public.profiles where id = 'e1230000-0000-4000-8000-000000000003'), 'student', 'staff metadata cannot become a profile account type');
select is((select display_name from public.profiles where id = 'e1230000-0000-4000-8000-000000000005'), 'Room Point user', 'blank or too-short names get a valid fallback');
select ok((select bool_and(status = 'active' and created_at is not null and updated_at is not null) from public.profiles where id::text like 'e1230000-%'), 'profiles have status and server timestamps');
select is((select count(*) from public.staff_memberships where user_id::text like 'e1230000-%'), 0::bigint, 'registration never provisions staff');
update auth.users set raw_user_meta_data = '{"role":"owner","staff_role":"admin"}' where id = 'e1230000-0000-4000-8000-000000000002';
select is((select account_type from public.profiles where id = 'e1230000-0000-4000-8000-000000000002'), 'student', 'later metadata edits cannot change account type');

set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anonymous profile reads are denied');
select throws_ok('select * from public.staff_memberships', '42501', null, 'anonymous membership reads are denied');
select throws_ok('select * from public.staff_members', '42501', null, 'legacy view does not expose memberships anonymously');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = 'e1230000-0000-4000-8000-000000000002';
select is((select count(*) from public.profiles where id::text like 'e1230000-%'), 1::bigint, 'ordinary account sees only its profile');
select lives_ok($$update public.profiles set display_name = 'Updated Student', city = 'Meerut' where id = auth.uid()$$, 'self display-name and city updates work');
select is((select display_name from public.profiles where id = auth.uid()), 'Updated Student', 'display change persisted');
select throws_ok($$update public.profiles set role = 'owner' where id = auth.uid()$$, '42501', null, 'account type backing field is client immutable');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '42501', null, 'account status is client immutable');
select throws_ok($$update public.profiles set deleted_at = now() where id = auth.uid()$$, '42501', null, 'deletion state is client immutable');
select throws_ok($$update public.profiles set created_at = now() where id = auth.uid()$$, '42501', null, 'creation timestamp is client immutable');
select throws_ok($$update public.profiles set updated_at = now() where id = auth.uid()$$, '42501', null, 'update timestamp is server controlled');
with changed as (update public.profiles set display_name = 'Hijacked Owner' where id = 'e1230000-0000-4000-8000-000000000001' returning id)
select is((select count(*) from changed), 0::bigint, 'another profile cannot be changed');
select throws_ok($$insert into public.staff_memberships(user_id, role, reason, operator_reference) values (auth.uid(), 'admin', 'Forged grant', 'FORGED-1')$$, '42501', null, 'a browser cannot insert its own staff grant');
select throws_ok($$select private.grant_staff_membership(auth.uid(), 'admin', null, 'Forged grant', 'FORGED-1')$$, '42501', null, 'operator grant function is inaccessible to browsers');
select throws_ok('delete from public.profiles where id = auth.uid()', '42501', null, 'a browser cannot directly delete the identity-linked profile');
reset role;

do $$begin
  perform private.grant_staff_membership('e1230000-0000-4000-8000-000000000003', 'admin', null, 'Synthetic admin bootstrap', 'TEST-ADMIN');
  perform private.grant_staff_membership('e1230000-0000-4000-8000-000000000004', 'moderator', 'e1230000-0000-4000-8000-000000000003', 'Synthetic moderation assignment', 'TEST-MOD');
end$$;
select ok((select active and granted_by = 'e1230000-0000-4000-8000-000000000003' and granted_at is not null and revoked_at is null and reason = 'Synthetic moderation assignment' and operator_reference = 'TEST-MOD' from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004'), 'membership records contain grant attribution and reason');
select throws_ok($$select private.grant_staff_membership('e1230000-0000-4000-8000-000000000004', 'admin', null, 'Duplicate active grant', 'TEST-DUP')$$, '23505', null, 'only one active membership per identity is allowed');
select throws_ok($$select private.grant_staff_membership('e1230000-0000-4000-8000-000000000001', 'admin', 'e1230000-0000-4000-8000-000000000001', 'Self granted admin', 'TEST-SELF')$$, '42501', 'STAFF_SELF_GRANT_FORBIDDEN', 'self-attributed grants are rejected');
select throws_ok($$select private.grant_staff_membership('e1230000-0000-4000-8000-000000000006', 'admin', null, 'Unconfirmed target', 'TEST-UNCONFIRMED')$$, '22023', 'STAFF_TARGET_NOT_ELIGIBLE', 'unconfirmed identities cannot become staff');
select throws_ok($$select private.grant_staff_membership('e1230000-0000-4000-8000-000000000001', 'superadmin', null, 'Invalid staff role', 'TEST-ROLE')$$, '22023', 'STAFF_GRANT_INVALID', 'only moderator and admin grants are allowed');

set local role authenticated;
set local request.jwt.claim.sub = 'e1230000-0000-4000-8000-000000000004';
select ok(public.is_staff(), 'active moderator is recognized from the database');
select ok(not public.is_staff(array['admin']), 'moderator is not an admin');
select is((select count(*) from public.staff_memberships), 0::bigint, 'moderator cannot browse internal staff grant history');
set local request.jwt.claim.sub = 'e1230000-0000-4000-8000-000000000003';
select ok(public.is_staff(array['admin']), 'operator-provisioned admin is recognized');
select is((select count(*) from public.staff_memberships where user_id::text like 'e1230000-%'), 2::bigint, 'active admin may review membership history');
select is((select count(*) from public.staff_members where user_id::text like 'e1230000-%'), 2::bigint, 'legacy read view preserves RLS and API compatibility');
select throws_ok($$update public.staff_memberships set role = 'admin'$$, '42501', null, 'admin browser cannot write staff memberships');
select throws_ok($$select private.grant_staff_membership(auth.uid(), 'admin', null, 'Forged admin request', 'FORGED-ADMIN')$$, '42501', null, 'even an admin browser cannot invoke operator grant');
reset role;

update public.profiles set status = 'suspended' where id = 'e1230000-0000-4000-8000-000000000004';
set local role authenticated;
set local request.jwt.claim.sub = 'e1230000-0000-4000-8000-000000000004';
select ok(not public.is_staff(), 'suspended profiles lose staff access');
with changed as (update public.profiles set display_name = 'Suspended edit' where id = auth.uid() returning id)
select is((select count(*) from changed), 0::bigint, 'suspended profiles cannot edit themselves');
reset role;
update public.profiles set status = 'active' where id = 'e1230000-0000-4000-8000-000000000004';
update auth.users set banned_until = now() + interval '1 day' where id = 'e1230000-0000-4000-8000-000000000004';
set local role authenticated;
select ok(not public.is_staff(), 'provider bans also disable staff predicates');
reset role;
update auth.users set banned_until = null where id = 'e1230000-0000-4000-8000-000000000004';
do $$declare membership_id uuid; begin
  select id into membership_id from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004' and active;
  perform private.revoke_staff_membership(membership_id, 'e1230000-0000-4000-8000-000000000003', 'Synthetic assignment ended', 'TEST-REVOKE');
  perform private.revoke_staff_membership(membership_id, 'e1230000-0000-4000-8000-000000000003', 'Repeat revocation request', 'TEST-REPEAT');
end$$;
select ok((select not active and revoked_at >= granted_at and revoked_by = 'e1230000-0000-4000-8000-000000000003' and revocation_reason = 'Synthetic assignment ended' and revocation_reference = 'TEST-REVOKE' from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004'), 'revocation preserves grant history and records attribution');
select is((select count(*) from public.audit_events where action = 'staff_membership.revoked' and metadata->>'user_id' = 'e1230000-0000-4000-8000-000000000004'), 1::bigint, 'repeat revocation is idempotent and does not duplicate the audit');
set local role authenticated;
select ok(not public.is_staff(), 'revoked memberships lose access immediately in database checks');
reset role;
do $$begin
  perform private.grant_staff_membership('e1230000-0000-4000-8000-000000000004', 'moderator', null, 'New reviewed assignment', 'TEST-REGRANT');
end$$;
select is((select count(*) from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004'), 2::bigint, 'a new grant creates a new history row');
select is((select count(*) from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004' and active), 1::bigint, 'exactly one regrant is active');
select ok(not has_schema_privilege('service_role', 'private', 'USAGE'), 'Edge service credentials cannot access operator functions');
select ok(not has_table_privilege('service_role', 'public.staff_memberships', 'INSERT'), 'Edge service credentials cannot provision staff directly');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'UPDATE'), 'profile updates are restricted by column grants');
delete from auth.users where id = 'e1230000-0000-4000-8000-000000000004';
select is((select count(*) from public.profiles where id = 'e1230000-0000-4000-8000-000000000004'), 0::bigint, 'provider deletion cascades to the profile');
select is((select count(*) from public.staff_memberships where user_id = 'e1230000-0000-4000-8000-000000000004'), 0::bigint, 'provider deletion removes the identity-linked membership rows');
select * from finish();
rollback;
