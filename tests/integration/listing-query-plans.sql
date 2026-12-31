-- Disposable database only. Representative synthetic data is always rolled back.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select md5('phase3-plan-owner:'||n)::uuid,'phase3-plan-owner-'||n||'@example.test',now(),'{"role":"owner"}'
from generate_series(1,64)n;
do $$begin perform private.grant_staff_membership(md5('phase3-plan-owner:64')::uuid,'moderator',null,'Synthetic query-plan reviewer','TEST-QUERY-PLAN'); end;$$;
insert into public.cities(id,name,state) select md5('phase3-plan-city:'||n)::uuid,'Synthetic Plan City '||n,'Synthetic'
from generate_series(1,32)n;
insert into public.localities(id,city_id,name)
select md5('phase3-plan-locality:'||n)::uuid,md5('phase3-plan-city:'||(1+(n-1)%32))::uuid,'Synthetic Plan Locality '||n
from generate_series(1,320)n;
insert into public.listings(id,owner_id,slug,category,title,city_id,locality_id,monthly_rent,description,created_at,updated_at)
select md5('phase3-plan-listing:'||n)::uuid,md5('phase3-plan-owner:'||(1+(n-1)%64))::uuid,
 'phase3-plan-'||n,case when n%3=0 then 'private_room' else 'pg' end,'Synthetic query-plan listing',
 md5('phase3-plan-city:'||(1+(n-1)%32))::uuid,md5('phase3-plan-locality:'||(1+(n-1)%320))::uuid,
 2000+n%20000,'Synthetic listing used only inside a rolled-back query-plan rehearsal.',
 now()-make_interval(mins=>n),now()-make_interval(mins=>n)
from generate_series(1,20000)n;
insert into public.listing_revisions(id,listing_id,submitted_by,payload,status,schema_version,
 attested_at,submitted_at,approved_at,reviewed_at,reviewed_by,created_at)
select md5('phase3-plan-revision:'||l.slug)::uuid,l.id,l.owner_id,
 jsonb_build_object('title',l.title,'description',l.description,'kind',l.kind,'category',l.category,
 'city_id',l.city_id,'locality_id',l.locality_id,'monthly_rent',l.monthly_rent,'security_deposit',0,
 'occupancy','Single','amenities','[]'::jsonb,'house_rules','[]'::jsonb,'availability','available_now','authorization_attested',true),
 'draft',1,now(),now(),now(),now(),md5('phase3-plan-owner:64')::uuid,l.created_at
from public.listings l where slug like 'phase3-plan-%' and owner_id<>md5('phase3-plan-owner:64')::uuid;
insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,
 processing_state,moderation_state,approved,width,height,checksum)
select r.listing_id,r.id,r.submitted_by,'phase3-plan/'||r.id||'.jpg','image/jpeg',100,
 'ready','approved',true,640,480,repeat('c',64)
from public.listing_revisions r join public.listings l on l.id=r.listing_id where l.slug like 'phase3-plan-%';
-- Test-only SQL provenance for query planning, never an actual processing claim.
insert into public.media_uploads(id,listing_id,revision_id,owner_id,sort_order,mime_type,extension,declared_size,
 idempotency_key,raw_path,status,display_path,thumbnail_path,completed_at)
select m.id,m.listing_id,m.revision_id,m.uploaded_by,0,'image/jpeg','jpg',100,'query-plan-'||m.id,
 'test-source/'||m.id,'ready',m.storage_path,'test-thumb/'||m.id,now()
from public.listing_media m join public.listings l on l.id=m.listing_id where l.slug like 'phase3-plan-%';
insert into public.media_variants(media_id,variant,storage_path,byte_size,width,height,checksum)
select u.id,v.kind,case when v.kind='display' then u.display_path else u.thumbnail_path end,100,
 case when v.kind='display' then 640 else 320 end,case when v.kind='display' then 480 else 240 end,repeat('c',64)
