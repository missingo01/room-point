-- Test-only SQL operator fixture builder. Never included in migrations or seeds.
-- Synthetic metadata is NOT evidence of a working production image pipeline.
create or replace function pg_temp.attest_media_fixture(p_media uuid) returns void language plpgsql as $$
declare m public.listing_media;
begin
 select * into strict m from public.listing_media where id=p_media;
 insert into public.media_uploads(id,listing_id,revision_id,owner_id,sort_order,mime_type,extension,declared_size,
  idempotency_key,raw_path,status,display_path,thumbnail_path,completed_at)
 values(m.id,m.listing_id,m.revision_id,m.uploaded_by,m.sort_order,'image/jpeg','jpg',100,
  'test-fixture-'||m.id,'test-only-source/'||m.id,'ready',m.storage_path,'test-only-thumb/'||m.id,now()) on conflict(id) do nothing;
 insert into public.media_variants(media_id,variant,storage_path,byte_size,width,height,checksum)
 values(m.id,'display',m.storage_path,100,640,480,repeat('a',64)),
  (m.id,'thumbnail','test-only-thumb/'||m.id,50,320,240,repeat('a',64)) on conflict do nothing;
 update public.listing_media set source_upload_id=m.id,policy_version='rp-media-v1',processed_at=now(),
  processing_state='ready',width=640,height=480,checksum=repeat('a',64) where id=m.id;
end;$$;

create or replace function pg_temp.publish_fixture(p_listing uuid,p_revision uuid default null,p_media uuid default null,p_public_time timestamptz default now())
returns uuid language plpgsql as $$
declare l public.listings; r uuid := coalesce(p_revision,gen_random_uuid()); m uuid := coalesce(p_media,gen_random_uuid());
  reviewer uuid := 'e1300000-0000-4000-8000-000000000099'; snapshot jsonb;
begin
  select * into strict l from public.listings where id = p_listing;
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(reviewer,'phase3-fixture-reviewer@example.test',now(),'{}') on conflict(id) do nothing;
  if not exists(select 1 from public.staff_memberships where user_id=reviewer and active) then
    perform private.grant_staff_membership(reviewer,'moderator',null,'Synthetic listing fixture reviewer','TEST-PHASE3'); end if;
  snapshot := jsonb_build_object('title',l.title,'description',l.description,'kind',l.kind,'category',l.category,
    'city_id',l.city_id,'locality_id',l.locality_id,'monthly_rent',l.monthly_rent,'security_deposit',l.security_deposit,
    'occupancy',coalesce(l.occupancy,'Single'),'bedrooms',coalesce(l.bedrooms,'1'),'meals',l.meals,'furnishing',l.furnishing,
    'amenities',l.amenities,'house_rules',l.house_rules,'availability',l.availability,
    'available_from',l.available_from,'authorization_attested',true,
    'shop_category',case when l.kind='shop' then 'Synthetic shop' else null end,
    'business_hours',case when l.kind='shop' then 'Daytime' else null end);
  -- Fresh canonical snapshot; legacy payloads are deliberately not promoted.
  insert into public.listing_revisions(id,listing_id,submitted_by,payload,status,schema_version,
    attested_at,submitted_at,approved_at,reviewed_at,reviewed_by)
    values(r,l.id,l.owner_id,snapshot,'draft',1,now(),now(),now(),now(),reviewer);
  if exists(select 1 from public.listing_media where id=m) then
    update public.listing_media set revision_id=r,processing_state='ready',moderation_state='approved',approved=true,
      width=640,height=480,checksum=repeat('a',64) where id=m;
  else
    insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,
      processing_state,moderation_state,approved,width,height,checksum)
      values(m,l.id,r,l.owner_id,'synthetic-fixture/'||m||'.jpg','image/jpeg',100,'ready','approved',true,640,480,repeat('a',64));
  end if;
  perform pg_temp.attest_media_fixture(m);
  update public.listing_revisions set status='approved' where id=r;
  update public.listings set status=case when availability='unavailable' then 'unavailable' else 'published' end,
    published_revision_id=r,public_updated_at=p_public_time,
    published_at=coalesce(published_at,now()) where id=l.id;
  return r;
end;
$$;
