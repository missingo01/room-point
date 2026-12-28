-- Stage 5.4: synthetic revision lifecycle, private owner feedback and immutable
-- history. Fixtures, test helpers and attempted mutations all roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/moderation.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1540000-0000-4000-8000-000000000001','revision-owner@example.test',now(),'{"account_type":"owner"}'),
 ('e1540000-0000-4000-8000-000000000002','revision-other@example.test',now(),'{"account_type":"owner"}'),
 ('e1540000-0000-4000-8000-000000000003','revision-student@example.test',now(),'{"account_type":"student"}'),
 ('e1540000-0000-4000-8000-000000000004','revision-staff@example.test',now(),'{"account_type":"student"}');
select private.grant_staff_membership('e1540000-0000-4000-8000-000000000004','moderator',null,
 'Synthetic revision safety acceptance','TEST-REVISION-SAFETY');
create temporary table revision_cases(name text primary key,body jsonb,public_before jsonb,original_revision uuid,
 original_payload jsonb,before_state jsonb);
insert into revision_cases(name,body)
select category,pg_temp.queue_fixture('e1540000-0000-4000-8000-000000000001',
 'revision-safety-'||category,now(),category,true) from (values('pg'),('shop')) c(category);
create function pg_temp.revision_state(p_listing uuid) returns jsonb language sql as $$
 select jsonb_build_object('listing',to_jsonb(l),
 'revisions',(select jsonb_agg(to_jsonb(r) order by r.id) from public.listing_revisions r where r.listing_id=l.id),
 'media',(select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.listing_id=l.id),
 'audit',(select jsonb_agg(to_jsonb(a) order by a.id) from public.audit_events a where a.target_id=l.id))
 from public.listings l where l.id=p_listing;
$$;
create function pg_temp.revision_command(p_name text,p_action text,p_reason text default null) returns jsonb
language plpgsql as $$
declare l public.listings;r public.listing_revisions;snapshot jsonb;
begin
 select * into strict l from public.listings where id=(select (body->>'listing_id')::uuid from revision_cases where name=p_name);
 select * into strict r from public.listing_revisions where listing_id=l.id order by revision_number desc limit 1;
 if p_action='save_revision' then snapshot:=r.payload||'{"title":"Private fresh revision","monthly_rent":9900}'::jsonb; end if;
 return public.transition_listing(case when p_action in('approve','reject','hide','reopen')
  then 'e1540000-0000-4000-8000-000000000004'::uuid else l.owner_id end,
  l.id,l.version,p_action,snapshot,
  case when p_action='save_revision' and r.status<>'draft' then null else r.id end,r.version,p_reason);
end;$$;
create function pg_temp.revision_reopen(p_name text) returns jsonb language plpgsql as $$
declare l public.listings;r public.listing_revisions;
begin
 select * into strict l from public.listings where id=(select (body->>'listing_id')::uuid from revision_cases where name=p_name);
 select * into strict r from public.listing_revisions where id=l.published_revision_id;
 return public.moderation_decision(l.id,r.id,l.version,r.version,l.status,'reopen','Synthetic explicit staff reopening');
end;$$;
-- Savepoint wrapper: an unexpectedly successful denied operation is rolled
-- back too, so a regression cannot poison later assertions or leave fixtures.
create function pg_temp.revision_denial(p_sql text) returns text language plpgsql as $$
begin
 execute p_sql;
 raise exception using errcode='P9999',message='UNEXPECTED_SUCCESS';
exception when others then return sqlstate;
end;$$;
update revision_cases f set original_revision=l.published_revision_id,original_payload=r.payload,
 public_before=(select to_jsonb(p) from public.public_listings p where p.id=l.id)
from public.listings l join public.listing_revisions r on r.id=l.published_revision_id
where l.id=(f.body->>'listing_id')::uuid;
select is((select to_jsonb(p) from public.public_listings p where p.id=(f.body->>'listing_id')::uuid),public_before,
 'pending revision preserves the entire approved public projection: '||name) from revision_cases f;