from public.media_uploads u cross join(values('display'),('thumbnail'))v(kind) where u.idempotency_key like 'query-plan-%';
update public.listing_media set source_upload_id=id,policy_version='rp-media-v1',processed_at=now()
 where id in(select id from public.media_uploads where idempotency_key like 'query-plan-%');
update public.listing_revisions set status='approved' where id in
 (select r.id from public.listing_revisions r join public.listings l on l.id=r.listing_id where l.slug like 'phase3-plan-%');
update public.listings l set status='published',published_revision_id=r.id,
 public_updated_at=l.created_at,published_at=l.created_at
from public.listing_revisions r where r.listing_id=l.id and l.slug like 'phase3-plan-%';
insert into public.listing_revisions(listing_id,submitted_by,payload,status,created_at)
select id,owner_id,'{}','pending_review',created_at from public.listings where slug like 'phase3-plan-%';
insert into public.enquiries(listing_id,student_id,owner_id,message,created_at)
select id,md5('phase3-plan-owner:64')::uuid,owner_id,'Synthetic query-plan enquiry',created_at
from public.listings where slug like 'phase3-plan-%' and published_revision_id is not null;
insert into public.listing_reports(listing_id,reporter_id,category,status,created_at)
select id,md5('phase3-plan-owner:64')::uuid,'other_concern',case when category='pg' then 'resolved' else 'open' end,created_at
from public.listings where slug like 'phase3-plan-%';
insert into public.audit_events(action,target_type,target_id,created_at)
select 'listing.synthetic_plan','listing',id,created_at from public.listings where slug like 'phase3-plan-%';
-- Bulk fixture inserts need current thread/message statistics before queued
-- history checks; otherwise empty-table estimates distort this large rehearsal.
analyze public.enquiries; analyze public.enquiry_messages;
set constraints all immediate;
analyze public.listings; analyze public.listing_revisions; analyze public.listing_media;
analyze public.enquiries; analyze public.listing_reports; analyze public.audit_events;
create function pg_temp.assert_plan(label text,query text,expected_indexes text[]) returns jsonb language plpgsql as $$
declare plan jsonb; idx text; matched boolean:=false;
begin
 execute 'explain (analyze,buffers,format json) '||query into plan;
 foreach idx in array expected_indexes loop
   if plan::text like '%'||idx||'%' then matched:=true; end if;
 end loop;
 if not matched then raise exception 'Query % did not use a measured expected index: %',label,plan; end if;
 return jsonb_build_object('query',label,'expected_indexes',expected_indexes,'plan',plan);
end;$$;
create function pg_temp.assert_public_plan(label text,expected_indexes text[],category text default null,
 locality_ids uuid[] default null,slug text default null,city uuid default null,min_rent integer default null,
 max_rent integer default null,before_time timestamptz default null,before_id uuid default null)
 returns jsonb language plpgsql as $$
declare plan jsonb; idx text; matched boolean:=false;
begin
 execute 'explain (analyze,buffers,format json) '||private.public_listing_query()
  into plan using category,locality_ids,before_time,before_id,slug,city,min_rent,max_rent,20;
 foreach idx in array expected_indexes loop
  if plan::text like '%'||idx||'%' then matched:=true; end if;
 end loop;
 if not matched then raise exception 'Public query % did not use expected index: %',label,plan; end if;
 return jsonb_build_object('query',label,'expected_indexes',expected_indexes,'plan',plan);
end;$$;
create function pg_temp.assert_discovery_plan(label text,sort text,expected_indexes text[],city uuid default null,
 category text default null,min_rent integer default null,max_rent integer default null,meals text default null)
returns jsonb language plpgsql as $$
declare plan jsonb; idx text; matched boolean:=false;
begin
 execute 'explain (analyze,buffers,format json) '||private.discovery_query(sort) into plan using
  'residential',category,city,null::uuid,min_rent,max_rent,meals,null::timestamptz,null::integer,null::uuid,21,null::text,null::text;
 foreach idx in array expected_indexes loop
  if plan::text like '%'||idx||'%' then matched:=true; end if;
 end loop;
 if not matched then raise exception 'Discovery query % did not use expected index: %',label,plan; end if;
 return jsonb_build_object('query',label,'expected_indexes',expected_indexes,'plan',plan);
