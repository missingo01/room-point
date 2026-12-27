begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/moderation.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1510000-0000-4000-8000-000000000001','private-queue-owner@example.test',now(),'{"account_type":"owner","full_name":"PRIVATE OWNER CONTACT"}'),
 ('e1510000-0000-4000-8000-000000000002','queue-student@example.test',now(),'{}'),
 ('e1510000-0000-4000-8000-000000000003','queue-staff@example.test',now(),'{}'),
 ('e1510000-0000-4000-8000-000000000004','queue-admin@example.test',now(),'{}');
select private.grant_staff_membership('e1510000-0000-4000-8000-000000000003','moderator',null,'Synthetic queue reviewer','TEST-QUEUE');
select private.grant_staff_membership('e1510000-0000-4000-8000-000000000004','admin',null,'Synthetic queue admin','TEST-QUEUE');
create temp table queue_fixtures(name text primary key,body jsonb);
insert into queue_fixtures values
 ('first',pg_temp.queue_fixture('e1510000-0000-4000-8000-000000000001','queue-first','2026-12-27T01:00:00.123456Z')),
 ('tie',pg_temp.queue_fixture('e1510000-0000-4000-8000-000000000001','queue-tie','2026-12-27T01:00:00.123456Z','shop')),
 ('published',pg_temp.queue_fixture('e1510000-0000-4000-8000-000000000001','queue-published','2026-12-27T02:00:00Z','pg',true)),
 ('gone',pg_temp.queue_fixture('e1510000-0000-4000-8000-000000000001','queue-deleted','2026-12-27T03:00:00Z'));
update public.listings set deleted_at=now() where id=(select (body->>'listing_id')::uuid from queue_fixtures where name='gone');
insert into public.listing_reports(listing_id,reporter_id,category,explanation)
 select (body->>'listing_id')::uuid,'e1510000-0000-4000-8000-000000000002','other_concern','PRIVATE REPORT BODY'
 from queue_fixtures where name='published';
-- Legacy or unsubmitted records cannot supply a canonical safe queue snapshot.
insert into public.listing_revisions(listing_id,submitted_by,payload,status)
 select (body->>'listing_id')::uuid,'e1510000-0000-4000-8000-000000000001','{"private":"PRIVATE LEGACY"}','pending_review'
 from queue_fixtures where name='gone';
select ok(not has_function_privilege('anon','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE'),'anonymous RPC execution revoked');
select ok(not has_function_privilege('service_role','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE'),'service bypass cannot supply a queue actor');
select ok(has_function_privilege('authenticated','public.moderation_queue(integer,text,uuid,timestamptz,uuid)','EXECUTE'),'authenticated callers can reach the guarded RPC');
select ok(exists(select 1 from pg_indexes where indexname='revisions_pending_queue_idx'),'FIFO pending partial index exists');
set local role authenticated;
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000001',true);
select throws_ok('select * from public.moderation_queue()','42501','STAFF_REQUIRED','owner cannot enumerate queue');
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000002',true);
select throws_ok('select * from public.moderation_queue()','42501','STAFF_REQUIRED','student cannot enumerate queue');
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.moderation_queue()),3::bigint,'staff queue contains only eligible pending candidates');
select ok((select bool_and(owner_label='Property owner' and not is_own_listing) from public.moderation_queue()),'owner display is generic and self-review context is safe');
select ok((select bool_and(photo_total=1 and photo_ready=1 and photo_pending=0 and photo_failed=0) from public.moderation_queue()),'ready counts require complete processing provenance');
select is((select array_agg(revision_id order by submitted_at,revision_id) from public.moderation_queue(2)),
 (select array_agg(revision_id order by submitted_at,revision_id) from (select * from public.moderation_queue() order by submitted_at,revision_id limit 2) q),'FIFO tie order is stable');
