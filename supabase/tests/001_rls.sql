-- Run with supabase test db on a disposable local stack.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);
\ir helpers/domain.inc

insert into auth.users (id, email, raw_user_meta_data) values
  ('e1150000-0000-4000-8000-000000000001', 'ci-owner@example.test', '{"role":"owner"}'),
  ('e1150000-0000-4000-8000-000000000002', 'ci-student@example.test', '{"role":"student"}');

insert into public.listings (owner_id, slug, category, title, city_id, locality_id, monthly_rent, description, status)
select 'e1150000-0000-4000-8000-000000000001', f.slug, 'pg', 'Synthetic CI listing', c.id, l.id, 5000,
  'This fixture exists solely for access policy tests.', f.status
from public.cities c join public.localities l on l.city_id = c.id
cross join (values ('ci-rls-public', 'published'), ('ci-rls-draft', 'draft')) as f(slug, status)
where c.name = 'Meerut' and l.name = 'Daurli';

select pg_temp.publish_fixture(id) from public.listings where slug = 'ci-rls-public';
set constraints all immediate;
set constraints all deferred;
set local role anon;
select is((select count(*) from public.public_listings where slug in ('ci-rls-public', 'ci-rls-draft')), 1::bigint,
  'anonymous access includes the published fixture and excludes the draft');
select is((select count(*) from public.public_listings where slug = 'ci-rls-draft'), 0::bigint,
  'anonymous access cannot read a draft by slug');
select ok(not has_function_privilege(current_user, 'public.run_retention_jobs()', 'EXECUTE'),
  'anonymous access cannot invoke retention');

set local role authenticated;
set local request.jwt.claim.sub = 'e1150000-0000-4000-8000-000000000002';
select is((select count(*) from public.profiles where id in (
  'e1150000-0000-4000-8000-000000000001', 'e1150000-0000-4000-8000-000000000002'
)), 1::bigint, 'student access sees only the student profile');
select is((select count(*) from public.listings where slug = 'ci-rls-draft'), 0::bigint,
  'student access cannot read an owner draft');
select throws_ok(
  $$update public.profiles set role = 'owner' where id = auth.uid()$$,
  '42501', null, 'a student cannot change their own profile role');

set local request.jwt.claim.sub = 'e1150000-0000-4000-8000-000000000001';
select is((select count(*) from public.listings where slug = 'ci-rls-draft'), 1::bigint,
  'owner access can read its own draft');
select is((select count(*) from public.profiles where id = 'e1150000-0000-4000-8000-000000000002'), 0::bigint,
  'owner access cannot read the student profile');
select ok(not public.is_staff(), 'an ordinary owner cannot assume a staff role');

select * from finish();
rollback;
