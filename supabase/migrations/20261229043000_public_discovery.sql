-- Stage 6.1: typed anonymous discovery. Keep the earlier RPC for accepted clients.
create index listings_discovery_recent_idx on public.listings(kind,public_updated_at desc,id desc)
 where status='published' and deleted_at is null;
create index listings_discovery_rent_idx on public.listings(kind,monthly_rent,id)
 where status='published' and deleted_at is null;

create function private.discovery_query(p_sort text) returns text
language plpgsql immutable set search_path='' as $$
declare ordering text; continuation text;
begin
 if p_sort='recent' then
  ordering:='l.public_updated_at desc,l.id desc'; continuation:='(l.public_updated_at,l.id)<($8::timestamptz,$10::uuid)';
 elsif p_sort='rent_asc' then
  ordering:='l.monthly_rent asc,l.id asc'; continuation:='(l.monthly_rent,l.id)>($9::integer,$10::uuid)';
 elsif p_sort='rent_desc' then
  ordering:='l.monthly_rent desc,l.id desc'; continuation:='(l.monthly_rent,l.id)<($9::integer,$10::uuid)';
 else raise exception using errcode='22023',message='INVALID_DISCOVERY_QUERY'; end if;
 -- Only the branches above supply SQL syntax. Every caller value is bound.
 return $query$
select l.id,l.slug,l.kind,l.category,r.payload->>'title',l.city_id,l.locality_id,c.name,x.name,
 (r.payload->>'monthly_rent')::integer,(r.payload->>'security_deposit')::integer,
 r.payload->>'occupancy',r.payload->>'bedrooms',r.payload->>'meals',r.payload->>'furnishing',
 r.payload->'amenities',r.payload->'house_rules',r.payload->>'availability',
 (r.payload->>'available_from')::date,r.payload->>'description',r.payload->>'shop_category',
 r.payload->>'business_hours',true,l.public_updated_at,
 array(select m.id from public.listing_media m where m.revision_id=r.id and m.deleted_at is null
   and m.processing_state='ready' and m.approved and m.moderation_state='approved' order by m.sort_order,m.id)
from public.listings l join public.listing_revisions r on r.id=l.published_revision_id and r.listing_id=l.id
join public.cities c on c.id=l.city_id join public.localities x on x.id=l.locality_id
where l.status='published' and l.deleted_at is null and private.public_listing(l.id)
 and l.kind=$1::text and ($2::text is null or l.category=$2)
 and ($3::uuid is null or l.city_id=$3) and ($4::uuid is null or l.locality_id=$4)
 and ($5::integer is null or l.monthly_rent >= $5) and ($6::integer is null or l.monthly_rent <= $6)
 and ($7::text is null or lower(btrim(r.payload->>'meals'))=case $7
   when 'included' then 'meals included' when 'available' then 'meals available' else 'meals not included' end)
 and ($12::text is null or c.normalized_name=lower(regexp_replace(btrim($12),'\s+',' ','g')))
 and ($13::text is null or x.normalized_name=lower(regexp_replace(btrim($13),'\s+',' ','g')))
 and ($10::uuid is null or $query$||continuation||') order by '||ordering||' limit $11::integer';
end;$$;

create function public.discover_listings(p_limit integer default 20,p_kind text default 'residential',p_category text default null,
 p_city_id uuid default null,p_locality_id uuid default null,p_min_rent integer default null,p_max_rent integer default null,
 p_meals text default null,p_sort text default 'recent',p_before_time timestamptz default null,
 p_before_rent integer default null,p_before_id uuid default null,p_city_name text default null,p_locality_name text default null)
returns setof public.public_listings language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 51 or p_kind is null or p_kind not in ('residential','shop')
  or (p_category is not null and ((p_kind='shop' and p_category<>'shop') or
    (p_kind='residential' and p_category not in ('pg','private_room','whole_apartment'))))
  or p_sort is null or p_sort not in ('recent','rent_asc','rent_desc')
  or (p_min_rent is not null and p_min_rent not between 0 and 10000000)
  or (p_max_rent is not null and p_max_rent not between 0 and 10000000)
  or (p_min_rent is not null and p_max_rent is not null and p_min_rent>p_max_rent)
  or (p_meals is not null and (p_kind='shop' or p_meals not in ('included','available','not_included')))
  or (p_city_id is not null and p_city_name is not null) or (p_locality_id is not null and p_locality_name is not null)
  or (p_city_name is not null and char_length(btrim(p_city_name)) not between 1 and 120)
  or (p_locality_name is not null and char_length(btrim(p_locality_name)) not between 1 and 120)
  or (p_before_id is null and (p_before_time is not null or p_before_rent is not null))
  or (p_before_id is not null and ((p_sort='recent' and (p_before_time is null or p_before_rent is not null))
    or (p_sort<>'recent' and (p_before_time is not null or p_before_rent is null))))
  or not coalesce(isfinite(p_before_time),true)
  or (p_before_rent is not null and p_before_rent not between 1 and 10000000) then
  raise exception using errcode='22023',message='INVALID_DISCOVERY_QUERY'; end if;
 return query execute private.discovery_query(p_sort) using p_kind,p_category,p_city_id,p_locality_id,
  p_min_rent,p_max_rent,p_meals,p_before_time,p_before_rent,p_before_id,p_limit,p_city_name,p_locality_name;
end;$$;

create function public.listing_filter_options(p_kind text default 'residential',p_city_id uuid default null,p_city_name text default null,
 p_limit integer default 20,p_after_name text default null,p_after_id uuid default null)
returns table(id uuid,name text,city_id uuid,state text,sort_name text)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_kind is null or p_kind not in ('residential','shop') or p_limit is null or p_limit not between 1 and 51
  or (p_city_id is not null and p_city_name is not null)
  or (p_city_name is not null and char_length(btrim(p_city_name)) not between 1 and 120)
  or ((p_after_name is null)<>(p_after_id is null))
  or (p_after_name is not null and char_length(p_after_name) not between 1 and 120) then
  raise exception using errcode='22023',message='INVALID_DISCOVERY_QUERY'; end if;
 if p_city_id is null and p_city_name is null then
  return query select c.id,c.name,null::uuid,c.state,c.normalized_name from public.cities c
   where c.active and exists(select 1 from public.listings l where l.city_id=c.id and l.kind=p_kind
     and l.status='published' and l.deleted_at is null and private.public_listing(l.id))
    and (p_after_name is null or (c.normalized_name,c.id)>(p_after_name,p_after_id))
   order by c.normalized_name,c.id limit p_limit;
 else
  return query select x.id,x.name,x.city_id,null::text,x.normalized_name
   from public.localities x join public.cities c on c.id=x.city_id
   where x.active and c.active and (p_city_id is null or c.id=p_city_id)
    and (p_city_name is null or c.normalized_name=lower(regexp_replace(btrim(p_city_name),'\s+',' ','g')))
    and exists(select 1 from public.listings l where l.locality_id=x.id and l.city_id=c.id and l.kind=p_kind
      and l.status='published' and l.deleted_at is null and private.public_listing(l.id))
    and (p_after_name is null or (x.normalized_name,x.id)>(p_after_name,p_after_id))
   order by x.normalized_name,x.id limit p_limit;
 end if;
end;$$;
revoke all on function private.discovery_query(text) from public,anon,authenticated,service_role;
revoke all on function public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text),
 public.listing_filter_options(text,uuid,text,integer,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text),
 public.listing_filter_options(text,uuid,text,integer,text,uuid) to anon,authenticated,service_role;