end;$$;
select pg_temp.assert_discovery_plan('discovery recent','recent',array['listings_discovery_recent_idx','listings_public_recent_idx']);
select pg_temp.assert_discovery_plan('discovery rent ascending','rent_asc',array['listings_discovery_rent_idx']);
select pg_temp.assert_discovery_plan('discovery rent descending','rent_desc',array['listings_discovery_rent_idx']);
select pg_temp.assert_discovery_plan('discovery location and rent','rent_asc',array['listings_public_location_rent_idx','listings_discovery_rent_idx'],md5('phase3-plan-city:1')::uuid,null,4000,6000);
select pg_temp.assert_discovery_plan('discovery category','recent',array['listings_public_category_idx','listings_discovery_recent_idx'],null,'private_room');
select pg_temp.assert_public_plan('public recent',array['listings_public_recent_idx','listings_discovery_recent_idx']);
select pg_temp.assert_public_plan('public category',array['listings_public_category_idx'],'private_room');
select pg_temp.assert_public_plan('public location/rent',array['listings_public_location_rent_idx'],
 null,array[md5('phase3-plan-locality:1')::uuid],null,md5('phase3-plan-city:1')::uuid,4000,6000);
select pg_temp.assert_public_plan('public rent only',array['listings_public_rent_idx'],null,null,null,null,4999,5001);
select pg_temp.assert_public_plan('public slug',array['listings_slug_key'],null,null,'phase3-plan-123');
select pg_temp.assert_public_plan('public cursor',array['listings_public_recent_idx'],null,null,null,null,null,null,
 now()-interval '100 minutes',md5('phase3-plan-listing:100')::uuid);
select pg_temp.assert_plan('owner',format('select id from public.listings where owner_id=%L order by updated_at desc limit 20',md5('phase3-plan-owner:1')::uuid),array['listings_owner_idx']);
select pg_temp.assert_plan('review queue','select id from public.listing_revisions where status=''pending_review'' order by created_at desc limit 20',array['listing_revisions_queue_idx']);
select pg_temp.assert_plan('student enquiries',format('select id from public.enquiries where student_id=%L order by created_at desc,id desc limit 20',md5('phase3-plan-owner:64')::uuid),array['enquiries_student_idx']);
select pg_temp.assert_plan('owner listing enquiries',format('select id from public.enquiries where owner_id=%L and listing_id=%L order by created_at desc,id desc limit 20',md5('phase3-plan-owner:1')::uuid,md5('phase3-plan-listing:1')::uuid),array['enquiries_owner_listing_idx']);
select pg_temp.assert_plan('reports','select id from public.listing_reports where status=''open'' order by created_at desc limit 20',array['listing_reports_queue_idx']);
select pg_temp.assert_plan('entity audit',format('select id from public.audit_events where target_type=''listing'' and target_id=%L order by created_at desc limit 20',md5('phase3-plan-listing:1')::uuid),array['audit_events_target_idx','audit_events_entity_history_idx']);
select pg_temp.assert_plan('audit global keyset','select id from public.audit_events order by created_at desc,id desc limit 21',array['audit_events_history_idx']);
select pg_temp.assert_plan('audit entity keyset',format('select id from public.audit_events where target_type=''listing'' and target_id=%L order by created_at desc,id desc limit 21',md5('phase3-plan-listing:1')::uuid),array['audit_events_entity_history_idx']);
select pg_temp.assert_plan('audit correlation',format('select id from public.audit_events where request_id=%L order by created_at desc,id desc limit 21',(select request_id from public.audit_events limit 1)),array['audit_events_request_idx']);
rollback;
