begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/moderation.inc
\ir helpers/discovery.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1610000-0000-4000-8000-000000000001','discovery-owner@example.test',now(),'{"account_type":"owner"}');
insert into public.cities(id,name,state) values('e1610000-0000-4000-8000-000000000002','Méerut Synthetic','Synthetic');
insert into public.localities(id,city_id,name) values('e1610000-0000-4000-8000-000000000003','e1610000-0000-4000-8000-000000000002','Daurli Synthetic');
create temp table discovery_cases(label text,id uuid);
insert into discovery_cases select label,pg_temp.discovery_fixture('e1610000-0000-4000-8000-000000000001','discovery-'||label,body,published)
 from (values
 ('pg-a','{}'::jsonb,true),('pg-b','{"monthly_rent":6000,"meals":"Meals not included"}',true),
 ('room','{"category":"private_room","meals":"Meals available"}',true),
 ('apartment','{"category":"whole_apartment","monthly_rent":7000,"meals":null}',true),
 ('utf','{"city_id":"e1610000-0000-4000-8000-000000000002","locality_id":"e1610000-0000-4000-8000-000000000003","monthly_rent":8000}',true),
 ('shop','{"kind":"shop","category":"shop","monthly_rent":4000,"shop_category":"Stationery","business_hours":"Daytime","meals":null}',true),
 ('draft','{}',false))v(label,body,published);
insert into discovery_cases select 'pending',(pg_temp.queue_fixture('e1610000-0000-4000-8000-000000000001','discovery-pending',now(),'pg',true)->>'listing_id')::uuid;
grant select on discovery_cases to anon,authenticated;
select is((select count(*) from public.discover_listings()),6::bigint,'default browse is residential only');
select is((select count(*) from public.discover_listings(p_kind=>'shop')),1::bigint,'shop is a separate domain');
select is((select count(*) from public.discover_listings(p_category=>'pg')),4::bigint,'category filter uses approved snapshot');
select is((select count(*) from public.discover_listings(p_category=>'private_room')),1::bigint,'private rooms filter');
select is((select count(*) from public.discover_listings(p_category=>'whole_apartment')),1::bigint,'whole apartment filter');
select is((select count(*) from public.discover_listings(p_min_rent=>5000,p_max_rent=>5000)),3::bigint,'inclusive equal rent bounds');
select is((select count(*) from public.discover_listings(p_meals=>'included')),2::bigint,'included does not match not included or unknown');
select is((select count(*) from public.discover_listings(p_meals=>'not_included')),1::bigint,'exact not-included mapping');
select is((select count(*) from public.discover_listings(p_meals=>'available')),1::bigint,'exact available mapping');
select is((select count(*) from public.discover_listings(p_city_name=>'  MÉERUT SYNTHETIC  ',p_locality_name=>'Daurli Synthetic')),1::bigint,'exact normalized UTF8 city/locality names');
select is((select count(*) from public.discover_listings(p_city_id=>'e1610000-0000-4000-8000-000000000002',p_locality_id=>'e1610000-0000-4000-8000-000000000003')),1::bigint,'city/locality identifiers');
select is((select count(*) from public.discover_listings(p_city_name=>'absent')),0::bigint,'unknown city is an empty result');
select is((select count(*) from public.discover_listings(p_city_name=>'%')),0::bigint,'names are not wildcard SQL');
select is((select monthly_rent from public.discover_listings() where id=(select id from discovery_cases where label='pending')),5000,'pending rent never replaces approved rent');
select is((select locality_name from public.discover_listings() where id=(select id from discovery_cases where label='pending')),'Daurli','pending location never replaces approved location');
select is((select count(*) from public.discover_listings(p_min_rent=>8765)),0::bigint,'pending facts cannot be filtered or inferred');
select is((select array_agg(id) from public.discover_listings()),(select array_agg(l.id order by l.public_updated_at desc,l.id desc) from public.listings l join discovery_cases d using(id) where label not in('draft','shop')),'recent ties use stable UUID descending');
select is((select array_agg(id) from public.discover_listings(p_sort=>'rent_asc')),
 (select array_agg(l.id order by l.monthly_rent,l.id) from public.listings l join discovery_cases d using(id) where d.label not in('draft','shop')),'ascending rent ties use UUID ascending');
select is((select array_agg(id) from public.discover_listings(p_sort=>'rent_desc')),
 (select array_agg(l.id order by l.monthly_rent desc,l.id desc) from public.listings l join discovery_cases d using(id) where d.label not in('draft','shop')),'descending rent ties use UUID descending');
