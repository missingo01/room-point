begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1300000-0000-4000-8000-000000000001','domain-owner@example.test',now(),'{"role":"owner"}'),
 ('e1300000-0000-4000-8000-000000000002','domain-other@example.test',now(),'{"role":"owner"}'),
 ('e1300000-0000-4000-8000-000000000003','domain-reviewer@example.test',now(),'{}');
select private.grant_staff_membership('e1300000-0000-4000-8000-000000000003','moderator',null,'Synthetic domain review','TEST-DOMAIN');
create temporary table domain_state as select
 jsonb_build_object('title','Synthetic approved listing','description','Synthetic description for listing domain acceptance.',
 'kind','residential','category','pg','city_id',c.id,'locality_id',x.id,'monthly_rent',5000,
 'security_deposit',0,'occupancy','Single','amenities',jsonb_build_array('Water'),
 'house_rules',jsonb_build_array('Quiet hours'),'availability','available_now','authorization_attested',true) snapshot,
 null::uuid listing_id,null::uuid original_revision,null::timestamptz original_public_time
 from public.cities c join public.localities x on x.city_id=c.id where c.name='Meerut' and x.name='Daurli';
update domain_state set listing_id=(public.create_listing_draft('e1300000-0000-4000-8000-000000000001',
 'phase3-domain-acceptance',snapshot)->>'id')::uuid;
create function pg_temp.domain_command(action text,snapshot jsonb default null,reason text default null,
 actor uuid default 'e1300000-0000-4000-8000-000000000001') returns jsonb language plpgsql as $$
declare l public.listings; r public.listing_revisions;
begin
 select * into l from public.listings where id=(select listing_id from domain_state);
 select * into r from public.listing_revisions where listing_id=l.id order by revision_number desc limit 1;
 return public.transition_listing(actor,l.id,l.version,action,snapshot,
   case when action='save_revision' and r.status is distinct from 'draft' then null else r.id end,
   r.version,reason);
end;$$;
create function pg_temp.domain_reopen() returns jsonb language plpgsql as $$
declare l public.listings;r public.listing_revisions;
begin
 select * into strict l from public.listings where id=(select listing_id from domain_state);
 select * into strict r from public.listing_revisions where id=l.published_revision_id;
 perform set_config('request.jwt.claim.sub','e1300000-0000-4000-8000-000000000003',true);
 return public.moderation_decision(l.id,r.id,l.version,r.version,l.status,'reopen','Synthetic explicit staff reopening');
end;$$;
create function pg_temp.add_domain_photo() returns void language plpgsql as $$
declare media uuid;
begin
 insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,
  processing_state,width,height,checksum)
 select listing_id,id,submitted_by,'synthetic-domain/'||id||'.jpg','image/jpeg',100,
  'ready',640,480,repeat('b',64) from public.listing_revisions
 where listing_id=(select listing_id from domain_state) and status='draft' returning id into media;
 perform pg_temp.attest_media_fixture(media);
end;
$$;
select ok(not has_table_privilege('anon','public.listings','SELECT'),'anonymous base-table access revoked');
select ok(has_table_privilege('anon','public.public_listings','SELECT'),'anonymous explicit projection is granted');
select ok(not has_function_privilege('authenticated','public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text)','EXECUTE'),
 'browser JWT cannot impersonate an actor at the service-only domain boundary');
select throws_ok($$select public.create_listing_draft('e1300000-0000-4000-8000-000000000002','bad-snapshot',
 (select snapshot||'{"exact_address":"PRIVATE"}' from domain_state))$$,'22023','INVALID_LISTING_SNAPSHOT','unknown/private fields rejected');
select ok(not private.valid_listing_snapshot((select snapshot||'{"authorization_attested":false}' from domain_state)),'attestation required');
select ok(not private.valid_listing_snapshot((select snapshot||'{"monthly_rent":0}' from domain_state)),'positive integer rent required');
select ok(not private.valid_listing_snapshot((select snapshot||'{"amenities":[1]}' from domain_state)),'array item types enforced');
select ok(private.valid_listing_snapshot((select snapshot||'{"kind":"shop","category":"shop","shop_category":"Stationery","business_hours":"Daytime"}' from domain_state)),
 'shops have a separate validated kind and required commercial fields');