select is((select count(*) from public.moderation_queue(51,'shop')),1::bigint,'shop queue is included and filterable');
select is((select count(*) from public.moderation_queue(51,'pg')),2::bigint,'residential category filter is explicit');
select is((select rent from public.moderation_queue() where listing_status='published'),8765,'queue rent is the candidate snapshot, not old public base');
select is((select title from public.moderation_queue() where listing_status='published'),'Changed pending candidate','pending edit of a published listing is queued');
select is((select locality from public.moderation_queue() where listing_status='published'),'Modipuram','candidate locality is used');
select is((select count(*) from public.moderation_queue(51,null,(select id from public.localities where name='Modipuram'))),1::bigint,'locality filter uses the candidate location');
select is((select count(*) from public.moderation_queue(51,null,null,'2026-12-27T01:00:00.123456Z',
 (select min(revision_id::text)::uuid from public.moderation_queue() where submitted_at='2026-12-27T01:00:00.123456Z'))),2::bigint,'microsecond cursor includes later tied revision exactly once');
select throws_ok('select * from public.moderation_queue(0)','22023','INVALID_MODERATION_QUERY','zero limit rejected');
select throws_ok('select * from public.moderation_queue(52)','22023','INVALID_MODERATION_QUERY','database caps page plus lookahead');
select throws_ok($$select * from public.moderation_queue(20,'private')$$,'22023','INVALID_MODERATION_QUERY','unknown category rejected');
select throws_ok($$select * from public.moderation_queue(20,null,null,now(),null)$$,'22023','INVALID_MODERATION_QUERY','partial cursor rejected');
select throws_ok($$select * from public.moderation_queue(20,null,null,'infinity','e1510000-0000-4000-8000-000000000001')$$,'22023','INVALID_MODERATION_QUERY','infinite cursor rejected');
select ok((select bool_and(not (to_jsonb(q) ?| array['owner_id','submitted_by','payload','display_name','email','report_count','reports','storage_path','review_reason'])) from public.moderation_queue() q),'database projection excludes personal/report/body/path fields');
select ok((select jsonb_agg(to_jsonb(q))::text not like '%PRIVATE%' from public.moderation_queue() q),'private canaries absent');
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000004',true);
select is((select count(*) from public.moderation_queue()),3::bigint,'active admins also read the queue');
reset role;
-- Losing a variant is pending/unproven, never reported as successfully ready.
delete from public.media_variants where media_id=(select (body->>'media_id')::uuid from queue_fixtures where name='first') and variant='thumbnail';
set local role authenticated;
select is((select sum(photo_pending) from public.moderation_queue()),1::bigint,'missing provenance is not labelled ready');
reset role;
update public.profiles set status='suspended' where id='e1510000-0000-4000-8000-000000000004';
set local role authenticated;
select throws_ok('select * from public.moderation_queue()','42501','STAFF_REQUIRED','suspended staff JWT loses access');
reset role;
update public.profiles set status='active' where id='e1510000-0000-4000-8000-000000000004';
update auth.users set banned_until=now()+interval '1 hour' where id='e1510000-0000-4000-8000-000000000004';
set local role authenticated;
select throws_ok('select * from public.moderation_queue()','42501','STAFF_REQUIRED','provider-banned staff JWT loses access');
reset role;
update auth.users set banned_until=null where id='e1510000-0000-4000-8000-000000000004';
select private.revoke_staff_membership((select id from public.staff_memberships where user_id='e1510000-0000-4000-8000-000000000004' and active),null,'Synthetic revocation','TEST-QUEUE');
set local role authenticated;
select throws_ok('select * from public.moderation_queue()','42501','STAFF_REQUIRED','revoked membership invalidates an existing JWT');
reset role;
select private.grant_staff_membership('e1510000-0000-4000-8000-000000000001','moderator',null,'Synthetic self-review context','TEST-QUEUE');
set local role authenticated;
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000001',true);
select ok((select bool_and(is_own_listing) from public.moderation_queue()),'staff owner receives only an informational own-listing flag');
reset role;
update public.profiles set status='suspended' where id='e1510000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','e1510000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.moderation_queue()),0::bigint,'inactive owners leave no actionable queue entries');
reset role;
update public.profiles set status='active' where id='e1510000-0000-4000-8000-000000000001';
update public.listing_media set deleted_at=now() where id=(select (body->>'media_id')::uuid from queue_fixtures where name='tie');
set local role authenticated;
select is((select sum(photo_total) from public.moderation_queue(51,'shop')),0::bigint,'deleted photos do not count as processed');
reset role;
select * from finish();
rollback;
