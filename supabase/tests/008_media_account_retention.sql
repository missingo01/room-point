begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 values('e1428000-0000-4000-8000-000000000001','media-deleted-owner@example.test',now(),'{"role":"owner"}');
insert into public.listings(id,owner_id,slug,category,title,city_id,locality_id,monthly_rent,description)
 select 'e1428000-0000-4000-8000-000000000002','e1428000-0000-4000-8000-000000000001','media-account-retention','pg',
 'Synthetic owner-deletion fixture',c.id,l.id,5000,'Synthetic media retention regression only.'
 from public.cities c join public.localities l on l.city_id=c.id where c.name='Meerut' and l.name='Daurli';
select pg_temp.publish_fixture('e1428000-0000-4000-8000-000000000002',null,'e1428000-0000-4000-8000-000000000003');
select ok(not private.media_delete_eligible('listing-media',storage_path),'active owner current publication is protected')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
update public.profiles set status='deleted',deleted_at=now() where id='e1428000-0000-4000-8000-000000000001';
select ok(not private.media_delete_eligible('listing-media',storage_path),'recent account deletion respects scrubbed-evidence retention')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
select ok(public.authorized_media_variant(null,id) is null,'deleted owner media is immediately non-public')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
update public.profiles set deleted_at=now()-interval '31 days' where id='e1428000-0000-4000-8000-000000000001';
select ok(private.media_delete_eligible('listing-media',storage_path),'historical publication pointer cannot retain deleted-owner media forever')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
select ok(private.media_delete_eligible('listing-media',thumbnail_path),'deleted-owner thumbnail has the same deadline')
 from public.media_uploads where id='e1428000-0000-4000-8000-000000000003';
select private.hold_media('e1428000-0000-4000-8000-000000000003','Synthetic authorized deletion evidence hold');
select ok(not private.media_delete_eligible('listing-media',storage_path),'authorized evidence hold still wins over expired account retention')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
select ok(private.media_delete_eligible('listing-media-quarantine',raw_path),'a hold still cannot extend raw retention')
 from public.media_uploads where id='e1428000-0000-4000-8000-000000000003';
update public.media_holds set released_at=now();
update public.profiles set status='active',deleted_at=null where id='e1428000-0000-4000-8000-000000000001';
update auth.users set deleted_at=now()-interval '31 days' where id='e1428000-0000-4000-8000-000000000001';
select ok(private.media_delete_eligible('listing-media',storage_path),'provider deletion marker alone also starts the deadline')
 from public.listing_media where id='e1428000-0000-4000-8000-000000000003';
select * from finish();
rollback;