select isnt(original_revision,(body->>'revision_id')::uuid,'pending revision never replaces the public pointer: '||name) from revision_cases;
select is((select monthly_rent from public.public_listings where id=(f.body->>'listing_id')::uuid),5000,
 'pending proposal rent is not public: '||name) from revision_cases f;
select pg_temp.revision_command(name,'reject','PRIVATE OWNER CORRECTION REQUIRED') from revision_cases;
select is((select to_jsonb(p) from public.public_listings p where p.id=(f.body->>'listing_id')::uuid),public_before,
 'rejected proposal preserves projection and public sort time: '||name) from revision_cases f;
select is((select status from public.listing_revisions where id=(f.body->>'revision_id')::uuid),'rejected',
 'rejection is durable on the candidate: '||name) from revision_cases f;
grant select on revision_cases to authenticated,anon;
set local role authenticated;
select set_config('request.jwt.claim.sub','e1540000-0000-4000-8000-000000000001',true);
select is((select review_reason from public.listing_revisions where id=(f.body->>'revision_id')::uuid),
 'PRIVATE OWNER CORRECTION REQUIRED','owning account can read exact rejection feedback: '||name) from revision_cases f;
select set_config('request.jwt.claim.sub','e1540000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.listing_revisions where id=(f.body->>'revision_id')::uuid),0::bigint,
 'another owner cannot read rejection or candidate payload: '||name) from revision_cases f;
select set_config('request.jwt.claim.sub','e1540000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.listing_revisions where id=(f.body->>'revision_id')::uuid),0::bigint,
 'student cannot read rejection or candidate payload: '||name) from revision_cases f;
reset role;
select pg_temp.revision_command(name,'hide','Synthetic safety takedown') from revision_cases;
select pg_temp.revision_command(name,'save_revision') from revision_cases;
insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
select r.listing_id,r.id,r.submitted_by,'synthetic-revision-safety/'||r.id,'image/jpeg',100
from public.listing_revisions r join revision_cases f on r.listing_id=(f.body->>'listing_id')::uuid where r.status='draft';
select pg_temp.attest_media_fixture(m.id) from public.listing_media m join revision_cases f
 on m.listing_id=(f.body->>'listing_id')::uuid join public.listing_revisions r on r.id=m.revision_id where r.status='draft';
update revision_cases set before_state=pg_temp.revision_state((body->>'listing_id')::uuid);
select is(pg_temp.revision_denial(format('select pg_temp.revision_command(%L,%L)',name,'submit')),'55000',
 'hidden owner cannot bypass explicit staff reopening by submitting a draft: '||name) from revision_cases;
select is(pg_temp.revision_state((body->>'listing_id')::uuid),before_state,
 'blocked hidden resubmission changes no revision, pointer or audit: '||name) from revision_cases;
select is(pg_temp.revision_denial(format($sql$insert into public.listing_revisions
 (listing_id,submitted_by,payload,status,schema_version,attested_at,submitted_at)
 select listing_id,submitted_by,payload,'pending_review',1,now(),now() from public.listing_revisions where id=%L$sql$,
 body->>'revision_id')),'55000','direct pending insertion cannot evade the hidden-parent rule: '||name) from revision_cases;
select is((select count(*) from public.public_listings where id=(f.body->>'listing_id')::uuid),0::bigint,
 'hidden parent stays absent after denied owner actions: '||name) from revision_cases f;
-- The moderator restores only to paused. The owner then submits a fresh draft;
-- a separate independent review is still required to make it public again.
set local role authenticated;
select set_config('request.jwt.claim.sub','e1540000-0000-4000-8000-000000000004',true);
select lives_ok(format('select pg_temp.revision_reopen(%L)',name),'live independent staff explicitly reopens: '||name) from revision_cases;
reset role;
select is((select count(*) from public.public_listings where id=(f.body->>'listing_id')::uuid),0::bigint,
 'paused restore never reuses old publication: '||name) from revision_cases f;
