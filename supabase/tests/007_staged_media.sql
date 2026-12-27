-- Metadata-only transaction tests. Actual codec/Storage bytes are tested by media-upload.test.mjs.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1420000-0000-4000-8000-000000000001','media-owner@example.test',now(),'{"role":"owner"}'),
 ('e1420000-0000-4000-8000-000000000002','media-other@example.test',now(),'{"role":"owner"}');
create temporary table media_state as select
 jsonb_build_object('title','Synthetic media fixture','description','Synthetic staged media database acceptance only.',
 'kind','residential','category','pg','city_id',c.id,'locality_id',x.id,'monthly_rent',5000,'security_deposit',0,
 'occupancy','Single','amenities','[]'::jsonb,'house_rules','[]'::jsonb,'availability','available_now','authorization_attested',true) snapshot,
 null::jsonb listing,null::jsonb revision,null::jsonb ticket,null::text raw_path
 from public.cities c join public.localities x on x.city_id=c.id where c.name='Meerut' and x.name='Daurli';
update media_state set listing=public.create_listing_draft('e1420000-0000-4000-8000-000000000001','stage42-media-fixture',snapshot);
update media_state set revision=public.transition_listing('e1420000-0000-4000-8000-000000000001',(listing->>'id')::uuid,
 (listing->>'version')::bigint,'save_revision',snapshot);
create function pg_temp.reserve_test(slot smallint,k text default null,actor uuid default 'e1420000-0000-4000-8000-000000000001') returns jsonb
language sql as $$ select public.reserve_media_upload(actor,(s.revision->>'revision_id')::uuid,l.version,r.version,
 'image/jpeg','jpg',100,slot,coalesce(k,gen_random_uuid()::text)) from media_state s join public.listings l on l.id=(s.listing->>'id')::uuid
 join public.listing_revisions r on r.id=(s.revision->>'revision_id')::uuid; $$;
select ok(not (select uploads_enabled from public.media_capacity where id),'new installs fail closed before operator/runtime readiness');
select throws_ok($$select pg_temp.reserve_test(0::smallint)$$,'55000','MEDIA_UPLOADS_UNAVAILABLE','reservation disabled until readiness');
update public.media_capacity set uploads_enabled=true,last_cleanup_at=now() where id;
select throws_ok($$select pg_temp.reserve_test(0::smallint,null,'e1420000-0000-4000-8000-000000000002')$$,
 '42501','AUTHORIZATION_DENIED','other owner cannot reserve this revision');
select ok(not has_function_privilege('authenticated','public.reserve_media_upload(uuid,uuid,bigint,bigint,text,text,integer,smallint,text)','EXECUTE'),
 'browser cannot impersonate actor through service-only reservation');
select ok(not has_table_privilege('service_role','public.media_uploads','INSERT'),'service clients must use guarded ticket writers');
update media_state set ticket=pg_temp.reserve_test(0::smallint,'test-idempotency-key');
update media_state set raw_path=ticket->>'raw_path';
select is((pg_temp.reserve_test(0::smallint,'test-idempotency-key')->>'id'),(select ticket->>'id' from media_state),'idempotent reservation returns the same ticket');
select throws_ok($$select pg_temp.reserve_test(1::smallint,'test-idempotency-key')$$,'23505','IDEMPOTENCY_KEY_REUSED','same key cannot change photo identity');
select is((select expires_at-created_at from public.media_uploads where id=(select (ticket->>'id')::uuid from media_state)),interval '10 minutes','capability expires after ten minutes');
select is((select count(*) from public.media_uploads),1::bigint,'replay never creates a second reservation');
set local role authenticated;
set local request.jwt.claim.sub='e1420000-0000-4000-8000-000000000001';
select throws_ok($$insert into storage.objects(bucket_id,name,owner_id)values('listing-media-quarantine','forged/raw.jpg',auth.uid()::text)$$,'42501',null,'arbitrary raw path is denied');
reset role;
insert into storage.objects(bucket_id,name,owner_id,metadata)
 select 'listing-media-quarantine',ticket->>'raw_path','e1420000-0000-4000-8000-000000000001','{"size":100,"mimetype":"image/jpeg"}' from media_state;
update media_state set ticket=public.begin_media_processing('e1420000-0000-4000-8000-000000000001',(ticket->>'id')::uuid,
 ((select private.media_versions((listing->>'id')::uuid,(revision->>'revision_id')::uuid))->>'listing_version')::bigint,
 ((select private.media_versions((listing->>'id')::uuid,(revision->>'revision_id')::uuid))->>'revision_version')::bigint);
