-- Synthetic operator fixtures only; never deployed as writers or production data.
create or replace function pg_temp.discovery_fixture(p_owner uuid,p_slug text,p_overrides jsonb default '{}',p_publish boolean default true,
 p_public_time timestamptz default '2026-12-29T04:30:00.123456Z')
returns uuid language plpgsql as $$
declare snapshot jsonb; lid uuid;
begin
 select jsonb_build_object('title','Synthetic discovery listing','description','Synthetic public discovery acceptance description.',
  'kind','residential','category','pg','city_id',c.id,'locality_id',x.id,'monthly_rent',5000,'security_deposit',0,
  'occupancy','Single','bedrooms','1','meals','Meals included','furnishing','Furnished',
  'amenities','[]'::jsonb,'house_rules','[]'::jsonb,'availability','available_now','authorization_attested',true)||p_overrides into snapshot
 from public.cities c join public.localities x on x.city_id=c.id where c.name='Meerut' and x.name='Daurli';
 lid:=(public.create_listing_draft(p_owner,p_slug,snapshot)->>'id')::uuid;
 if p_publish then perform pg_temp.publish_fixture(lid,p_public_time=>p_public_time); end if;
 return lid;
end;$$;
