-- Phase 3: immutable submitted snapshots and an explicit approved projection.
-- Legacy revisions remain schema 0: migration never invents owner attestation,
-- image processing evidence or a moderator decision.
alter table public.cities add column normalized_name text generated always as
  (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) stored;
alter table public.localities add column normalized_name text generated always as
  (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) stored;
create unique index cities_normalized_name_idx on public.cities(normalized_name);
create unique index localities_normalized_name_idx on public.localities(city_id, normalized_name);
alter table public.localities add constraint localities_city_identity unique(id, city_id);
-- Keep historical invalid location pairs private rather than inventing a location.
update public.listings l set status = 'hidden' where not exists
  (select 1 from public.localities x where x.id = l.locality_id and x.city_id = l.city_id);
alter table public.listings add constraint listings_locality_city_fk
  foreign key(locality_id, city_id) references public.localities(id, city_id) not valid;

alter table public.staff_memberships add column status text generated always as
  (case when active and revoked_at is null then 'active' else 'revoked' end) stored;
alter table public.listings drop constraint listings_status_check;
alter table public.listings add constraint listings_status_check check
  (status in ('draft','pending_review','published','rejected','paused','unavailable','hidden','archived'));
alter table public.listings add column published_revision_id uuid,
  add column paused_at timestamptz, add column hidden_at timestamptz,
  add column archived_at timestamptz, add column public_updated_at timestamptz;
update public.listings set status = 'hidden', hidden_at = now() where status = 'published';
comment on column public.listings.published_revision_id is
  'Only a reviewed schema-1 snapshot can become public. Legacy publication requires a new review.';

alter table public.listing_revisions add column revision_number integer,
  add column schema_version smallint not null default 0 check(schema_version in (0,1)),
  add column attested_at timestamptz, add column submitted_at timestamptz,
  add column approved_at timestamptz, add column rejected_at timestamptz;
with numbered as (select id, row_number() over(partition by listing_id order by created_at,id) n
  from public.listing_revisions)
update public.listing_revisions r set revision_number = n.n from numbered n where n.id = r.id;
alter table public.listing_revisions alter column revision_number set not null;
alter table public.listing_revisions add constraint revisions_number_positive check(revision_number > 0),
  add constraint revisions_number_unique unique(listing_id, revision_number),
  add constraint revisions_listing_identity unique(id, listing_id);
alter table public.listing_revisions drop constraint listing_revisions_status_check;
alter table public.listing_revisions add constraint listing_revisions_status_check
  check(status in ('draft','pending_review','approved','rejected'));
alter table public.listings add constraint listings_published_revision_fk
  foreign key(published_revision_id,id) references public.listing_revisions(id,listing_id)
  deferrable initially deferred;
create unique index revisions_one_pending_idx on public.listing_revisions(listing_id)
  where schema_version = 1 and status = 'pending_review';
create unique index revisions_one_draft_idx on public.listing_revisions(listing_id)
  where schema_version = 1 and status = 'draft';

alter table public.listing_media add column processing_state text not null default 'pending'
  check(processing_state in ('pending','ready','failed')),
  add column moderation_state text not null default 'pending'
    check(moderation_state in ('pending','approved','rejected')),
  add column width integer check(width between 320 and 12000),
  add column height integer check(height between 240 and 12000),
  add column checksum text check(checksum ~ '^[0-9a-f]{64}$');
alter table public.listing_media add constraint media_ready_evidence check
  (processing_state <> 'ready' or (width is not null and height is not null and checksum is not null));
-- Historical cross-linked records are retained as private evidence. New records
-- must attach to a revision of the same listing; NOT VALID still checks new writes.
alter table public.listing_media add constraint media_revision_listing_fk
  foreign key(revision_id, listing_id) references public.listing_revisions(id,listing_id) not valid;
create unique index media_revision_sort_idx on public.listing_media(revision_id,sort_order)
  where deleted_at is null and revision_id is not null;

