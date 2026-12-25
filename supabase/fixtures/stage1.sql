-- Explicitly load this file only in local or staging. Production gets migrations only.
do $$
begin

  insert into auth.users (id, aud, role, email, raw_user_meta_data)
  values (
    'e1100000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
    'stage1-owner@example.test', '{"full_name":"Stage 1 Fixture Owner","role":"owner"}'
  )
  on conflict (id) do nothing;

  if not exists (
    select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = 'e1100000-0000-4000-8000-000000000001'
      and u.email = 'stage1-owner@example.test' and p.role = 'owner'
  ) then
    raise exception 'Fixture owner is missing or does not match';
  end if;

  if exists (
    select 1 from public.listings
    where slug in ('stage1-synthetic-pg', 'stage1-synthetic-shop')
      and owner_id <> 'e1100000-0000-4000-8000-000000000001'
  ) then
    raise exception 'A reserved fixture slug belongs to another owner';
  end if;

  insert into public.listings (owner_id, slug, kind, category, title, city_id, locality_id, monthly_rent, description, status)
  select 'e1100000-0000-4000-8000-000000000001'::uuid,
    f.slug, f.kind, f.category, f.title, c.id, l.id, f.rent,
    'Synthetic fixture for Stage 1.1 environment verification.', 'draft'
  from public.cities c join public.localities l on l.city_id = c.id
  cross join (values
    ('stage1-synthetic-pg', 'residential', 'pg', 'Stage 1 Synthetic PG', 5000),
    ('stage1-synthetic-shop', 'shop', 'shop', 'Stage 1 Synthetic Shop', 8500)
  ) as f(slug, kind, category, title, rent)
  where c.name = 'Meerut' and l.name = 'Daurli'
  on conflict (slug) do update set
    kind = excluded.kind, category = excluded.category, title = excluded.title,
    city_id = excluded.city_id, locality_id = excluded.locality_id,
    monthly_rent = excluded.monthly_rent, description = excluded.description,
    status = 'draft', deleted_at = null
  where listings.owner_id = excluded.owner_id;

  if (select count(*) from public.listings
      where owner_id = 'e1100000-0000-4000-8000-000000000001'
        and slug in ('stage1-synthetic-pg', 'stage1-synthetic-shop')
        and status = 'draft' and deleted_at is null) <> 2 then
    raise exception 'Both draft fixtures must be present';
  end if;
end $$;