select ok(not private.valid_listing_snapshot((select snapshot||'{"kind":"shop","category":"shop"}' from domain_state)),
 'commercial snapshots require shop fields');
select throws_ok($$select public.create_listing_draft('e1300000-0000-4000-8000-000000000001',
 'phase3-domain-acceptance',(select snapshot from domain_state))$$,'23505',null,'global slug uniqueness reserves identity across lifecycle states');
update public.localities set active=false where id=(select (snapshot->>'locality_id')::uuid from domain_state);
select throws_ok($$select public.create_listing_draft('e1300000-0000-4000-8000-000000000001',
 'inactive-locality',(select snapshot from domain_state))$$,'22023','LOCATION_NOT_ALLOWED','inactive locality is not accepted');
update public.localities set active=true where id=(select (snapshot->>'locality_id')::uuid from domain_state);
insert into public.cities(id,name,state) values('e1300000-0000-4000-8000-000000000088','  Synthetic   Other City  ','Synthetic');
select is((select normalized_name from public.cities where id='e1300000-0000-4000-8000-000000000088'),'synthetic other city','location normalization is generated consistently');
select throws_ok($$select public.create_listing_draft('e1300000-0000-4000-8000-000000000001',
 'cross-city-locality',(select snapshot||'{"city_id":"e1300000-0000-4000-8000-000000000088"}' from domain_state))$$,
 '22023','LOCATION_NOT_ALLOWED','locality must belong to the selected city');
select throws_ok($$update public.listings set owner_id='e1300000-0000-4000-8000-000000000002'
 where id=(select listing_id from domain_state)$$,'23514','LISTING_OWNER_IMMUTABLE','owner is immutable even in SQL');
select throws_ok($$select public.transition_listing('e1300000-0000-4000-8000-000000000001',
 (select listing_id from domain_state),0,'save_revision',(select snapshot from domain_state))$$,
 '22023','REQUEST_VERSION_REQUIRED','invalid/missing version rejected');
select lives_ok($$select pg_temp.domain_command('save_revision',(select snapshot from domain_state))$$,'owner saves versioned snapshot');
select throws_ok($$select pg_temp.domain_command('submit')$$,'23514','PHOTOS_NOT_READY','empty photo set cannot be submitted');
select pg_temp.add_domain_photo();
update public.listing_media set processing_state='failed' where listing_id=(select listing_id from domain_state);
select throws_ok($$select pg_temp.domain_command('submit')$$,'23514','PHOTOS_NOT_READY','failed processing cannot enter review');
update public.listing_media set processing_state='ready' where listing_id=(select listing_id from domain_state);
select lives_ok($$select pg_temp.domain_command('submit')$$,'owner submits validated photos and attestation');
select throws_ok($$update public.listing_revisions set payload=payload||'{"title":"Undetected replacement"}'
 where listing_id=(select listing_id from domain_state)$$,'23514','SUBMITTED_REVISION_IMMUTABLE','submitted snapshot cannot be overwritten');
select throws_ok($$update public.listing_media set storage_path='replacement.jpg'
 where listing_id=(select listing_id from domain_state)$$,'23514','SUBMITTED_PHOTO_IMMUTABLE','submitted photo identity cannot be overwritten');
select is((select count(*) from public.public_listings where slug='phase3-domain-acceptance'),0::bigint,'pending initial revision is private');
select throws_ok($$select pg_temp.domain_command('approve')$$,'42501','AUTHORIZATION_DENIED','owner cannot self-approve');
select lives_ok($$select pg_temp.domain_command('approve',null,null,'e1300000-0000-4000-8000-000000000003')$$,'independent moderator approves');
set constraints all immediate;
set constraints all deferred;
update domain_state set original_revision=(select published_revision_id from public.listings where id=listing_id),
 original_public_time=(select public_updated_at from public.listings where id=listing_id);
select is((select title from public.public_listings where slug='phase3-domain-acceptance'),'Synthetic approved listing','approved snapshot is public');
select throws_ok($$do $t$begin
 insert into public.listings(owner_id,slug,kind,category,title,description,city_id,locality_id,monthly_rent,status,published_revision_id)
 select owner_id,'borrowed-approved-revision',kind,category,title,description,city_id,locality_id,monthly_rent,'published',published_revision_id
 from public.listings where id=(select listing_id from domain_state);
 set constraints all immediate;
end;$t$;$$,'23503',null,'a published revision cannot be borrowed from another listing');
select ok((select cardinality(approved_photo_ids)=1 from public.public_listings where slug='phase3-domain-acceptance'),'public media references are IDs');
select ok(not exists(select 1 from information_schema.columns where table_schema='public' and table_name='public_listings'
 and column_name in ('owner_id','payload','storage_path','reviewed_by','review_reason','rejection_reason','broad_landmark','exact_address')),'projection excludes private columns');
