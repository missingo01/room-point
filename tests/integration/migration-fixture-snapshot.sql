-- Called only on a disposable database after loading the synthetic Stage 1 fixture.
select jsonb_build_object(
  'owner', (
    select jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', p.role, 'name', p.display_name, 'deleted_at', p.deleted_at
    )
    from auth.users u join public.profiles p on p.id = u.id
    where u.id = 'e1100000-0000-4000-8000-000000000001'
  ),
  'enquiry_sources', (
    select jsonb_agg(jsonb_build_object('id',id,'listing_id',listing_id,'student_id',student_id,'owner_id',owner_id,
      'message',message,'state',state,'created_at',created_at,'updated_at',updated_at,'closed_at',closed_at) order by id)
    from public.enquiries where id::text like 'e1719100-%'
  ),
  'reply_sources', (
    select jsonb_agg(to_jsonb(r) order by id) from public.enquiry_replies r where id::text like 'e1719200-%'
  ),
  'enquiry_idempotency', (
    select jsonb_agg(to_jsonb(k) order by id) from public.idempotency_keys k where key='stage71-upgrade-key'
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
