-- Deliberately valid pre-7.1 history with no provable creation-time revision.
-- Every row is synthetic and exists only in the disposable upgrade rehearsal.
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select ('e1719000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 'stage71-upgrade-'||n||'@example.test',now(),'{}' from generate_series(1,4)n;
insert into public.enquiries(id,listing_id,student_id,owner_id,message,state,created_at,updated_at,closed_at)
select ('e1719100-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,l.id,
 ('e1719000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,l.owner_id,
 case when n=2 then null else '  Synthetic original enquiry '||n||' must survive verbatim.  ' end,
 case when n=1 then 'replied' when n in(2,4) then 'closed' else 'open' end,
 '2026-01-01T00:00:00Z','2026-01-04T00:00:00Z',
 case when n in(2,4) then '2026-01-04T00:00:00Z'::timestamptz else null end
from public.listings l cross join generate_series(1,4)n where l.slug='stage1-synthetic-pg';
insert into public.enquiry_replies(id,enquiry_id,owner_id,message,created_at)
select ('e1719200-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 ('e1719100-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,l.owner_id,
 case when n=4 then null else 'Synthetic original owner reply must survive verbatim.' end,
 '2026-01-02T00:00:00Z' from public.listings l cross join(values(1),(4))f(n) where l.slug='stage1-synthetic-pg';
insert into public.idempotency_keys(user_id,scope,key,request_hash,response_status,response_body)
values('e1719000-0000-4000-8000-000000000001','create_enquiry','stage71-upgrade-key','synthetic-stage71-hash',201,
 '{"id":"e1719100-0000-4000-8000-000000000001","state":"open","version":1}');
