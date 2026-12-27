-- Verify listing-media ownership using synthetic object metadata only.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('e1160000-0000-4000-8000-000000000001', 'storage-owner-a@example.test', '{"role":"owner"}'),
  ('e1160000-0000-4000-8000-000000000002', 'storage-owner-b@example.test', '{"role":"owner"}');

insert into storage.objects (bucket_id, name, owner_id) values
  ('listing-media', 'ci-storage/owner-a.jpg', 'e1160000-0000-4000-8000-000000000001'),
  ('listing-media', 'ci-storage/owner-b.jpg', 'e1160000-0000-4000-8000-000000000002');

set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'listing-media' and name like 'ci-storage/%'),
  0::bigint, 'anonymous access cannot see private listing objects');

set local role authenticated;
set local request.jwt.claim.sub = 'e1160000-0000-4000-8000-000000000001';
select is((select count(*) from storage.objects where bucket_id = 'listing-media' and name = 'ci-storage/owner-a.jpg'),
  0::bigint, 'ownership alone cannot expose an unvalidated normalized object');
select is((select count(*) from storage.objects where bucket_id = 'listing-media' and name = 'ci-storage/owner-b.jpg'),
  0::bigint, 'an owner cannot see another owner object');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id)
  values ('listing-media', 'ci-storage/self-upload.jpg', auth.uid()::text)$$,
  '42501', null, 'an owner cannot insert directly into normalized storage');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id)
  values ('listing-media', 'ci-storage/forged-owner.jpg', 'e1160000-0000-4000-8000-000000000002')$$,
  '42501', null, 'an owner cannot insert an object as another owner');

select * from finish();
rollback;