select lives_ok(format('select pg_temp.revision_command(%L,%L)',name,'submit'),
 'fresh owner submission is permitted after explicit reopening: '||name) from revision_cases;
select is((select count(*) from public.public_listings where id=(f.body->>'listing_id')::uuid),0::bigint,
 'fresh pending revision remains private until approval: '||name) from revision_cases f;
select lives_ok(format('select pg_temp.revision_command(%L,%L)',name,'approve'),
 'independent reviewer completes the new publication flow: '||name) from revision_cases;
select isnt((select published_revision_id from public.listings where id=(f.body->>'listing_id')::uuid),original_revision,
 'reopening switches to a newly approved pointer: '||name) from revision_cases f;
select is((select monthly_rent from public.public_listings where id=(f.body->>'listing_id')::uuid),9900,
 'only the newly approved fresh snapshot is public: '||name) from revision_cases f;
select is((select payload from public.listing_revisions where id=f.original_revision),original_payload,
 'historical approved snapshot remains immutable after replacement: '||name) from revision_cases f;
update revision_cases set before_state=pg_temp.revision_state((body->>'listing_id')::uuid);
select is(pg_temp.revision_denial(format('update public.listing_revisions set %s where id=%L',mutation,original_revision)),
 '23514','approved snapshot/identity/decision cannot be edited: '||name||' / '||label)
from revision_cases cross join (values
 ('payload',$mutation$payload=payload||'{"title":"UNREVIEWED"}'::jsonb$mutation$),
 ('state',$mutation$status='draft'$mutation$),('id','id=gen_random_uuid()'),
 ('number','revision_number=revision_number+99'),('created','created_at=created_at-interval ''1 day'''),
 ('attestation','attested_at=attested_at-interval ''1 day'''),('submission','submitted_at=submitted_at-interval ''1 day'''),
 ('review time','reviewed_at=reviewed_at-interval ''1 day'''),('approval time','approved_at=approved_at-interval ''1 day'''),
 ('reason',$mutation$review_reason='UNREVIEWED'$mutation$),
 ('reviewer',$mutation$reviewed_by='e1540000-0000-4000-8000-000000000001'$mutation$),
 ('owner',$mutation$submitted_by='e1540000-0000-4000-8000-000000000002'$mutation$)
) edits(label,mutation);
select is(pg_temp.revision_state((body->>'listing_id')::uuid),before_state,
 'all denied approved-history edits preserve complete state: '||name) from revision_cases;
-- UUID identity stays stable even for an otherwise editable draft with no
-- referencing photo/FK yet. Rejection/correction creates new rows, not aliases.
select pg_temp.revision_command(name,'save_revision') from revision_cases;
update revision_cases set before_state=pg_temp.revision_state((body->>'listing_id')::uuid);
select is(pg_temp.revision_denial(format('update public.listing_revisions set id=gen_random_uuid() where listing_id=%L and status=%L',
 body->>'listing_id','draft')),'23514','canonical draft identity cannot be renamed before attaching media: '||name) from revision_cases;
select is(pg_temp.revision_state((body->>'listing_id')::uuid),before_state,
 'denied identity edits preserve all revision/public state: '||name) from revision_cases;
select ok(exists(select 1 from pg_trigger where tgrelid='public.listing_revisions'::regclass
 and tgname='revision_submission_safety' and tgenabled='O'),'submission guard is active for canonical insert/update paths');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc
 where oid='private.guard_revision_safety()'::regprocedure),'submission guard uses a fixed definer search path');
select ok(not has_function_privilege(actor,'private.guard_revision_safety()','EXECUTE'),
 'submission guard is not an RPC for '||actor) from unnest(array['anon','authenticated','service_role']) actor;
select * from finish();
rollback;
