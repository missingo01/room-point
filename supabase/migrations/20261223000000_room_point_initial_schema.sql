create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 80),
  role text not null default 'student' check (role in ('student', 'owner')),
  city text not null default 'Meerut',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('moderator', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  state text not null,
  country text not null default 'India',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.localities (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities(id) on delete cascade,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(city_id, name)
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  kind text not null default 'residential' check (kind in ('residential', 'shop')),
  category text not null check (category in ('pg', 'private_room', 'whole_apartment', 'shop')),
  title text not null check (char_length(trim(title)) between 5 and 120),
  city_id uuid not null references public.cities(id),
  locality_id uuid not null references public.localities(id),
  broad_landmark text check (broad_landmark is null or char_length(broad_landmark) <= 160),
  monthly_rent integer not null check (monthly_rent between 1 and 10000000),
  security_deposit integer not null default 0 check (security_deposit between 0 and 10000000),
  occupancy text check (occupancy is null or char_length(occupancy) <= 120),
  bedrooms text check (bedrooms is null or char_length(bedrooms) <= 120),
  meals text check (meals is null or char_length(meals) <= 120),
  furnishing text check (furnishing is null or char_length(furnishing) <= 120),
  amenities text[] not null default '{}',
  house_rules text[] not null default '{}',
  availability text not null default 'available_now' check (availability in ('available_now', 'available_from', 'unavailable')),
  available_from date,
  description text not null check (char_length(trim(description)) between 20 and 3000),
  shop_category text check (shop_category is null or char_length(shop_category) <= 120),
  business_hours text check (business_hours is null or char_length(business_hours) <= 500),
  status text not null default 'draft' check (status in ('draft', 'pending_review', 'published', 'rejected', 'paused', 'unavailable', 'hidden')),
  rejection_reason text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'shop' and category = 'shop') or (kind = 'residential' and category <> 'shop')),
  check (available_from is null or availability = 'available_from')
);

create index if not exists listings_public_idx on public.listings(status, city_id, locality_id, updated_at desc, id desc);
create index if not exists listings_owner_idx on public.listings(owner_id, updated_at desc);
create unique index if not exists listings_owner_slug_idx on public.listings(owner_id, slug) where deleted_at is null;

create table if not exists public.listing_revisions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  submitted_by uuid not null references auth.users(id) on delete restrict,
  payload jsonb not null,
  status text not null default 'pending_review' check (status in ('pending_review', 'approved', 'rejected')),
  review_reason text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists listing_revisions_queue_idx on public.listing_revisions(status, created_at desc);

create table if not exists public.listing_media (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  revision_id uuid references public.listing_revisions(id) on delete set null,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 5242880),
  sort_order smallint not null default 0 check (sort_order between 0 and 4),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists listing_media_listing_idx on public.listing_media(listing_id, approved, sort_order);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  student_id uuid not null references auth.users(id) on delete restrict,
  owner_id uuid not null references auth.users(id) on delete restrict,
  message text check (message is null or char_length(trim(message)) between 1 and 1200),
  state text not null default 'open' check (state in ('open', 'replied', 'closed')),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists one_open_enquiry_per_student_listing
  on public.enquiries(listing_id, student_id) where state in ('open', 'replied');
create index if not exists enquiries_student_idx on public.enquiries(student_id, created_at desc, id desc);
create index if not exists enquiries_owner_idx on public.enquiries(owner_id, created_at desc, id desc);

create table if not exists public.enquiry_replies (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null unique references public.enquiries(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete restrict,
  message text check (message is null or char_length(trim(message)) between 1 and 1200),
  created_at timestamptz not null default now()
);

create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  reporter_id uuid not null references auth.users(id) on delete restrict,
  category text not null check (category in ('misleading_description', 'incorrect_rent_or_deposit', 'incorrect_availability', 'misleading_photographs', 'unsafe_or_discriminatory_rules', 'duplicate_listing', 'other_concern')),
  explanation text check (explanation is null or char_length(explanation) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_reason text,
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists one_open_report_per_student_listing
  on public.listing_reports(listing_id, reporter_id) where status = 'open';
create index if not exists listing_reports_queue_idx on public.listing_reports(status, created_at desc);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  request_id uuid,
  reason text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists audit_events_target_idx on public.audit_events(target_type, target_id, created_at desc);
create index if not exists audit_events_created_idx on public.audit_events(created_at desc);

create table if not exists public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null,
  key text not null check (char_length(key) between 8 and 160),
  request_hash text not null,
  response_status smallint,
  response_body jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  unique(user_id, scope, key)
);

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at before update on public.listings for each row execute function public.set_updated_at();
drop trigger if exists enquiries_set_updated_at on public.enquiries;
create trigger enquiries_set_updated_at before update on public.enquiries for each row execute function public.set_updated_at();
drop trigger if exists listing_reports_set_updated_at on public.listing_reports;
create trigger listing_reports_set_updated_at before update on public.listing_reports for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name, role)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Room Point user'), 80),
          case when new.raw_user_meta_data->>'role' = 'owner' then 'owner' else 'student' end)
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.prevent_profile_role_change() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_staff(array['admin']) then
    raise exception using errcode = '42501', message = 'PROFILE_ROLE_CHANGE_FORBIDDEN';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change before update on public.profiles for each row execute function public.prevent_profile_role_change();

