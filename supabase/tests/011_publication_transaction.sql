-- Stage 5.3: hosted-compatible rollback checks; every fixture and DDL rolls back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select ok(exists(select 1 from pg_trigger where tgrelid='public.listing_revisions'::regclass
 and tgname='revision_reviewable_approval' and tgenabled='O'),'both writers use the active revision approval trigger');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc
 where oid='private.guard_reviewable_approval()'::regprocedure),'approval guard is a fixed-search-path definer');
select ok(not has_function_privilege(actor,'private.guard_reviewable_approval()','EXECUTE'),
 'private approval guard is not an RPC for '||actor) from unnest(array['anon','authenticated','service_role']) actor;
\ir helpers/domain.inc
\ir helpers/moderation.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1530000-0000-4000-8000-000000000001','publication-owner@example.test',now(),'{"account_type":"owner","full_name":"Synthetic publication owner"}'),
 ('e1530000-0000-4000-8000-000000000002','publication-staff@example.test',now(),'{"account_type":"student","full_name":"Synthetic publication staff"}');
select private.grant_staff_membership('e1530000-0000-4000-8000-000000000002','moderator',null,
 'Synthetic publication policy acceptance','TEST-PUBLICATION-POLICY');
create temporary table publication_cases(name text primary key,writer text,body jsonb,before_state jsonb,result jsonb,
 checkpoint text default 'deferred');
insert into publication_cases(name,writer,body)
select writer||case when published then '-replacement' else '-initial' end,writer,
 pg_temp.queue_fixture('e1530000-0000-4000-8000-000000000001',
 'publication-policy-'||writer||case when published then '-replacement' else '-initial' end,now(),'pg',published)
from (values('jwt'),('legacy')) w(writer) cross join (values(false),(true)) s(published);
insert into publication_cases(name,writer,body,checkpoint)
select writer||'-suspended',writer,pg_temp.queue_fixture('e1530000-0000-4000-8000-000000000001',
 'publication-policy-'||writer||'-suspended',now()),'suspended' from (values('jwt'),('legacy')) w(writer);
create function pg_temp.publication_snapshot(p_listing uuid) returns jsonb language sql as $$
 select jsonb_build_object('listing',to_jsonb(l),
 'revisions',(select jsonb_agg(to_jsonb(r) order by r.id) from public.listing_revisions r where r.listing_id=l.id),
 'media',(select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.listing_id=l.id),
 'audit',(select jsonb_agg(to_jsonb(a) order by a.id) from public.audit_events a where a.target_id=l.id))
 from public.listings l where l.id=p_listing;
$$;
update publication_cases set before_state=pg_temp.publication_snapshot((body->>'listing_id')::uuid);
create function pg_temp.publication_call(p_name text) returns jsonb language plpgsql as $$
declare f pg_temp.publication_cases;l public.listings;r public.listing_revisions;v jsonb;
begin
 select * into strict f from pg_temp.publication_cases where name=p_name;
 -- Versions come from the pre-command snapshot, not an inaccessible base-table
 -- read by an otherwise unprivileged authenticated RPC caller.
 l.id:=(f.body->>'listing_id')::uuid;l.version:=(f.before_state->'listing'->>'version')::bigint;
 l.status:=f.before_state->'listing'->>'status';r.id:=(f.body->>'revision_id')::uuid;
 select (q->>'version')::bigint into r.version from jsonb_array_elements(f.before_state->'revisions') q
 where q->>'id'=r.id::text;
 if f.writer='jwt' then
   perform set_config('request.jwt.claim.sub','e1530000-0000-4000-8000-000000000002',true);
   v:=public.moderation_decision(l.id,r.id,l.version,r.version,l.status,'approve');
 else
   v:=public.transition_listing('e1530000-0000-4000-8000-000000000002',l.id,l.version,'approve',null,r.id,r.version);
 end if;
 -- Exercise the actual deferred publication constraint inside the savepoint so
 -- a failed final check rolls back media/decision/pointer/audit as one unit.
 set constraints all immediate;
 set constraints all deferred;
 return v;
exception when others then return jsonb_build_object('error',sqlstate);
end;$$;
grant select,update on publication_cases to authenticated,service_role;
create function pg_temp.invalidate_publication_proof() returns trigger language plpgsql as $$
begin
 if new.action='listing.approve' then
  update public.listing_media m set deleted_at=now() from pg_temp.publication_cases f
   where f.checkpoint='deferred' and new.target_id=(f.body->>'listing_id')::uuid
     and m.id=(f.body->>'media_id')::uuid;
 end if;
 return new;
end;$$;
create trigger zz_test_publication_proof after insert on public.audit_events
 for each row execute function pg_temp.invalidate_publication_proof();
set local role authenticated;
update publication_cases set result=pg_temp.publication_call(name) where writer='jwt' and checkpoint='deferred';
reset role;
set local role service_role;
update publication_cases set result=pg_temp.publication_call(name) where writer='legacy' and checkpoint='deferred';
reset role;
select is(result->>'error','23514','actual deferred proof failure rejects '||name)
 from publication_cases where checkpoint='deferred';
select is(pg_temp.publication_snapshot((body->>'listing_id')::uuid),before_state,
 'failed commit restores the exact listing/revisions/media/audit snapshot for '||name)
 from publication_cases where checkpoint='deferred';
drop trigger zz_test_publication_proof on public.audit_events;
update publication_cases set checkpoint='success' where checkpoint='deferred';
set local role authenticated;
update publication_cases set result=pg_temp.publication_call(name) where writer='jwt' and checkpoint='success';
reset role;
set local role service_role;
update publication_cases set result=pg_temp.publication_call(name) where writer='legacy' and checkpoint='success';
reset role;
select is(result->>'published_revision_id',body->>'revision_id','successful atomic pointer switch for '||name)
 from publication_cases where checkpoint='success';
select is((select count(*) from public.audit_events a where a.target_id=(f.body->>'listing_id')::uuid
 and a.action='listing.approve'),1::bigint,'successful publication writes exactly one decision audit for '||name)
 from publication_cases f where checkpoint='success';
update public.profiles set status='suspended' where id='e1530000-0000-4000-8000-000000000001';
set local role authenticated;
update publication_cases set result=pg_temp.publication_call(name) where writer='jwt' and checkpoint='suspended';
reset role;
set local role service_role;
update publication_cases set result=pg_temp.publication_call(name) where writer='legacy' and checkpoint='suspended';
reset role;
select is(result->>'error','55000','suspended owner cannot publish through '||writer)
 from publication_cases where checkpoint='suspended';
select is(pg_temp.publication_snapshot((body->>'listing_id')::uuid),before_state,
 'inactive owner denial writes no publication state through '||writer)
 from publication_cases where checkpoint='suspended';
select * from finish();
rollback;
