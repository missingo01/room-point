-- Run with `supabase test db` after the local stack is available.
begin;
select plan(8);

select tests.create_supabase_user('student@example.test', 'student-password-123', '{}') as student_id \gset
select tests.create_supabase_user('owner@example.test', 'owner-password-123', '{"full_name":"Local Owner","role":"owner"}') as owner_id \gset

select tests.authenticate_as('anon');
select is((select count(*) from public.listings where status <> 'published'), 0::bigint, 'anonymous users cannot see unpublished listings');
select ok((select exists(select 1 from public.cities where name = 'Meerut')), 'seeded city is public');

select tests.authenticate_as('student@example.test');
select ok((select auth.uid() = :'student_id'::uuid), 'student identity is active');
select throws_ok($$insert into public.listings(owner_id, slug, category, title, city_id, locality_id, monthly_rent, description) values (auth.uid(), 'blocked', 'pg', 'Blocked listing', (select id from public.cities limit 1), (select id from public.localities limit 1), 5000, 'This must be blocked by RLS')$$, '42501', null, 'student cannot insert an owner listing');

select tests.authenticate_as('owner@example.test');
select ok((select auth.uid() = :'owner_id'::uuid), 'owner identity is active');
select throws_ok($$insert into public.listing_reports(listing_id, reporter_id, category) values (gen_random_uuid(), (select id from auth.users where email = 'owner@example.test'), 'other_concern')$$, '42501', null, 'owner cannot submit a report through direct table access');

select tests.authenticate_as('anon');
select ok((select not exists(select 1 from public.staff_members where user_id = auth.uid())), 'anonymous user is never staff');
select * from finish();
rollback;

