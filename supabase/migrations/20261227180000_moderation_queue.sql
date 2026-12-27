-- Stage 5.1: bounded pending-revision queue; no profile/report/body/path join.
create index revisions_pending_queue_idx on public.listing_revisions(submitted_at,id)
 where schema_version=1 and status='pending_review';

create function public.moderation_queue(p_limit integer default 20,p_category text default null,
 p_locality_id uuid default null,p_after_time timestamptz default null,p_after_id uuid default null)
returns table(listing_id uuid,revision_id uuid,listing_version bigint,revision_version bigint,
 title text,owner_label text,is_own_listing boolean,submitted_at timestamptz,category text,
 city text,locality text,rent integer,listing_status text,photo_total integer,photo_ready integer,
 photo_pending integer,photo_failed integer)
language plpgsql stable security definer set search_path='' as $$
begin
 -- auth.uid() is derived from the verified caller JWT, never a supplied actor ID.
 if private.active_staff_role(auth.uid()) is null then
  raise exception using errcode='42501',message='STAFF_REQUIRED'; end if;
 if p_limit is null or p_limit not between 1 and 51 or
  (p_category is not null and p_category not in ('pg','private_room','whole_apartment','shop')) or
  ((p_after_time is null) <> (p_after_id is null)) or
  (p_after_time is not null and not isfinite(p_after_time)) then
  raise exception using errcode='22023',message='INVALID_MODERATION_QUERY'; end if;
 return query
 -- Limit the indexed candidate set before aggregating photo/provenance facts.
 with candidates as materialized (
  select l.id listing_id,r.id revision_id,l.version listing_version,r.version revision_version,
   r.payload->>'title' title,l.owner_id=auth.uid() is_own_listing,r.submitted_at,
   r.payload->>'category' category,c.name city,x.name locality,
   (r.payload->>'monthly_rent')::integer rent,l.status listing_status
  from public.listing_revisions r join public.listings l on l.id=r.listing_id and l.owner_id=r.submitted_by
  join public.cities c on c.id=(r.payload->>'city_id')::uuid
  join public.localities x on x.id=(r.payload->>'locality_id')::uuid and x.city_id=c.id
  where r.schema_version=1 and r.status='pending_review' and r.submitted_at is not null
   and l.deleted_at is null and l.status<>'archived'
   and private.active_account_type(l.owner_id)='owner'
   and (p_category is null or r.payload->>'category'=p_category)
   and (p_locality_id is null or x.id=p_locality_id)
   and (p_after_time is null or (r.submitted_at,r.id)>(p_after_time,p_after_id))
  order by r.submitted_at,r.id limit p_limit
 )
 select q.listing_id,q.revision_id,q.listing_version,q.revision_version,q.title,
  'Property owner'::text,q.is_own_listing,q.submitted_at,q.category,q.city,q.locality,q.rent,q.listing_status,
  photos.total,photos.ready,photos.total-photos.ready-photos.failed,photos.failed
 from candidates q cross join lateral (
  select count(*)::integer total,
   count(*) filter(where private.media_provenance(m.id))::integer ready,
   count(*) filter(where m.processing_state='failed')::integer failed
  from public.listing_media m where m.revision_id=q.revision_id and m.listing_id=q.listing_id and m.deleted_at is null
 ) photos order by q.submitted_at,q.revision_id;
end;$$;
revoke all on function public.moderation_queue(integer,text,uuid,timestamptz,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.moderation_queue(integer,text,uuid,timestamptz,uuid) to authenticated;
comment on function public.moderation_queue(integer,text,uuid,timestamptz,uuid) is
 'Live active-staff authorization; FIFO submitted schema-1 revisions, safe candidate projection, no reports or owner PII. No actor argument or priority override.';
