-- Reproduce an older cached enquiry result before the authorization migration.
do $$begin
  if not exists(select 1 from pg_attribute where attrelid = 'public.enquiries'::regclass and attname = 'version') then
    insert into auth.users(id, email, raw_user_meta_data) values
      ('e1249000-0000-4000-8000-000000000001', 'authz-upgrade@example.test', '{"full_name":"Authorization Upgrade"}');
    insert into public.enquiries(id, listing_id, student_id, owner_id, message)
    select 'e1249000-0000-4000-8000-000000000002', id, 'e1249000-0000-4000-8000-000000000001', owner_id,
      'Synthetic historical enquiry for upgrade verification.' from public.listings where slug = 'stage1-synthetic-pg';
    insert into public.idempotency_keys(user_id, scope, key, request_hash, response_status, response_body)
    values ('e1249000-0000-4000-8000-000000000001', 'create_enquiry', 'upgrade-authz-replay', 'synthetic-upgrade-hash', 201,
      '{"id":"e1249000-0000-4000-8000-000000000002","state":"open"}');
  end if;
end$$;
