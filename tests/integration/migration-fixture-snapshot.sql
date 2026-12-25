-- Called only on a disposable database after loading the synthetic Stage 1 fixture.
select jsonb_build_object(
  'owner', (
    select jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', p.role, 'name', p.display_name, 'deleted_at', p.deleted_at
    )
    from auth.users u join public.profiles p on p.id = u.id
    where u.id = 'e1100000-0000-4000-8000-000000000001'
  ),
  'listings', (
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'owner_id', l.owner_id, 'slug', l.slug, 'category', l.category, 'kind', l.kind,
      'title', l.title, 'description', l.description, 'rent', l.monthly_rent,
      'city_id', l.city_id, 'locality_id', l.locality_id, 'status', l.status, 'deleted_at', l.deleted_at
    ) order by l.slug)
    from public.listings l
    where l.owner_id = 'e1100000-0000-4000-8000-000000000001'
      and l.slug in ('stage1-synthetic-pg', 'stage1-synthetic-shop')
  )
)::text;