select throws_ok($$update public.listings set category='private_room' where id=(select listing_id from domain_state)$$,
 '23514','PUBLISHED_CONTENT_REQUIRES_REVISION','category cannot change in place');
select lives_ok($$select pg_temp.domain_command('save_revision',(select snapshot||'{"title":"PRIVATE PENDING CANARY"}' from domain_state))$$,'published edits create a separate draft');
select throws_ok($$do $t$begin
 update public.listings set published_revision_id=(select id from public.listing_revisions
 where listing_id=(select listing_id from domain_state) and status='draft') where id=(select listing_id from domain_state);
 set constraints all immediate;
end;$t$;$$,'23514','INVALID_PUBLISHED_REVISION','unapproved same-listing revision cannot be selected for publication');
select pg_temp.add_domain_photo();
select pg_temp.domain_command('submit');
select is((select title from public.public_listings where slug='phase3-domain-acceptance'),'Synthetic approved listing','pending edit leaves public content unchanged');
select ok((select l.published_revision_id=s.original_revision and l.public_updated_at=s.original_public_time
 from public.listings l join domain_state s on s.listing_id=l.id),'pending edit preserves pointer and public sort time');
select pg_temp.domain_command('reject',null,'Synthetic correction requested','e1300000-0000-4000-8000-000000000003');
select is((select title from public.public_listings where slug='phase3-domain-acceptance'),'Synthetic approved listing','rejected edit leaves public content unchanged');
select pg_temp.domain_command('pause');
select is((select count(*) from public.public_listings where slug='phase3-domain-acceptance'),0::bigint,'paused listing is private');
select throws_ok($$update public.listings set status='published' where id=(select listing_id from domain_state)$$,
 '23514','FRESH_REVIEW_REQUIRED','reopening requires a different approved revision');
select throws_ok($$do $t$begin
 update public.listings set status='pending_review' where id=(select listing_id from domain_state);
 update public.listings set status='published' where id=(select listing_id from domain_state);
end;$t$;$$,'23514','FRESH_REVIEW_REQUIRED','an intermediate state cannot bypass the fresh-review rule');
select pg_temp.domain_command('save_revision',(select snapshot||'{"category":"private_room","title":"New approved room snapshot"}' from domain_state));
select pg_temp.add_domain_photo();
select pg_temp.domain_command('submit');
select pg_temp.domain_command('approve',null,null,'e1300000-0000-4000-8000-000000000003');
select is((select category from public.public_listings where slug='phase3-domain-acceptance'),'private_room','category change publishes only after a fresh review');
select pg_temp.domain_command('hide',null,'Synthetic moderation hide','e1300000-0000-4000-8000-000000000003');
select is((select count(*) from public.public_listings where slug='phase3-domain-acceptance'),0::bigint,'hidden listing is private');
select pg_temp.domain_command('save_revision',(select snapshot from domain_state));
select pg_temp.add_domain_photo();
select pg_temp.domain_reopen();
select pg_temp.domain_command('submit');
select pg_temp.domain_command('approve',null,null,'e1300000-0000-4000-8000-000000000003');
select pg_temp.domain_command('unavailable');
select is((select count(*) from public.public_listings where slug='phase3-domain-acceptance'),0::bigint,'unavailable listing is private');
select pg_temp.domain_command('archive');
select is((select count(*) from public.public_listings where slug='phase3-domain-acceptance'),0::bigint,'archived listing is private');
select throws_ok($$select pg_temp.domain_command('save_revision',(select snapshot from domain_state))$$,'55000','STATE_NOT_ALLOWED','archived is terminal');
select ok((select count(*)>=16 from public.audit_events where target_id=(select listing_id from domain_state)),
 'transactional transitions emit audit records');
select is((select count(*) from public.listing_revisions where listing_id=(select listing_id from domain_state)),4::bigint,
 'successive versions are retained instead of overwritten');
select * from finish();
rollback;
