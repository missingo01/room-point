-- Stage 4.2. Upload tickets are short-lived, revocable RLS capabilities used
-- with the owner's existing provider JWT. No reusable signed-upload token.
create table public.media_capacity (
  id boolean primary key default true check(id),
  byte_limit bigint not null default 50000000 check(byte_limit between 1 and 750000000),
  uploads_enabled boolean not null default false,
  project_ref text check(project_ref is null or project_ref in ('ggoqxphkqmivoikxolgt','xlixjbcuvlpkdjdysqaw')),
  last_cleanup_at timestamptz not null default now()
);
insert into public.media_capacity(id) values(true);
create table public.media_uploads (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  revision_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete restrict,
  sort_order smallint not null check(sort_order between 0 and 4),
  mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp')),
  extension text not null check(extension in ('jpg','jpeg','png','webp')),
  declared_size integer not null check(declared_size between 1 and 5242880),
  idempotency_key text not null check(char_length(idempotency_key) between 8 and 160),
  raw_path text not null unique,
  status text not null default 'reserved' check(status in ('reserved','processing','ready','failed','removed')),
  policy_version text not null default 'rp-media-v1' check(policy_version='rp-media-v1'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '10 minutes'),
  lease_id uuid, lease_until timestamptz, worker_started_at timestamptz, display_path text, thumbnail_path text,
  error_code text check(error_code is null or error_code ~ '^MEDIA_[A-Z_]{1,60}$'),
  completed_at timestamptz,
  unique(owner_id,idempotency_key),
  foreign key(revision_id,listing_id) references public.listing_revisions(id,listing_id)
);
create unique index media_uploads_live_slot_idx on public.media_uploads(revision_id,sort_order)
  where status in ('reserved','processing','ready');
create index media_uploads_cleanup_idx on public.media_uploads(status,created_at);
alter table public.listing_media add column source_upload_id uuid unique references public.media_uploads(id),
  add column policy_version text check(policy_version is null or policy_version='rp-media-v1'),
  add column processed_at timestamptz, add column retire_at timestamptz;
create table public.media_variants (
  media_id uuid not null references public.listing_media(id) on delete cascade,
  variant text not null check(variant in ('display','thumbnail')),
  storage_path text not null unique,
  byte_size integer not null check(byte_size>0),
  width integer not null check(width>0),height integer not null check(height>0),
  checksum text not null check(checksum ~ '^[0-9a-f]{64}$'),
  primary key(media_id,variant),
  check((variant='display' and byte_size<=393216 and width between 320 and 1280 and height between 240 and 1280)
    or (variant='thumbnail' and byte_size<=49152 and width<=320 and height<=320))
);
create table public.media_holds (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.listing_media(id) on delete restrict,
  reason text not null check(char_length(btrim(reason)) between 1 and 500),
  operator_id uuid references auth.users(id),created_at timestamptz not null default now(),
  review_at timestamptz not null default(now()+interval '30 days'), released_at timestamptz
);
create index media_holds_live_idx on public.media_holds(media_id) where released_at is null;
create table public.media_deletions (
  bucket_id text not null,storage_path text not null,
  ticket uuid not null default gen_random_uuid(),lease_until timestamptz not null,
  state text not null default 'claimed' check(state in ('claimed','deleted','retry')),
  attempts integer not null default 1,last_error text,deleted_at timestamptz,
  primary key(bucket_id,storage_path)
);
alter table public.media_capacity enable row level security;
alter table public.media_uploads enable row level security;
alter table public.media_variants enable row level security;
alter table public.media_holds enable row level security;
alter table public.media_deletions enable row level security;
revoke all on public.media_capacity,public.media_uploads,public.media_variants,public.media_holds,public.media_deletions
  from public,anon,authenticated,service_role;
grant select on public.media_capacity,public.media_uploads,public.media_variants,public.media_holds,public.media_deletions to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('listing-media-quarantine','listing-media-quarantine',false,5242880,array['image/jpeg','image/png','image/webp'])
 on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

create function private.media_owner_lock(p_actor uuid,p_listing uuid,p_revision uuid,
 p_listing_version bigint default null,p_revision_version bigint default null) returns void