create function private.valid_listing_snapshot(p jsonb) returns boolean
language plpgsql stable set search_path = '' as $$
declare k text; v text;
begin
  if jsonb_typeof(p) <> 'object' or p is null then return false; end if;
  for k in select jsonb_object_keys(p) loop
    if not k = any(array['title','description','kind','category','city_id','locality_id',
      'monthly_rent','security_deposit','occupancy','bedrooms','meals','furnishing',
      'amenities','house_rules','availability','available_from','shop_category','business_hours',
      'authorization_attested']) then return false; end if;
  end loop;
  if not p ?& array['title','description','kind','category','city_id','locality_id',
    'monthly_rent','security_deposit','amenities','house_rules','availability','authorization_attested']
    or p->'authorization_attested' <> 'true'::jsonb then return false; end if;
  foreach k in array array['title','description','kind','category','city_id','locality_id','availability'] loop
    if jsonb_typeof(p->k) <> 'string' then return false; end if;
  end loop;
  if char_length(btrim(p->>'title')) not between 5 and 120
    or char_length(btrim(p->>'description')) not between 20 and 3000
    or p->>'category' not in ('pg','private_room','whole_apartment','shop')
    or p->>'kind' <> (case when p->>'category' = 'shop' then 'shop' else 'residential' end)
    or p->>'availability' not in ('available_now','available_from','unavailable') then return false; end if;
  if (p->>'city_id')::uuid is null or (p->>'locality_id')::uuid is null then return false; end if;
  foreach k in array array['monthly_rent','security_deposit'] loop
    if jsonb_typeof(p->k) <> 'number' or (p->>k) !~ '^[0-9]+$'
      or (p->>k)::numeric > 10000000 then return false; end if;
  end loop;
  if (p->>'monthly_rent')::integer < 1 then return false; end if;
  foreach k in array array['occupancy','bedrooms','meals','furnishing','shop_category','business_hours'] loop
    if p ? k and p->k <> 'null'::jsonb and (jsonb_typeof(p->k) <> 'string'
      or char_length(p->>k) > (case when k = 'business_hours' then 500 else 120 end)) then return false; end if;
  end loop;
  if p->>'category' in ('pg','private_room') and nullif(btrim(p->>'occupancy'),'') is null
    or p->>'category' = 'whole_apartment' and nullif(btrim(p->>'bedrooms'),'') is null
    or p->>'category' = 'shop' and (nullif(btrim(p->>'shop_category'),'') is null
      or nullif(btrim(p->>'business_hours'),'') is null) then return false; end if;
  foreach k in array array['amenities','house_rules'] loop
    if jsonb_typeof(p->k) <> 'array' or jsonb_array_length(p->k) > 30 then return false; end if;
    if exists(select 1 from jsonb_array_elements(p->k) e where jsonb_typeof(e) <> 'string'
      or char_length(btrim(e #>> '{}')) not between 1 and 120) then return false; end if;
  end loop;
  if p->>'availability' = 'available_from' then
    v := p->>'available_from';
    if v is null or v !~ '^\d{4}-\d{2}-\d{2}$' or (v::date)::text <> v then return false; end if;
  elsif p->>'available_from' is not null then return false;
  end if;
  return true;
exception when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow
  or invalid_datetime_format then return false;
end;
$$;
alter table public.listing_revisions add constraint revisions_snapshot_check check(schema_version = 0 or
  (private.valid_listing_snapshot(payload) and attested_at is not null and
    (status = 'draft' or submitted_at is not null) and
    (status <> 'approved' or (approved_at is not null and reviewed_by is not null)) and
    (status <> 'rejected' or (rejected_at is not null and review_reason is not null
      and char_length(btrim(review_reason)) between 1 and 500))));

create function private.guard_revision_snapshot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' and exists(select 1 from public.listings where id=old.listing_id) then
      raise exception using errcode='23514',message='SUBMITTED_REVISION_IMMUTABLE'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    -- Parent lock serializes numbering with the transactional writer.
    perform 1 from public.listings where id = new.listing_id for update;
    if new.revision_number is null then select coalesce(max(revision_number),0)+1 into new.revision_number
      from public.listing_revisions where listing_id = new.listing_id; end if;
    if new.schema_version=1 and not exists(select 1 from public.listings where id=new.listing_id and owner_id=new.submitted_by) then
      raise exception using errcode='23514',message='REVISION_OWNER_REQUIRED'; end if;
  elsif (new.listing_id,new.submitted_by,new.revision_number,new.schema_version,new.created_at)
    is distinct from (old.listing_id,old.submitted_by,old.revision_number,old.schema_version,old.created_at) then
    raise exception using errcode='23514',message='REVISION_IDENTITY_IMMUTABLE';
  elsif old.status <> 'draft' and (new.payload is distinct from old.payload
    or new.listing_id <> old.listing_id or new.submitted_by <> old.submitted_by
    or new.revision_number <> old.revision_number or new.schema_version <> old.schema_version
    or new.attested_at is distinct from old.attested_at or new.submitted_at is distinct from old.submitted_at
    or (new.status is distinct from old.status and old.status <> 'pending_review')
    or new.created_at <> old.created_at) then
    raise exception using errcode = '23514', message = 'SUBMITTED_REVISION_IMMUTABLE';
  end if;
  if tg_op = 'UPDATE' and old.status = 'pending_review' and new.status not in ('pending_review','approved','rejected') then
    raise exception using errcode='23514',message='SUBMITTED_REVISION_IMMUTABLE'; end if;
  if tg_op = 'UPDATE' and old.status in ('approved','rejected') and
    (new.reviewed_by,new.reviewed_at,new.review_reason,new.approved_at,new.rejected_at)
      is distinct from (old.reviewed_by,old.reviewed_at,old.review_reason,old.approved_at,old.rejected_at) then
    raise exception using errcode='23514',message='SUBMITTED_REVISION_IMMUTABLE'; end if;
  if new.schema_version=1 and new.status='approved' then
    if new.reviewed_by=new.submitted_by or private.active_staff_role(new.reviewed_by) is null or
      not private.revision_photos_ready(new.id,true) then
      -- A direct SQL insert can assemble a complete fixture in one transaction;
      -- publication's deferred constraint still validates the final evidence.
      if tg_op <> 'INSERT' then raise exception using errcode='23514',message='INVALID_APPROVAL'; end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger revisions_snapshot_guard before insert or update or delete on public.listing_revisions
  for each row execute function private.guard_revision_snapshot();

create function private.revision_photos_ready(p_revision uuid, p_approved boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) between 1 and 5 and coalesce(bool_and(m.processing_state = 'ready'
    and (not p_approved or (m.approved and m.moderation_state = 'approved'))), false)
  from public.listing_media m where m.revision_id = p_revision and m.deleted_at is null;
$$;
create function private.guard_listing_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id or new.id <> old.id then
    raise exception using errcode = '23514', message = 'LISTING_OWNER_IMMUTABLE'; end if;
  if old.status = 'archived' and new.status <> 'archived' then
    raise exception using errcode = '23514', message = 'ARCHIVED_LISTING_TERMINAL'; end if;
  if new.status = 'published' and old.status <> 'published' and old.published_revision_id is not null
    and new.published_revision_id is not distinct from old.published_revision_id then
    raise exception using errcode = '23514', message = 'FRESH_REVIEW_REQUIRED'; end if;
  if old.published_revision_id is not null and new.published_revision_id is not distinct from old.published_revision_id
    and new.public_updated_at is distinct from old.public_updated_at then
    raise exception using errcode='23514',message='PUBLIC_UPDATE_REQUIRES_REVISION'; end if;
  if old.published_revision_id is not null and new.published_revision_id is distinct from old.published_revision_id
    and (select revision_number from public.listing_revisions where id=new.published_revision_id)
      <= (select revision_number from public.listing_revisions where id=old.published_revision_id) then
    raise exception using errcode='23514',message='FRESH_REVIEW_REQUIRED'; end if;
  if old.published_revision_id is not null and new.published_revision_id is not distinct from old.published_revision_id
    and (new.category,new.kind,new.city_id,new.locality_id,new.title,new.description,new.monthly_rent,
      new.security_deposit,new.occupancy,new.bedrooms,new.meals,new.furnishing,new.amenities,
      new.house_rules,new.availability,new.available_from,new.shop_category,new.business_hours)
      is distinct from (old.category,old.kind,old.city_id,old.locality_id,old.title,old.description,old.monthly_rent,
      old.security_deposit,old.occupancy,old.bedrooms,old.meals,old.furnishing,old.amenities,
      old.house_rules,old.availability,old.available_from,old.shop_category,old.business_hours) then
    raise exception using errcode = '23514', message = 'PUBLISHED_CONTENT_REQUIRES_REVISION'; end if;
  return new;
end;
$$;
create trigger listings_identity_guard before update on public.listings
  for each row execute function private.guard_listing_identity();
create function private.check_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare l public.listings; r public.listing_revisions;
begin
  select * into l from public.listings where id = new.id;
  if l.published_revision_id is not null then
    select * into r from public.listing_revisions where id = l.published_revision_id and listing_id = l.id;
    if not found or r.schema_version <> 1 or r.status <> 'approved' or
      not private.valid_listing_snapshot(r.payload) or (l.status='published' and not private.revision_photos_ready(r.id,true))
      or r.submitted_by <> l.owner_id or r.reviewed_by = l.owner_id then
      raise exception using errcode = '23514', message = 'INVALID_PUBLISHED_REVISION'; end if;
    if l.status='published' and r.payload->>'availability'='unavailable' then
      raise exception using errcode='23514',message='UNAVAILABLE_LISTING_NOT_PUBLISHED'; end if;
    if (l.kind,l.category,l.city_id,l.locality_id,l.monthly_rent,l.security_deposit)
      is distinct from (r.payload->>'kind',r.payload->>'category',(r.payload->>'city_id')::uuid,
      (r.payload->>'locality_id')::uuid,(r.payload->>'monthly_rent')::integer,(r.payload->>'security_deposit')::integer) then
      raise exception using errcode = '23514', message = 'PUBLIC_FILTER_SNAPSHOT_MISMATCH'; end if;
  elsif l.status = 'published' then
    raise exception using errcode = '23514', message = 'PUBLISHED_REVISION_REQUIRED';
  end if;
  return null;
end;
$$;
create constraint trigger listings_publication_check after insert or update on public.listings
  deferrable initially deferred for each row execute function private.check_publication();

create function private.guard_photo_snapshot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and (new.revision_id,new.listing_id) is distinct from (old.revision_id,old.listing_id)
    and exists(select 1 from public.listing_revisions where id=new.revision_id and schema_version=1 and status<>'draft') then
    raise exception using errcode='23514',message='SUBMITTED_PHOTO_IMMUTABLE'; end if;
  if tg_op = 'INSERT' then
    if exists(select 1 from public.listing_revisions r where r.id=new.revision_id
      and r.schema_version=1 and r.status<>'draft') then
      raise exception using errcode='23514',message='SUBMITTED_PHOTO_IMMUTABLE'; end if;
    if exists(select 1 from public.listing_revisions r join public.listings l on l.id=r.listing_id
      where r.id=new.revision_id and r.schema_version=1 and (new.uploaded_by<>l.owner_id or new.listing_id<>l.id)) then
      raise exception using errcode='23514',message='PHOTO_OWNER_REQUIRED'; end if;
    return new;
  end if;
  if old.revision_id is not null and exists(select 1 from public.listing_revisions r
    where r.id = old.revision_id and r.schema_version = 1 and r.status <> 'draft')
    and (new.listing_id,new.revision_id,new.uploaded_by,new.storage_path,new.mime_type,new.byte_size,
      new.sort_order,new.width,new.height,new.checksum,new.processing_state) is distinct from
      (old.listing_id,old.revision_id,old.uploaded_by,old.storage_path,old.mime_type,old.byte_size,
      old.sort_order,old.width,old.height,old.checksum,old.processing_state) then
    raise exception using errcode = '23514', message = 'SUBMITTED_PHOTO_IMMUTABLE'; end if;
  if exists(select 1 from public.listing_revisions where id=old.revision_id and schema_version=1 and status='approved')
    and (old.approved,old.moderation_state) is distinct from (new.approved,new.moderation_state)
    and new.approved and new.moderation_state='approved' then
    raise exception using errcode='23514',message='FRESH_REVIEW_REQUIRED'; end if;
  return new;
end;
$$;
create trigger media_snapshot_guard before insert or update on public.listing_media
  for each row execute function private.guard_photo_snapshot();

create or replace function private.public_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.listings l
    join public.listing_revisions r on r.id = l.published_revision_id and r.listing_id = l.id
    join public.cities c on c.id = l.city_id and c.active
    join public.localities x on x.id = l.locality_id and x.city_id = c.id and x.active
    where l.id = p_listing and l.status = 'published' and l.deleted_at is null
      and r.schema_version = 1 and r.status = 'approved' and r.payload->>'availability' <> 'unavailable'
      and r.submitted_by = l.owner_id and r.reviewed_by <> l.owner_id
      and private.revision_photos_ready(r.id,true) and private.active_account_type(l.owner_id) = 'owner');
$$;
-- Retain one authority for the existing private actions, specialize public media.
alter function private.can_access(uuid,text,uuid) rename to phase2_can_access;
create function private.can_access(p_actor uuid,p_action text,p_target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_action = 'media.read' then exists(
    select 1 from public.listing_media m join public.listings l on l.id = m.listing_id
    left join public.listing_revisions r on r.id = m.revision_id and r.listing_id = l.id
    where m.id = p_target and m.deleted_at is null and l.deleted_at is null and r.id is not null and
      ((l.published_revision_id = r.id and m.approved and m.moderation_state = 'approved'
        and m.processing_state = 'ready' and private.public_listing(l.id))
      or (private.active_account_type(p_actor) = 'owner' and l.owner_id = p_actor)
      or private.active_staff_role(p_actor) in ('moderator','admin')))
    else private.phase2_can_access(p_actor,p_action,p_target) end;
$$;

-- Deliberately definer-owned: anon has no SELECT on any base listing table.
-- Explicit columns and predicate are the only grant. security_barrier prevents
-- caller predicates from executing against filtered private rows.
create view public.public_listings with (security_barrier=true) as
select l.id,l.slug,l.kind,l.category,r.payload->>'title' title,
  l.city_id,l.locality_id,c.name city_name,x.name locality_name,
  (r.payload->>'monthly_rent')::integer monthly_rent,
  (r.payload->>'security_deposit')::integer security_deposit,
  r.payload->>'occupancy' occupancy,r.payload->>'bedrooms' bedrooms,
  r.payload->>'meals' meals,r.payload->>'furnishing' furnishing,
  r.payload->'amenities' amenities,r.payload->'house_rules' house_rules,
  r.payload->>'availability' availability,(r.payload->>'available_from')::date available_from,
  r.payload->>'description' description,r.payload->>'shop_category' shop_category,
  r.payload->>'business_hours' business_hours,true reviewed_for_publication,
  l.public_updated_at updated_at,
  array(select m.id from public.listing_media m where m.revision_id = r.id
    and m.deleted_at is null and m.processing_state = 'ready' and m.approved
    and m.moderation_state = 'approved' order by m.sort_order,m.id) approved_photo_ids
from public.listings l join public.listing_revisions r on r.id = l.published_revision_id and r.listing_id = l.id
join public.cities c on c.id = l.city_id join public.localities x on x.id = l.locality_id
where l.status = 'published' and l.deleted_at is null and public.can_access('listing.public',l.id);
revoke all on public.public_listings from public,anon,authenticated,service_role;
grant select on public.public_listings to anon,authenticated,service_role;
revoke select on public.listings from anon;
drop policy listings_public_select on public.listings;
-- Authenticated public discovery also uses the safe projection. Base rows are
-- visible only to their active owner or active staff under listing.read.

-- A barrier view deliberately prevents arbitrary caller predicates from running
-- against private rows. For browse performance, apply typed filters and LIMIT
-- inside a definer read service. EXECUTE USING replans for each filter shape;
-- no caller text is ever concatenated into SQL. Tests EXPLAIN this exact query.
create function private.public_listing_query() returns text
language sql immutable set search_path='' as $query$
select $sql$
select l.id,l.slug,l.kind,l.category,r.payload->>'title',l.city_id,l.locality_id,c.name,x.name,
 (r.payload->>'monthly_rent')::integer,(r.payload->>'security_deposit')::integer,
 r.payload->>'occupancy',r.payload->>'bedrooms',r.payload->>'meals',r.payload->>'furnishing',
 r.payload->'amenities',r.payload->'house_rules',r.payload->>'availability',
 (r.payload->>'available_from')::date,r.payload->>'description',r.payload->>'shop_category',
 r.payload->>'business_hours',true,l.public_updated_at,
 array(select m.id from public.listing_media m where m.revision_id=r.id and m.deleted_at is null
   and m.processing_state='ready' and m.approved and m.moderation_state='approved' order by m.sort_order,m.id)
from public.listings l join public.listing_revisions r on r.id=l.published_revision_id and r.listing_id=l.id
join public.cities c on c.id=l.city_id join public.localities x on x.id=l.locality_id
where l.status='published' and l.deleted_at is null and private.public_listing(l.id)
 and ($1::text is null or l.category=$1) and ($2::uuid[] is null or l.locality_id=any($2))
 and ($3::timestamptz is null or (l.public_updated_at,l.id)<($3,$4::uuid))
 and ($5::text is null or l.slug=$5) and ($6::uuid is null or l.city_id=$6)
 and ($7::integer is null or l.monthly_rent >= $7) and ($8::integer is null or l.monthly_rent <= $8)
order by l.public_updated_at desc,l.id desc limit $9::integer
$sql$;
$query$;
create function public.browse_listings(p_limit integer default 20,p_category text default null,
 p_locality_ids uuid[] default null,p_before_time timestamptz default null,p_before_id uuid default null,
 p_slug text default null,p_city_id uuid default null,p_min_rent integer default null,p_max_rent integer default null)
returns setof public.public_listings language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 51 or
   (p_category is not null and p_category not in ('pg','private_room','whole_apartment','shop')) or
   ((p_before_time is null) <> (p_before_id is null)) or
   (p_min_rent is not null and p_min_rent < 0) or (p_max_rent is not null and p_max_rent < 0) or
   (p_min_rent is not null and p_max_rent is not null and p_min_rent > p_max_rent) or
   coalesce(cardinality(p_locality_ids),0)>100 then
   raise exception using errcode='22023',message='INVALID_PUBLIC_QUERY'; end if;
 return query execute private.public_listing_query() using p_category,p_locality_ids,p_before_time,p_before_id,
   p_slug,p_city_id,p_min_rent,p_max_rent,p_limit;
end;$$;
revoke all on function public.browse_listings(integer,text,uuid[],timestamptz,uuid,text,uuid,integer,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.browse_listings(integer,text,uuid[],timestamptz,uuid,text,uuid,integer,integer)
 to anon,authenticated,service_role;

create function public.create_listing_draft(p_actor_id uuid,p_slug text,p_snapshot jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.listings; v public.listings;
begin
  perform 1 from public.profiles p join auth.users u on u.id = p.id where p.id = p_actor_id for share of p,u;
  if private.active_account_type(p_actor_id) is distinct from 'owner' then
    raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
  if not private.valid_listing_snapshot(p_snapshot) then
    raise exception using errcode = '22023', message = 'INVALID_LISTING_SNAPSHOT'; end if;
  v := jsonb_populate_record(null::public.listings,p_snapshot);
  perform 1 from public.localities x join public.cities c on c.id = x.city_id
    where x.id = v.locality_id and c.id = v.city_id and x.active and c.active for share of x,c;
  if not found then raise exception using errcode = '22023', message = 'LOCATION_NOT_ALLOWED'; end if;
  insert into public.listings(owner_id,slug,kind,category,title,description,city_id,locality_id,
    monthly_rent,security_deposit,occupancy,bedrooms,meals,furnishing,amenities,house_rules,
    availability,available_from,shop_category,business_hours)
  values(p_actor_id,p_slug,v.kind,v.category,v.title,v.description,v.city_id,v.locality_id,
    v.monthly_rent,v.security_deposit,v.occupancy,v.bedrooms,v.meals,v.furnishing,v.amenities,
    v.house_rules,v.availability,v.available_from,v.shop_category,v.business_hours) returning * into l;
  insert into public.audit_events(actor_id,action,target_type,target_id,metadata)
    values(p_actor_id,'listing.created','listing',l.id,jsonb_build_object('version',l.version));
  return jsonb_build_object('id',l.id,'version',l.version,'status',l.status);
end;
$$;

create function public.transition_listing(p_actor_id uuid,p_listing_id uuid,p_expected_version bigint,
  p_action text,p_snapshot jsonb default null,p_revision_id uuid default null,
  p_expected_revision_version bigint default null,p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.listings; r public.listing_revisions; v public.listings; owner_allowed boolean; staff_allowed boolean;
begin
  -- Same lock order as Phase 2 guards: account -> listing -> revision -> staff.
  perform 1 from public.profiles p join auth.users u on u.id = p.id where p.id = p_actor_id for share of p,u;
  if private.active_account_type(p_actor_id) is null then
    raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
  select * into l from public.listings where id = p_listing_id and deleted_at is null for update;
  owner_allowed := l.owner_id = p_actor_id and private.active_account_type(p_actor_id) = 'owner';
  if p_revision_id is not null then select * into r from public.listing_revisions
    where id = p_revision_id and listing_id = l.id for update; end if;
  perform 1 from public.staff_memberships where user_id = p_actor_id and active and revoked_at is null for share;
  staff_allowed := coalesce(private.active_staff_role(p_actor_id) in ('moderator','admin') and l.owner_id <> p_actor_id,false);
  if l.id is null or not (coalesce(owner_allowed,false) or staff_allowed) then
    raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
  if p_expected_version is null or p_expected_version < 1 then
    raise exception using errcode = '22023', message = 'REQUEST_VERSION_REQUIRED'; end if;
  if l.version <> p_expected_version then raise exception using errcode = '40001', message = 'VERSION_CONFLICT'; end if;
  if l.status = 'archived' then raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
  if p_action in ('save_revision','submit','approve','reject') and p_revision_id is not null then
    if r.id is null then raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
    if p_expected_revision_version is null then raise exception using errcode = '22023', message = 'REQUEST_VERSION_REQUIRED'; end if;
    if r.version <> p_expected_revision_version then raise exception using errcode = '40001', message = 'VERSION_CONFLICT'; end if;
  end if;
  if p_action = 'save_revision' then
    if not owner_allowed then raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
    if l.status = 'pending_review' or exists(select 1 from public.listing_revisions q
      where q.listing_id = l.id and q.schema_version = 1 and q.status = 'pending_review') then
      raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
    if not private.valid_listing_snapshot(p_snapshot) then
      raise exception using errcode = '22023', message = 'INVALID_LISTING_SNAPSHOT'; end if;
    if p_revision_id is null then
      insert into public.listing_revisions(listing_id,submitted_by,payload,status,schema_version,attested_at)
        values(l.id,p_actor_id,p_snapshot,'draft',1,now()) returning * into r;
    else
      if r.status <> 'draft' or r.submitted_by <> p_actor_id or r.schema_version <> 1 then
        raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
      update public.listing_revisions set payload = p_snapshot,attested_at = now() where id = r.id returning * into r;
    end if;
  elsif p_action = 'submit' then
    if not owner_allowed then raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
    if r.id is null or r.status <> 'draft' or r.schema_version <> 1 or r.submitted_by <> p_actor_id
      or l.status = 'pending_review' then raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
    if not private.revision_photos_ready(r.id) then
      raise exception using errcode = '23514', message = 'PHOTOS_NOT_READY'; end if;
    update public.listing_revisions set status = 'pending_review',submitted_at = now() where id = r.id returning * into r;
    l.status := case when l.status = 'published' then 'published' else 'pending_review' end;
  elsif p_action in ('approve','reject') then
    if not staff_allowed or r.submitted_by = p_actor_id then
      raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
    if r.id is null or r.status <> 'pending_review' or r.schema_version <> 1
      or l.status not in ('pending_review','published','paused','unavailable') then
      raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
    if p_action = 'approve' then
      if not private.revision_photos_ready(r.id) or not private.valid_listing_snapshot(r.payload) then
        raise exception using errcode = '23514', message = 'INVALID_APPROVAL'; end if;
      update public.listing_media set approved = true,moderation_state = 'approved'
        where revision_id = r.id and deleted_at is null and moderation_state <> 'rejected';
      if not private.revision_photos_ready(r.id,true) then raise exception using errcode = '23514', message = 'INVALID_APPROVAL'; end if;
      update public.listing_revisions set status = 'approved',reviewed_by = p_actor_id,reviewed_at = now(),approved_at = now()
        where id = r.id returning * into r;
      l.status := case when r.payload->>'availability'='unavailable' then 'unavailable' else 'published' end;
      l.published_revision_id := r.id; l.public_updated_at := now();
      l.published_at := coalesce(l.published_at,now());
    else
      if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
        raise exception using errcode = '22023', message = 'REJECTION_REASON_REQUIRED'; end if;
      update public.listing_revisions set status = 'rejected',review_reason = p_reason,
        reviewed_by = p_actor_id,reviewed_at = now(),rejected_at = now() where id = r.id returning * into r;
      if l.status = 'pending_review' then l.status := 'rejected'; end if;
    end if;
  elsif p_action in ('pause','unavailable','hide','archive') then
    if (p_action = 'hide' and not staff_allowed) or (p_action <> 'hide' and not owner_allowed and not staff_allowed) then
      raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
    if (p_action = 'pause' and l.status <> 'published') or
      (p_action = 'unavailable' and l.status not in ('published','paused')) or
      (p_action = 'hide' and l.status not in ('published','paused','unavailable','pending_review')) then
      raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED'; end if;
    if p_action = 'hide' and (p_reason is null or char_length(btrim(p_reason)) not between 1 and 500) then
      raise exception using errcode = '22023', message = 'MODERATION_REASON_REQUIRED'; end if;
    l.status := case p_action when 'pause' then 'paused' when 'hide' then 'hidden'
      when 'archive' then 'archived' else 'unavailable' end;
    if p_action='hide' then
      update public.listing_revisions set status='rejected',review_reason=p_reason,
        reviewed_by=p_actor_id,reviewed_at=now(),rejected_at=now()
        where listing_id=l.id and schema_version=1 and status='pending_review';
    end if;
  else raise exception using errcode = '22023', message = 'UNKNOWN_LISTING_ACTION';
  end if;
  -- Validate and lock active, matching location for every new submitted snapshot
  -- and decision. No caller can smuggle a different city's locality into review.
  if p_action in ('save_revision','submit','approve') then
    v := jsonb_populate_record(null::public.listings,r.payload);
    perform 1 from public.localities x join public.cities c on c.id = x.city_id
      where x.id = v.locality_id and c.id = v.city_id and x.active and c.active for share of x,c;
    if not found then raise exception using errcode = '22023', message = 'LOCATION_NOT_ALLOWED'; end if;
  end if;
  if p_action = 'approve' then
    update public.listings set kind=v.kind,category=v.category,title=v.title,description=v.description,
      city_id=v.city_id,locality_id=v.locality_id,monthly_rent=v.monthly_rent,security_deposit=v.security_deposit,
      occupancy=v.occupancy,bedrooms=v.bedrooms,meals=v.meals,furnishing=v.furnishing,amenities=v.amenities,
      house_rules=v.house_rules,availability=v.availability,available_from=v.available_from,
      shop_category=v.shop_category,business_hours=v.business_hours,
      status=l.status,published_revision_id=l.published_revision_id,public_updated_at=l.public_updated_at,
      published_at=l.published_at,reviewed_at=now(),reviewed_by=p_actor_id where id=l.id returning * into l;
  else
    update public.listings set status=l.status,
      paused_at=case when p_action='pause' then now() else paused_at end,
      hidden_at=case when p_action='hide' then now() else hidden_at end,
      archived_at=case when p_action='archive' then now() else archived_at end where id=l.id returning * into l;
  end if;
  insert into public.audit_events(actor_id,action,target_type,target_id,metadata)
    values(p_actor_id,'listing.' || p_action,'listing',l.id,
      jsonb_build_object('version',l.version,'revision_id',r.id,'status',l.status,'reason',p_reason));
  return jsonb_build_object('id',l.id,'version',l.version,'status',l.status,
    'revision_id',r.id,'revision_version',r.version,'published_revision_id',l.published_revision_id);
end;
$$;
revoke all on all functions in schema private from public,anon,authenticated,service_role;
revoke all on function public.create_listing_draft(uuid,text,jsonb),
  public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.create_listing_draft(uuid,text,jsonb),
  public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text) to service_role;

create index listings_public_recent_idx on public.listings(public_updated_at desc,id desc)
  where status='published' and deleted_at is null;
create index listings_public_category_idx on public.listings(category,public_updated_at desc,id desc)
  where status='published' and deleted_at is null;
create index listings_public_location_rent_idx on public.listings(city_id,locality_id,monthly_rent)
  where status='published' and deleted_at is null;
create index listings_public_rent_idx on public.listings(monthly_rent)
  where status='published' and deleted_at is null;
create index enquiries_owner_listing_idx on public.enquiries(owner_id,listing_id,created_at desc,id desc);
do $$begin
  if not exists(select 1 from public.listings l where not exists(select 1 from public.localities x
    where x.id=l.locality_id and x.city_id=l.city_id)) then
    alter table public.listings validate constraint listings_locality_city_fk; end if;
  if not exists(select 1 from public.listing_media m where m.revision_id is not null and not exists
    (select 1 from public.listing_revisions r where r.id=m.revision_id and r.listing_id=m.listing_id)) then
    alter table public.listing_media validate constraint media_revision_listing_fk; end if;
end;$$;
