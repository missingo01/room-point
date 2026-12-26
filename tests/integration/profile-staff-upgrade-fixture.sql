-- Only a disposable pre-Stage-2.3 physical staff table receives this fixture.
do $$begin
  if exists (select 1 from pg_class where oid = to_regclass('public.staff_members') and relkind = 'r') then
    insert into auth.users(id, email, raw_user_meta_data) values
      ('e1239000-0000-4000-8000-000000000001', 'legacy-staff@example.test', '{"full_name":"Legacy Staff","role":"student"}'),
      ('e1239000-0000-4000-8000-000000000002', 'missing-profile@example.test', '{"full_name":"Missing Profile","role":"owner"}');
    delete from public.profiles where id = 'e1239000-0000-4000-8000-000000000002';
    insert into public.staff_members(user_id, role, active, created_at, created_by)
    values ('e1239000-0000-4000-8000-000000000001', 'moderator', true, now() - interval '1 day',
      'e1100000-0000-4000-8000-000000000001');
  end if;
end$$;