language plpgsql security definer set search_path='' as $$
declare l public.listings;r public.listing_revisions;
begin
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=p_actor for share of p,u;
 select * into l from public.listings where id=p_listing for update;
 select * into r from public.listing_revisions where id=p_revision and listing_id=l.id for update;
 if private.active_account_type(p_actor) is distinct from 'owner' or l.id is null or l.owner_id<>p_actor
  or r.id is null or r.submitted_by<>p_actor then raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if l.deleted_at is not null or l.status='archived' or r.status<>'draft' or r.schema_version<>1 then
  raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
 if p_listing_version is not null or p_revision_version is not null then
  if p_listing_version is null or p_revision_version is null or p_listing_version<1 or p_revision_version<1 then
   raise exception using errcode='22023',message='REQUEST_VERSION_REQUIRED'; end if;
  if l.version<>p_listing_version or r.version<>p_revision_version then
   raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
 end if;
end;$$;
create function private.media_versions(p_listing uuid,p_revision uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('listing_version',l.version,'revision_version',r.version)
 from public.listings l join public.listing_revisions r on r.listing_id=l.id where l.id=p_listing and r.id=p_revision;
$$;
create function public.reserve_media_upload(p_actor uuid,p_revision uuid,p_listing_version bigint,p_revision_version bigint,
 p_mime text,p_extension text,p_size integer,p_sort smallint,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare lid uuid;u public.media_uploads;cap public.media_capacity;used bigint;reserved bigint;
begin
 select listing_id into lid from public.listing_revisions where id=p_revision;
 if p_listing_version is null or p_revision_version is null or p_listing_version<1 or p_revision_version<1 then raise exception using errcode='22023',message='REQUEST_VERSION_REQUIRED'; end if;
 perform private.media_owner_lock(p_actor,lid,p_revision);
 select * into u from public.media_uploads where owner_id=p_actor and idempotency_key=p_key for update;
 if found then
  if (u.revision_id,u.mime_type,u.extension,u.declared_size,u.sort_order) is distinct from (p_revision,p_mime,p_extension,p_size,p_sort) then
   raise exception using errcode='23505',message='IDEMPOTENCY_KEY_REUSED'; end if;
  if u.status not in ('reserved','ready') or (u.status='reserved' and u.expires_at<=now()) then
   raise exception using errcode='55000',message='MEDIA_TICKET_EXPIRED'; end if;
 else
  perform private.media_owner_lock(p_actor,lid,p_revision,p_listing_version,p_revision_version);
  if p_mime is null or p_extension is null or p_size is null or p_sort is null or p_key is null
   or p_size not between 1 and 5242880 or p_sort not between 0 and 4 or char_length(p_key) not between 8 and 160
   or not ((p_mime='image/jpeg' and p_extension in ('jpg','jpeg')) or (p_mime='image/png' and p_extension='png')
    or (p_mime='image/webp' and p_extension='webp')) then raise exception using errcode='22023',message='MEDIA_INPUT_INVALID'; end if;
  update public.media_uploads set status='failed',error_code='MEDIA_TICKET_EXPIRED'
   where revision_id=p_revision and status='reserved' and expires_at<=now();
  if (select count(*) from public.media_uploads where revision_id=p_revision and status in ('reserved','processing','ready'))+
    (select count(*) from public.listing_media m where m.revision_id=p_revision and m.deleted_at is null
      and not exists(select 1 from public.media_uploads x where x.id=m.source_upload_id))>=5 then
    raise exception using errcode='54000',message='MEDIA_PHOTO_LIMIT'; end if;
  if exists(select 1 from public.listing_media where revision_id=p_revision and sort_order=p_sort and deleted_at is null) then
   raise exception using errcode='23505',message='MEDIA_SLOT_OCCUPIED'; end if;
  select * into cap from public.media_capacity where id for update;
  if not cap.uploads_enabled or cap.last_cleanup_at<now()-interval '2 hours' then
   raise exception using errcode='55000',message='MEDIA_UPLOADS_UNAVAILABLE'; end if;
  if exists(select 1 from storage.objects where metadata->>'size' is null or metadata->>'size' !~ '^[0-9]+$') then
   raise exception using errcode='55000',message='MEDIA_USAGE_UNAVAILABLE'; end if;
  select coalesce(sum((metadata->>'size')::bigint),0) into used from storage.objects;
  select coalesce(sum(greatest(0,5685248-coalesce((select sum((o.metadata->>'size')::bigint) from storage.objects o
    where (o.bucket_id='listing-media-quarantine' and o.name=x.raw_path)
      or (o.bucket_id='listing-media' and o.name in (x.display_path,x.thumbnail_path))),0))),0)
    into reserved from public.media_uploads x where (x.status='reserved' and x.expires_at>now())
      or (x.status='processing' and x.lease_until>now());
  if used+reserved+5685248>cap.byte_limit then raise exception using errcode='54000',message='MEDIA_CAPACITY_EXCEEDED'; end if;
  insert into public.media_uploads(listing_id,revision_id,owner_id,sort_order,mime_type,extension,declared_size,idempotency_key,raw_path)
   values(lid,p_revision,p_actor,p_sort,p_mime,p_extension,p_size,p_key,
    p_actor||'/'||lid||'/'||p_revision||'/'||gen_random_uuid()||'/source.'||p_extension) returning * into u;
  update public.listings set updated_at=now() where id=lid;
  update public.listing_revisions set payload=payload where id=p_revision;
  insert into public.audit_events(actor_id,action,target_type,target_id) values(p_actor,'media.reserved','media',u.id);
 end if;
 return jsonb_build_object('id',u.id,'status',u.status,'raw_path',case when u.status='reserved' then u.raw_path end,
  'expires_at',u.expires_at,'mime_type',u.mime_type,'policy_version',u.policy_version)||private.media_versions(lid,p_revision);
end;$$;

create function public.can_upload_media(p_path text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare u public.media_uploads;l public.listings;r public.listing_revisions;a uuid:=auth.uid();
begin
 select * into u from public.media_uploads where raw_path=p_path;
 if not found or a is null or u.owner_id<>a then return false; end if;
 perform 1 from public.profiles p join auth.users x on x.id=p.id where p.id=a for share of p,x;
 select * into l from public.listings where id=u.listing_id for share;
 select * into r from public.listing_revisions where id=u.revision_id for share;
 select * into u from public.media_uploads where raw_path=p_path for share;
 return private.active_account_type(a)='owner' and l.owner_id=a and l.deleted_at is null and l.status<>'archived'
  and r.status='draft' and r.submitted_by=a and u.status='reserved' and u.expires_at>now()
  and (select uploads_enabled and last_cleanup_at>now()-interval '2 hours' from public.media_capacity where id);
end;$$;
revoke all on function public.can_upload_media(text) from public,anon,authenticated,service_role;
grant execute on function public.can_upload_media(text) to authenticated;

create function public.begin_media_processing(p_actor uuid,p_upload uuid,p_listing_version bigint,p_revision_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u public.media_uploads;lease uuid;
begin
 select * into u from public.media_uploads where id=p_upload;
 if u.id is null or u.owner_id<>p_actor or private.active_account_type(p_actor) is distinct from 'owner' then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if u.status='ready' then return jsonb_build_object('id',u.id,'status','ready')||private.media_versions(u.listing_id,u.revision_id); end if;
 if p_listing_version is null or p_revision_version is null then raise exception using errcode='22023',message='REQUEST_VERSION_REQUIRED'; end if;
 perform private.media_owner_lock(p_actor,u.listing_id,u.revision_id,p_listing_version,p_revision_version);
 select * into u from public.media_uploads where id=p_upload for update;
 if u.status='processing' and u.lease_until>now() then return jsonb_build_object('id',u.id,'status','processing','lease_id',u.lease_id); end if;
 if u.status not in ('reserved','processing') or u.created_at<now()-interval '23 hours' then
  raise exception using errcode='55000',message='MEDIA_TICKET_EXPIRED'; end if;
 if u.status='reserved' and u.expires_at<=now() then raise exception using errcode='55000',message='MEDIA_TICKET_EXPIRED'; end if;
 if not exists(select 1 from storage.objects where bucket_id='listing-media-quarantine' and name=u.raw_path
   and metadata->>'size'=u.declared_size::text and metadata->>'mimetype'=u.mime_type) then
  raise exception using errcode='22023',message='MEDIA_SOURCE_NOT_READY'; end if;
 lease:=gen_random_uuid();
 update public.media_uploads set status='processing',lease_id=lease,lease_until=now()+interval '3 minutes',worker_started_at=null,
  display_path=u.owner_id||'/'||u.listing_id||'/'||u.revision_id||'/'||u.id||'/'||lease||'/display.jpg',
  thumbnail_path=u.owner_id||'/'||u.listing_id||'/'||u.revision_id||'/'||u.id||'/'||lease||'/thumbnail.jpg'
  where id=u.id returning * into u;
 return jsonb_build_object('id',u.id,'status',u.status,'lease_id',lease);
end;$$;
create function public.media_processing_context(p_upload uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u public.media_uploads;
begin
 update public.media_uploads set worker_started_at=now() where id=p_upload and lease_id=p_lease
  and status='processing' and lease_until>now() and worker_started_at is null
  and private.active_account_type(owner_id)='owner' returning * into u;
 return case when found then to_jsonb(u) else null end;
end;$$;
create function public.fail_media_processing(p_upload uuid,p_lease uuid,p_code text) returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.media_uploads set status='failed',error_code=case when p_code ~ '^MEDIA_[A-Z_]{1,60}$' then p_code else 'MEDIA_PROCESSING_FAILED' end
  where id=p_upload and lease_id=p_lease and status='processing';
end;$$;

create function public.complete_media_processing(p_upload uuid,p_lease uuid,p_display jsonb,p_thumbnail jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u public.media_uploads;v jsonb;k text;path text;sz integer;w integer;h integer;digest text;
begin
 select * into u from public.media_uploads where id=p_upload;
 if u.id is null then raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if u.status='ready' and u.lease_id=p_lease then return jsonb_build_object('id',u.id,'status','ready')||private.media_versions(u.listing_id,u.revision_id); end if;
 perform private.media_owner_lock(u.owner_id,u.listing_id,u.revision_id);
 select * into u from public.media_uploads where id=p_upload for update;
 if u.status<>'processing' or u.lease_id is distinct from p_lease or u.lease_until<=now() then
  raise exception using errcode='55000',message='MEDIA_LEASE_EXPIRED'; end if;
 foreach k in array array['display','thumbnail'] loop
  v:=case when k='display' then p_display else p_thumbnail end;
  path:=case when k='display' then u.display_path else u.thumbnail_path end;
  sz:=(v->>'byte_size')::integer;w:=(v->>'width')::integer;h:=(v->>'height')::integer;digest:=v->>'checksum';
  if sz is null or w is null or h is null or digest is null or digest !~ '^[0-9a-f]{64}$'
    or sz<1 or sz>(case when k='display' then 393216 else 49152 end)
    or w<1 or h<1 or w>(case when k='display' then 1280 else 320 end) or h>(case when k='display' then 1280 else 320 end)
    or (k='display' and (w<320 or h<240)) or
    not exists(select 1 from storage.objects where bucket_id='listing-media' and name=path
      and metadata->>'size'=sz::text and metadata->>'mimetype'='image/jpeg') or
    exists(select 1 from public.media_deletions where bucket_id='listing-media' and storage_path=path) then
    raise exception using errcode='23514',message='MEDIA_PROOF_INVALID'; end if;
 end loop;
 insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,sort_order,
  processing_state,moderation_state,width,height,checksum,source_upload_id,policy_version,processed_at)
 values(u.id,u.listing_id,u.revision_id,u.owner_id,u.display_path,'image/jpeg',(p_display->>'byte_size')::integer,u.sort_order,
  'ready','pending',(p_display->>'width')::integer,(p_display->>'height')::integer,p_display->>'checksum',u.id,'rp-media-v1',now());
 insert into public.media_variants(media_id,variant,storage_path,byte_size,width,height,checksum)
 values(u.id,'display',u.display_path,(p_display->>'byte_size')::integer,(p_display->>'width')::integer,(p_display->>'height')::integer,p_display->>'checksum'),
  (u.id,'thumbnail',u.thumbnail_path,(p_thumbnail->>'byte_size')::integer,(p_thumbnail->>'width')::integer,(p_thumbnail->>'height')::integer,p_thumbnail->>'checksum');
 update public.media_uploads set status='ready',completed_at=now(),error_code=null where id=u.id;
 update public.listings set updated_at=now() where id=u.listing_id;
 update public.listing_revisions set payload=payload where id=u.revision_id;
 insert into public.audit_events(actor_id,action,target_type,target_id,metadata)
  values(u.owner_id,'media.processed','media',u.id,jsonb_build_object('policy_version','rp-media-v1'));
 return jsonb_build_object('id',u.id,'status','ready','moderation_state','pending')||private.media_versions(u.listing_id,u.revision_id);
end;$$;
create function public.media_upload_status(p_actor uuid,p_upload uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',u.id,'revision_id',u.revision_id,'status',u.status,'error_code',u.error_code,
  'expires_at',u.expires_at,'policy_version',u.policy_version)||private.media_versions(u.listing_id,u.revision_id)
 from public.media_uploads u where u.id=p_upload and u.owner_id=p_actor and private.active_account_type(p_actor)='owner';
$$;

create function private.media_provenance(p_media uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.listing_media m join public.media_uploads u on u.id=m.source_upload_id
  where m.id=p_media and m.policy_version='rp-media-v1' and m.processed_at is not null and m.processing_state='ready'
   and u.status='ready' and u.owner_id=m.uploaded_by and u.listing_id=m.listing_id and u.revision_id=m.revision_id
   and m.mime_type='image/jpeg' and m.byte_size<=393216 and
   (select count(*)=2 and bool_and(v.storage_path=case when v.variant='display' then m.storage_path else u.thumbnail_path end)
    from public.media_variants v where v.media_id=m.id));
$$;
create or replace function private.revision_photos_ready(p_revision uuid,p_approved boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select count(*) between 1 and 5 and coalesce(bool_and(private.media_provenance(m.id)
  and (not p_approved or (m.approved and m.moderation_state='approved'))),false)
 from public.listing_media m where m.revision_id=p_revision and m.deleted_at is null;
$$;
alter function private.can_access(uuid,text,uuid) rename to pre_media_can_access;
create function private.can_access(p_actor uuid,p_action text,p_target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select case when p_action='media.read' then private.media_provenance(p_target) and private.pre_media_can_access(p_actor,p_action,p_target)
  when p_action in ('storage.upload','storage.delete') then false
  when p_action='storage.read' then exists(select 1 from storage.objects o join public.media_variants v on v.storage_path=o.name
   where o.id=p_target and o.bucket_id='listing-media' and private.can_access(p_actor,'media.read',v.media_id))
  else private.pre_media_can_access(p_actor,p_action,p_target) end;
$$;
create function public.authorized_media_variant(p_actor uuid,p_media uuid,p_variant text default 'display') returns text
language sql stable security definer set search_path='' as $$
 select v.storage_path from public.media_variants v where v.media_id=p_media and v.variant=p_variant
  and private.can_access(p_actor,'media.read',p_media);
$$;
create or replace function public.authorized_media_path(p_actor_id uuid,p_media_id uuid) returns text
language sql stable security definer set search_path='' as $$
 select public.authorized_media_variant(p_actor_id,p_media_id,'display');
$$;
create function public.can_read_media_object(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.media_variants v where v.storage_path=p_path and private.can_access(auth.uid(),'media.read',v.media_id));
$$;
revoke all on function public.can_read_media_object(text) from public,anon,authenticated,service_role;
grant execute on function public.can_read_media_object(text) to authenticated;
drop policy listing_media_owner_insert on storage.objects;
drop policy listing_media_owner_read on storage.objects;
drop policy listing_media_owner_delete on storage.objects;
create policy listing_media_owner_insert on storage.objects for insert to authenticated with check(false);
create policy listing_media_owner_read on storage.objects for select to authenticated
 using(bucket_id='listing-media' and public.can_read_media_object(name));
create policy listing_media_owner_delete on storage.objects for delete to authenticated using(false);
create policy listing_media_quarantine_insert on storage.objects for insert to authenticated
 with check(bucket_id='listing-media-quarantine' and owner_id=auth.uid()::text and public.can_upload_media(name));

create function private.guard_media_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.payload is distinct from old.payload and exists(select 1 from public.media_uploads where revision_id=old.id
  and status='processing' and lease_until>now()) then raise exception using errcode='55000',message='MEDIA_BUSY'; end if;
 if old.status='draft' and new.status='pending_review' and exists(select 1 from public.media_uploads where revision_id=old.id
  and status in ('reserved','processing')) then raise exception using errcode='55000',message='MEDIA_UPLOADS_INCOMPLETE'; end if;
 if new.status='rejected' and old.status<>'rejected' then update public.listing_media
  set retire_at=least(coalesce(retire_at,'infinity'),now()+interval '30 days') where revision_id=new.id; end if;
 return new;
end;$$;
create trigger revision_media_guard before update on public.listing_revisions for each row execute function private.guard_media_revision();
create function private.retire_listing_media() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.published_revision_id is distinct from old.published_revision_id and old.published_revision_id is not null then
  update public.listing_media set retire_at=least(coalesce(retire_at,'infinity'),now()+interval '30 days') where revision_id=old.published_revision_id;
 end if;
 if (new.deleted_at is not null and old.deleted_at is null) or (new.status='archived' and old.status<>'archived') then update public.listing_media
  set retire_at=least(coalesce(retire_at,'infinity'),now()+interval '30 days') where listing_id=new.id; end if;
 return new;
end;$$;
create trigger listing_retire_media after update on public.listings for each row execute function private.retire_listing_media();
create function public.remove_draft_media(p_actor uuid,p_media uuid,p_listing_version bigint,p_revision_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u public.media_uploads;
begin
 select * into u from public.media_uploads where id=p_media;
 if u.id is null or u.owner_id<>p_actor then raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if p_listing_version is null or p_revision_version is null then raise exception using errcode='22023',message='REQUEST_VERSION_REQUIRED'; end if;
 perform private.media_owner_lock(p_actor,u.listing_id,u.revision_id,p_listing_version,p_revision_version);
 select * into u from public.media_uploads where id=p_media for update;
 if u.status='processing' and u.lease_until>now() then raise exception using errcode='55000',message='MEDIA_BUSY'; end if;
 update public.media_uploads set status='removed' where id=u.id;
 update public.listing_media set deleted_at=coalesce(deleted_at,now()),retire_at=least(coalesce(retire_at,'infinity'),now()+interval '30 days') where id=u.id;
 update public.listings set updated_at=now() where id=u.listing_id;
 update public.listing_revisions set payload=payload where id=u.revision_id;
 insert into public.audit_events(actor_id,action,target_type,target_id) values(p_actor,'media.removed','media',u.id);
 return jsonb_build_object('id',u.id,'status','removed')||private.media_versions(u.listing_id,u.revision_id);
end;$$;

-- Legacy metadata is not evidence of byte validation. Quarantine any historical
-- publication until a new revision actually uses the staged pipeline.
update public.listings set status='hidden',hidden_at=now() where status='published'
 and not private.revision_photos_ready(published_revision_id,true);
revoke all on all functions in schema private from public,anon,authenticated,service_role;
revoke all on function public.reserve_media_upload(uuid,uuid,bigint,bigint,text,text,integer,smallint,text),
 public.begin_media_processing(uuid,uuid,bigint,bigint),public.media_processing_context(uuid,uuid),
 public.fail_media_processing(uuid,uuid,text),public.complete_media_processing(uuid,uuid,jsonb,jsonb),
 public.media_upload_status(uuid,uuid),public.authorized_media_variant(uuid,uuid,text),
 public.remove_draft_media(uuid,uuid,bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.reserve_media_upload(uuid,uuid,bigint,bigint,text,text,integer,smallint,text),
 public.begin_media_processing(uuid,uuid,bigint,bigint),public.media_processing_context(uuid,uuid),
 public.fail_media_processing(uuid,uuid,text),public.complete_media_processing(uuid,uuid,jsonb,jsonb),
 public.media_upload_status(uuid,uuid),public.authorized_media_variant(uuid,uuid,text),
 public.remove_draft_media(uuid,uuid,bigint,bigint) to service_role;