select is((select count(*) from public.discover_listings(p_before_time=>'2026-12-29T04:30:00.123456Z',p_before_id=>(select max(id::text)::uuid from discovery_cases where label not in('draft','shop','pending')))),4::bigint,'recent exact microsecond continuation excludes anchor and newer publication');
select is((select count(*) from public.discover_listings(p_sort=>'rent_asc',p_before_rent=>6000,p_before_id=>(select id from discovery_cases where label='pg-b'))),2::bigint,'ascending rent continuation');
select is((select count(*) from public.discover_listings(p_sort=>'rent_desc',p_before_rent=>6000,p_before_id=>(select id from discovery_cases where label='pg-b'))),3::bigint,'descending rent continuation');
select is((select count(*) from public.listing_filter_options()),2::bigint,'metadata only offers cities with eligible residential listings');
select is((select count(*) from public.listing_filter_options(p_kind=>'shop')),1::bigint,'metadata is domain separated');
select is((select count(*) from public.listing_filter_options(p_city_name=>'Meerut')),1::bigint,'pending-only locality is absent from catalog');
select is((select count(*) from public.listing_filter_options(p_city_name=>'absent')),0::bigint,'unknown metadata city returns empty localities');
select is((select count(*) from public.listing_filter_options(p_after_name=>'meerut',p_after_id=>(select id from public.cities where name='Meerut'))),1::bigint,'metadata keyset continuation');
select ok(not (to_jsonb(d) ?| array['owner_id','exact_address','broad_landmark','payload','storage_path','reviewed_by','review_reason','report_count']),'RPC projection has no privileged fields') from public.discover_listings()d;
select throws_ok('select * from public.discover_listings('||v||')','22023','INVALID_DISCOVERY_QUERY','invalid direct RPC query: '||v)
 from (values ('p_limit=>0'),('p_limit=>52'),('p_limit=>null'),('p_kind=>''all'''),('p_kind=>''shop'',p_category=>''pg'''),
 ('p_kind=>''residential'',p_category=>''shop'''),('p_min_rent=>2,p_max_rent=>1'),('p_max_rent=>10000001'),
 ('p_meals=>''unknown'''),('p_kind=>''shop'',p_meals=>''included'''),('p_sort=>''arbitrary sql'''),
 ('p_before_time=>''infinity'''),('p_before_id=>gen_random_uuid()'),('p_before_rent=>1'),
 ('p_city_id=>gen_random_uuid(),p_city_name=>''Meerut'''),('p_city_name=>'''''),
 ('p_locality_id=>gen_random_uuid(),p_locality_name=>''Daurli'''))q(v);
select throws_ok('select * from public.listing_filter_options('||v||')','22023','INVALID_DISCOVERY_QUERY','invalid direct metadata query: '||v)
 from (values ('p_kind=>''any'''),('p_limit=>52'),('p_city_name=>'''''),('p_after_name=>''meerut'''),('p_after_id=>gen_random_uuid()'))q(v);
select ok(has_function_privilege(actor,'public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text)','EXECUTE'),'safe browse RPC granted: '||actor) from unnest(array['anon','authenticated','service_role'])actor;
select ok(not has_function_privilege(actor,'private.discovery_query(text)','EXECUTE'),'SQL builder private: '||actor) from unnest(array['anon','authenticated','service_role'])actor;
set local role anon;
select is((select count(*) from public.discover_listings()),6::bigint,'actual anon SQL role sees approved residential projection');
select throws_ok('select * from public.listings','42501',null,'anon still cannot read base rows');
reset role;
-- Takedown dependencies apply immediately to all discovery surfaces.
update public.listings set status='hidden' where id=(select id from discovery_cases where label='utf');
select is((select count(*) from public.discover_listings(p_city_name=>'Méerut Synthetic')),0::bigint,'hidden content is absent');
select is((select count(*) from public.browse_listings(p_slug=>'discovery-utf')),0::bigint,'legacy detail remains hidden');
select is((select count(*) from public.listing_filter_options()),1::bigint,'hidden-only city disappears immediately');
select pg_temp.publish_fixture((select id from discovery_cases where label='utf'));
update public.cities set active=false where id='e1610000-0000-4000-8000-000000000002';
select is((select count(*) from public.discover_listings(p_city_name=>'Méerut Synthetic')),0::bigint,'inactive city is absent');
update public.cities set active=true where id='e1610000-0000-4000-8000-000000000002';
update public.localities set active=false where id='e1610000-0000-4000-8000-000000000003';
select is((select count(*) from public.discover_listings(p_city_name=>'Méerut Synthetic')),0::bigint,'inactive locality is absent');
update public.localities set active=true where id='e1610000-0000-4000-8000-000000000003';
update public.listing_media set moderation_state='rejected',approved=false where listing_id=(select id from discovery_cases where label='utf');
select is((select count(*) from public.discover_listings(p_city_name=>'Méerut Synthetic')),0::bigint,'revoked media removes listing from public discovery');
select is((select count(*) from public.listing_filter_options(p_city_name=>'Méerut Synthetic')),0::bigint,'revoked media removes locality metadata');
update public.profiles set status='suspended' where id='e1610000-0000-4000-8000-000000000001';
select is((select count(*) from public.discover_listings()),0::bigint,'inactive owner hides all residential content');
select is((select count(*) from public.discover_listings(p_kind=>'shop')),0::bigint,'inactive owner hides shop content');
select is((select count(*) from public.listing_filter_options()),0::bigint,'inactive owner leaves no visible metadata');
select * from finish();
rollback;