select ok((select public.media_processing_context((ticket->>'id')::uuid,(ticket->>'lease_id')::uuid) is not null from media_state),'first worker atomically claims lease');
select ok((select public.media_processing_context((ticket->>'id')::uuid,(ticket->>'lease_id')::uuid) is null from media_state),'second worker cannot process same lease');
select throws_ok($$select public.complete_media_processing((ticket->>'id')::uuid,(ticket->>'lease_id')::uuid,
 '{"byte_size":100,"width":640,"height":480,"checksum":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
 '{"byte_size":50,"width":320,"height":240,"checksum":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}') from media_state$$,
 '23514','MEDIA_PROOF_INVALID','metadata cannot finalize before both physical object metadata records exist');
insert into storage.objects(bucket_id,name,metadata)
 select 'listing-media',case when v.kind='display' then u.display_path else u.thumbnail_path end,
 jsonb_build_object('size',case when v.kind='display' then 100 else 50 end,'mimetype','image/jpeg')
 from public.media_uploads u cross join(values('display'),('thumbnail'))v(kind);
select lives_ok($$select public.complete_media_processing((ticket->>'id')::uuid,(ticket->>'lease_id')::uuid,
 jsonb_build_object('byte_size',100,'width',640,'height',480,'checksum',repeat('a',64)),
 jsonb_build_object('byte_size',50,'width',320,'height',240,'checksum',repeat('a',64))) from media_state$$,'complete trusted lease records two variants');
select is((select count(*) from public.media_variants),2::bigint,'exactly two normalized variants');
select ok((select private.revision_photos_ready((revision->>'revision_id')::uuid) from media_state),'processed provenance permits submission');
select ok((select public.authorized_media_variant(null,(ticket->>'id')::uuid) is null from media_state),'pending media is not publicly signed');
select ok((select public.authorized_media_variant('e1420000-0000-4000-8000-000000000001',(ticket->>'id')::uuid,'thumbnail') is not null from media_state),'owner can review processed thumbnail');
select lives_ok($$select public.complete_media_processing((ticket->>'id')::uuid,(ticket->>'lease_id')::uuid,'{}','{}') from media_state$$,'completed lease replay does not duplicate media');
select ok(not public.can_upload_media((select raw_path from media_state)), 'raw upload path is no longer writable after finalization');
-- Count live reservations alongside the attached ready photo.
select pg_temp.reserve_test(n::smallint) from generate_series(1,4)n;
select throws_ok($$select pg_temp.reserve_test(0::smallint)$$,'54000','MEDIA_PHOTO_LIMIT','five attached/live reservations are an atomic maximum');
update public.media_capacity set byte_limit=1 where id;
update public.media_uploads set status='failed' where status='reserved';
select throws_ok($$select pg_temp.reserve_test(1::smallint)$$,'54000','MEDIA_CAPACITY_EXCEEDED','project budget includes existing bytes and worst-case reservation');
update public.media_capacity set byte_limit=50000000,last_cleanup_at=now()-interval '3 hours' where id;
select throws_ok($$select pg_temp.reserve_test(1::smallint)$$,'55000','MEDIA_UPLOADS_UNAVAILABLE','stale cleanup availability stops new work');
update public.media_capacity set last_cleanup_at=now() where id;
select ok((select private.media_delete_eligible('listing-media-quarantine',raw_path) from public.media_uploads where status='ready'),'successful raw source is immediately eligible for physical cleanup');
select ok(not (select private.media_delete_eligible('listing-media',display_path) from public.media_uploads where status='ready'),'current draft evidence has no premature deletion deadline');
update public.listing_media set deleted_at=now()-interval '31 days',retire_at=now()-interval '1 day';
select ok((select private.media_delete_eligible('listing-media',display_path) from public.media_uploads where status='ready'),'removed normalized evidence becomes eligible at deadline');
select private.hold_media((select (ticket->>'id')::uuid from media_state),'Synthetic authorized evidence review');
select ok(not (select private.media_delete_eligible('listing-media',display_path) from public.media_uploads where status='ready'),'authorized hold protects scrubbed evidence');
select ok((select private.media_delete_eligible('listing-media-quarantine',raw_path) from public.media_uploads where status='ready'),'hold never extends raw retention');
update public.media_holds set released_at=now();
select is(jsonb_array_length(public.claim_media_cleanup(100)),3,'cleanup claims raw and both derivative keys');
select throws_ok($$select private.hold_media((ticket->>'id')::uuid,'Late hold') from media_state$$,'55000','MEDIA_DELETION_STARTED','late hold cannot race an accepted physical deletion');
select ok(not has_function_privilege('authenticated','public.claim_media_cleanup(integer)','EXECUTE'),'only protected backend can physically clean media');
select * from finish();
rollback;