create or replace function public.is_staff(required_roles text[] default array['moderator', 'admin']) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff_members
    where user_id = auth.uid() and active = true and role = any(required_roles)
  );
$$;

create or replace function public.is_listing_owner(target_listing uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.listings where id = target_listing and owner_id = auth.uid() and deleted_at is null);
$$;

create or replace function public.consume_rate_limit(p_bucket_key text, p_limit integer, p_window_seconds integer)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql security definer set search_path = public as $$
declare
  current_window timestamptz;
  current_count integer;
begin
  select window_started_at, request_count into current_window, current_count
  from public.rate_limit_buckets where bucket_key = p_bucket_key for update;
  if current_window is null or now() >= current_window + make_interval(secs => p_window_seconds) then
    insert into public.rate_limit_buckets(bucket_key, window_started_at, request_count)
    values (p_bucket_key, now(), 1)
    on conflict (bucket_key) do update set window_started_at = excluded.window_started_at, request_count = 1, updated_at = now();
    return query select true, 0;
    return;
  end if;
  if current_count >= p_limit then
    return query select false, greatest(1, ceil(extract(epoch from (current_window + make_interval(secs => p_window_seconds) - now())))::integer);
    return;
  end if;
  update public.rate_limit_buckets set request_count = request_count + 1, updated_at = now() where bucket_key = p_bucket_key;
  return query select true, 0;
end;
$$;

