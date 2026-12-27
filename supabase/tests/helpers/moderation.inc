-- Synthetic SQL fixture builder, never a migration, seed or production writer.
create or replace function pg_temp.queue_fixture(p_owner uuid,p_slug text,p_time timestamptz,
 p_category text default 'pg',p_published boolean default false) returns jsonb language plpgsql as $$
declare snapshot jsonb; lid uuid; rid uuid:=gen_random_uuid(); mid uuid:=gen_random_uuid();
begin
 select jsonb_build_object('title','Submitted queue candidate','description','Synthetic moderation queue acceptance description.',
  'kind',case when p_category='shop' then 'shop' else 'residential' end,'category',p_category,
  'city_id',c.id,'locality_id',x.id,'monthly_rent',5000,'security_deposit',0,'occupancy','Single','bedrooms','1',
  'shop_category','Stationery','business_hours','Daytime','amenities','[]'::jsonb,'house_rules','[]'::jsonb,
  'availability','available_now','authorization_attested',true) into snapshot
 from public.cities c join public.localities x on x.city_id=c.id where c.name='Meerut' and x.name='Daurli';
 lid:=(public.create_listing_draft(p_owner,p_slug,snapshot)->>'id')::uuid;
 if p_published then
  perform pg_temp.publish_fixture(lid);
  snapshot:=snapshot||jsonb_build_object('title','Changed pending candidate','monthly_rent',8765,
   'locality_id',(select id from public.localities where name='Modipuram' and city_id=(snapshot->>'city_id')::uuid));
 end if;
 insert into public.listing_revisions(id,listing_id,submitted_by,payload,status,schema_version,attested_at)
 values(rid,lid,p_owner,snapshot,'draft',1,now());
 insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
 values(mid,lid,rid,p_owner,'synthetic-queue/'||mid||'.jpg','image/jpeg',100);
 perform pg_temp.attest_media_fixture(mid);
 update public.listing_revisions set status='pending_review',submitted_at=p_time where id=rid;
 if not p_published then update public.listings set status='pending_review' where id=lid; end if;
 return jsonb_build_object('listing_id',lid,'revision_id',rid,'media_id',mid);
end;$$;
