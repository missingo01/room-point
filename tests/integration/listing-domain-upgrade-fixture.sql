-- Only loaded on a disposable pre-Phase-3 database. Preserve legacy JSON verbatim.
insert into public.listings(id,owner_id,slug,category,title,city_id,locality_id,monthly_rent,description,status)
select 'e1309000-0000-4000-8000-000000000001','e1100000-0000-4000-8000-000000000001',
 'phase3-legacy-publication','pg','Legacy synthetic publication',city_id,locality_id,5000,
 'Synthetic legacy publication, missing modern attestation and image evidence.','published'
from public.listings where slug='stage1-synthetic-pg';
insert into public.listing_revisions(id,listing_id,submitted_by,payload,status)
values('e1309000-0000-4000-8000-000000000002','e1309000-0000-4000-8000-000000000001',
 'e1100000-0000-4000-8000-000000000001','{"legacy":"PRESERVE VERBATIM","title":"Unproven legacy review"}','approved');