create or replace function public.create_enquiry(p_listing_id uuid, p_student_id uuid, p_message text, p_idempotency_key text, p_request_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  existing public.idempotency_keys;
  new_id uuid;
  owner uuid;
  body jsonb;
begin
  select * into existing from public.idempotency_keys where user_id = p_student_id and scope = 'create_enquiry' and key = p_idempotency_key;
  if existing.id is not null then
    if existing.request_hash <> p_request_hash then raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_build_object('status', coalesce(existing.response_status, 202), 'replayed', true, 'data', existing.response_body);
  end if;
  insert into public.idempotency_keys(user_id, scope, key, request_hash) values (p_student_id, 'create_enquiry', p_idempotency_key, p_request_hash);
  select owner_id into owner from public.listings where id = p_listing_id and status = 'published' and deleted_at is null;
  if owner is null then raise exception using errcode = 'P0002', message = 'LISTING_NOT_FOUND'; end if;
  if owner = p_student_id then raise exception using errcode = '22023', message = 'OWNER_CANNOT_ENQUIRE'; end if;
  insert into public.enquiries(listing_id, student_id, owner_id, message) values (p_listing_id, p_student_id, owner, trim(p_message)) returning id into new_id;
  body := jsonb_build_object('id', new_id, 'state', 'open');
  update public.idempotency_keys set response_status = 201, response_body = body where user_id = p_student_id and scope = 'create_enquiry' and key = p_idempotency_key;
  return jsonb_build_object('status', 201, 'replayed', false, 'data', body);
exception when unique_violation then
  raise exception using errcode = '23505', message = 'ACTIVE_ENQUIRY_EXISTS';
end;
$$;

create or replace function public.reply_to_enquiry(p_enquiry_id uuid, p_owner_id uuid, p_message text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if not exists(select 1 from public.enquiries where id = p_enquiry_id and owner_id = p_owner_id and state <> 'closed') then
    raise exception using errcode = '42501', message = 'ENQUIRY_NOT_AVAILABLE';
  end if;
  insert into public.enquiry_replies(enquiry_id, owner_id, message) values (p_enquiry_id, p_owner_id, trim(p_message)) returning id into new_id;
  update public.enquiries set state = 'replied' where id = p_enquiry_id;
  return jsonb_build_object('id', new_id, 'state', 'replied');
exception when unique_violation then
  raise exception using errcode = '23505', message = 'OWNER_REPLY_ALREADY_SENT';
end;
$$;

create or replace function public.close_enquiry(p_enquiry_id uuid, p_student_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.enquiries set state = 'closed', closed_at = now() where id = p_enquiry_id and student_id = p_student_id and state <> 'closed';
  if not found then raise exception using errcode = '42501', message = 'ENQUIRY_NOT_AVAILABLE'; end if;
  return jsonb_build_object('id', p_enquiry_id, 'state', 'closed');
end;
$$;

create or replace function public.create_listing_report(p_listing_id uuid, p_reporter_id uuid, p_category text, p_explanation text, p_idempotency_key text, p_request_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare existing public.idempotency_keys; new_id uuid; body jsonb;
begin
  select * into existing from public.idempotency_keys where user_id = p_reporter_id and scope = 'create_listing_report' and key = p_idempotency_key;
  if existing.id is not null then
    if existing.request_hash <> p_request_hash then raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_build_object('status', coalesce(existing.response_status, 202), 'replayed', true, 'data', existing.response_body);
  end if;
  insert into public.idempotency_keys(user_id, scope, key, request_hash) values (p_reporter_id, 'create_listing_report', p_idempotency_key, p_request_hash);
  if not exists(select 1 from public.listings where id = p_listing_id and status = 'published' and deleted_at is null) then raise exception using errcode = 'P0002', message = 'LISTING_NOT_FOUND'; end if;
  insert into public.listing_reports(listing_id, reporter_id, category, explanation) values(p_listing_id, p_reporter_id, p_category, nullif(trim(p_explanation), '')) returning id into new_id;
  body := jsonb_build_object('id', new_id, 'status', 'open');
  update public.idempotency_keys set response_status = 201, response_body = body where user_id = p_reporter_id and scope = 'create_listing_report' and key = p_idempotency_key;
  return jsonb_build_object('status', 201, 'replayed', false, 'data', body);
exception when unique_violation then raise exception using errcode = '23505', message = 'OPEN_REPORT_EXISTS';
end;
$$;

create or replace function public.run_retention_jobs()
returns jsonb language plpgsql security definer set search_path = public as $$
declare removed_enquiries integer; removed_reports integer; removed_audit integer; removed_keys integer;
begin
  delete from public.enquiries where state = 'closed' and closed_at < now() - interval '12 months';
  get diagnostics removed_enquiries = row_count;
  delete from public.listing_reports where status <> 'open' and resolved_at < now() - interval '24 months';
  get diagnostics removed_reports = row_count;
  delete from public.audit_events where created_at < now() - interval '24 months';
  get diagnostics removed_audit = row_count;
  delete from public.idempotency_keys where expires_at < now();
  get diagnostics removed_keys = row_count;
  delete from public.rate_limit_buckets where updated_at < now() - interval '2 hours';
  return jsonb_build_object('enquiries', removed_enquiries, 'reports', removed_reports, 'audit_events', removed_audit, 'idempotency_keys', removed_keys);
end;
$$;

alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.cities enable row level security;
alter table public.localities enable row level security;
alter table public.listings enable row level security;
alter table public.listing_revisions enable row level security;
alter table public.listing_media enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_replies enable row level security;
alter table public.listing_reports enable row level security;
alter table public.audit_events enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.rate_limit_buckets enable row level security;

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists staff_members_staff_select on public.staff_members;
create policy staff_members_staff_select on public.staff_members for select to authenticated using (public.is_staff(array['admin']));
drop policy if exists cities_public_select on public.cities;
create policy cities_public_select on public.cities for select to anon, authenticated using (active = true);
drop policy if exists localities_public_select on public.localities;
create policy localities_public_select on public.localities for select to anon, authenticated using (active = true);
drop policy if exists listings_public_select on public.listings;
create policy listings_public_select on public.listings for select to anon, authenticated using (status = 'published' and deleted_at is null);
drop policy if exists listings_owner_select on public.listings;
create policy listings_owner_select on public.listings for select to authenticated using (owner_id = auth.uid() or public.is_staff());
drop policy if exists listings_owner_write on public.listings;
drop policy if exists listings_owner_insert on public.listings;
create policy listings_owner_insert on public.listings for insert to authenticated with check (owner_id = auth.uid() and status = 'draft');
drop policy if exists listings_owner_update on public.listings;
create policy listings_owner_update on public.listings for update to authenticated using (owner_id = auth.uid() or public.is_staff()) with check ((owner_id = auth.uid() and status in ('draft', 'pending_review', 'rejected', 'paused', 'unavailable')) or public.is_staff());
drop policy if exists listings_owner_delete on public.listings;
create policy listings_owner_delete on public.listings for delete to authenticated using (owner_id = auth.uid() or public.is_staff());
drop policy if exists revisions_owner_staff on public.listing_revisions;
create policy revisions_owner_staff on public.listing_revisions for select to authenticated using (submitted_by = auth.uid() or public.is_staff());
drop policy if exists revisions_owner_insert on public.listing_revisions;
create policy revisions_owner_insert on public.listing_revisions for insert to authenticated with check (submitted_by = auth.uid() and status = 'pending_review' and exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
drop policy if exists revisions_staff_update on public.listing_revisions;
create policy revisions_staff_update on public.listing_revisions for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists media_owner_staff on public.listing_media;
create policy media_owner_staff on public.listing_media for select to authenticated using (uploaded_by = auth.uid() or public.is_staff());
drop policy if exists media_owner_insert on public.listing_media;
create policy media_owner_insert on public.listing_media for insert to authenticated with check (uploaded_by = auth.uid() and approved = false and exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
drop policy if exists media_owner_delete on public.listing_media;
create policy media_owner_delete on public.listing_media for delete to authenticated using (uploaded_by = auth.uid() or public.is_staff());
drop policy if exists enquiries_student_owner_select on public.enquiries;
create policy enquiries_student_owner_select on public.enquiries for select to authenticated using (student_id = auth.uid() or owner_id = auth.uid() or public.is_staff());
drop policy if exists enquiry_replies_participant_select on public.enquiry_replies;
create policy enquiry_replies_participant_select on public.enquiry_replies for select to authenticated using (owner_id = auth.uid() or exists(select 1 from public.enquiries e where e.id = enquiry_id and e.student_id = auth.uid()) or public.is_staff());
drop policy if exists reports_reporter_staff_select on public.listing_reports;
create policy reports_reporter_staff_select on public.listing_reports for select to authenticated using (reporter_id = auth.uid() or public.is_staff());
drop policy if exists reports_reporter_insert on public.listing_reports;
create policy reports_reporter_insert on public.listing_reports for insert to authenticated with check (reporter_id = auth.uid() and exists(select 1 from public.listings l where l.id = listing_id and l.status = 'published' and l.deleted_at is null));
drop policy if exists reports_staff_update on public.listing_reports;
create policy reports_staff_update on public.listing_reports for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists audit_staff_select on public.audit_events;
create policy audit_staff_select on public.audit_events for select to authenticated using (public.is_staff());

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('listing-media', 'listing-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists listing_media_owner_insert on storage.objects;
create policy listing_media_owner_insert on storage.objects for insert to authenticated with check (bucket_id = 'listing-media' and owner_id = auth.uid()::text);
drop policy if exists listing_media_owner_read on storage.objects;
create policy listing_media_owner_read on storage.objects for select to authenticated using (bucket_id = 'listing-media' and (owner_id = auth.uid()::text or public.is_staff()));
drop policy if exists listing_media_owner_delete on storage.objects;
create policy listing_media_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'listing-media' and (owner_id = auth.uid()::text or public.is_staff()));

grant usage on schema public to anon, authenticated;
grant select on public.cities, public.localities, public.listings to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.enquiries, public.enquiry_replies, public.listing_reports to authenticated;
revoke execute on function public.consume_rate_limit(text, integer, integer) from anon, authenticated;
revoke execute on function public.create_enquiry(uuid, uuid, text, text, text) from anon, authenticated;
revoke execute on function public.reply_to_enquiry(uuid, uuid, text) from anon, authenticated;
revoke execute on function public.close_enquiry(uuid, uuid) from anon, authenticated;
revoke execute on function public.create_listing_report(uuid, uuid, text, text, text, text) from anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
grant execute on function public.create_enquiry(uuid, uuid, text, text, text) to service_role;
grant execute on function public.reply_to_enquiry(uuid, uuid, text) to service_role;
grant execute on function public.close_enquiry(uuid, uuid) to service_role;
grant execute on function public.create_listing_report(uuid, uuid, text, text, text, text) to service_role;
revoke execute on function public.run_retention_jobs() from public;
grant execute on function public.run_retention_jobs() to service_role;

insert into public.cities(name, state) values ('Meerut', 'Uttar Pradesh') on conflict (name) do nothing;
insert into public.localities(city_id, name)
select c.id, value from public.cities c, unnest(array['Shastri Nagar', 'Pallavpuram', 'Modipuram', 'Daurli']) as value
where c.name = 'Meerut'
on conflict (city_id, name) do nothing;

