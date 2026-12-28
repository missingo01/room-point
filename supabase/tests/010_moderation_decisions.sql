-- Stage 5.2: real caller roles/JWTs; every fixture and test DDL rolls back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select ok(has_table_privilege('authenticated','public.audit_events','SELECT'),'authenticated audit SELECT is explicit; row access still requires live independent staff');
select ok(not has_table_privilege('anon','public.audit_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),'anonymous audit grants are completely revoked');
select ok(not has_table_privilege('authenticated','public.audit_events','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),'authenticated audit writes, truncation and DDL-related grants are revoked');
select ok(has_table_privilege('service_role','public.audit_events','INSERT'),'existing Edge audit insertion remains available');
select ok(not has_table_privilege('service_role','public.audit_events','SELECT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),'service audit role cannot read, mutate, truncate or change references/triggers');
\ir helpers/domain.inc
\ir helpers/moderation.inc

create function pg_temp.decision_actor(n integer) returns uuid language sql immutable security invoker as $$
 select ('e1520000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
$$;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select pg_temp.decision_actor(n),'decision-'||n||'@example.test',now(),
 jsonb_build_object('account_type',case when n in (1,2,13) then 'owner' else 'student' end,
 'staff_role','admin','role',case when n in (1,2,13) then 'owner' else 'admin' end)
from generate_series(1,14) n;
select private.grant_staff_membership(pg_temp.decision_actor(n),
 case when n in (1,5) then 'admin' else 'moderator' end,null,'Synthetic decision reviewer','TEST-DECISION')
from unnest(array[1,4,5,7,8,9,10,11,12,14]) n;
select private.revoke_staff_membership((select id from public.staff_memberships
 where user_id=pg_temp.decision_actor(7) and active),null,'Synthetic revoked reviewer','TEST-DECISION-REVOKE');
update public.profiles set status='suspended' where id=pg_temp.decision_actor(8);
update auth.users set banned_until=now()+interval '1 hour' where id=pg_temp.decision_actor(9);
update public.profiles set status='deleted',deleted_at=now() where id=pg_temp.decision_actor(10);
delete from public.profiles where id=pg_temp.decision_actor(11);
update auth.users set deleted_at=now() where id=pg_temp.decision_actor(14);

create temporary table decision_fixtures(name text primary key,body jsonb not null,command jsonb);
insert into decision_fixtures(name,body)
select name,pg_temp.queue_fixture(pg_temp.decision_actor(case when name='inactive_owner' then 2 else 1 end),
 'decision-'||replace(name,'_','-'),'2026-12-28T02:30:00Z',
 case when name='approve_shop' then 'shop' else 'pg' end,published)
from (values
 ('permission',false),('approve_initial',false),('approve_shop',false),('approve_edit',true),
 ('reject_initial',false),('reject_edit',true),('hide_initial',false),('hide_edit',true),
 ('keep_initial',false),('keep_edit',true),('restore_hidden',true),('restore_paused',true),
 ('reopen_unavailable',true),('reopen_rejected',false),('pending_paused',true),('pending_unavailable',true),
 ('anchor_published',true),('anchor_latest',false),('no_media',false),('missing_variant',false),
 ('rejected_media',false),('inactive_owner',false),('deleted_listing',false),('archived',false),
 ('report_resolved',true),('report_dismissed',true),('report_self',true),('audit_failure',false),
 ('approve_unavailable',false),('draft_state',false)) f(name,published);

-- Prepare states using the existing trusted domain boundary, never a definer
-- test wrapper masquerading as an authenticated caller.
select public.transition_listing(pg_temp.decision_actor(4),(f.body->>'listing_id')::uuid,l.version,
 'hide',null,(f.body->>'revision_id')::uuid,r.version,'Synthetic original hide')
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid where f.name='restore_hidden';
select public.transition_listing(pg_temp.decision_actor(4),l.id,l.version,'reject',null,r.id,r.version,
 'Synthetic initial rejection')
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid
where f.name in ('restore_paused','reopen_unavailable','reopen_rejected','anchor_published','anchor_latest');
update public.listings l set status=case when f.name in ('restore_paused','pending_paused') then 'paused'
 when f.name in ('reopen_unavailable','pending_unavailable') then 'unavailable'
 when f.name='archived' then 'archived' else l.status end
from decision_fixtures f where l.id=(f.body->>'listing_id')::uuid
and f.name in ('restore_paused','pending_paused','reopen_unavailable','pending_unavailable','archived');
update public.listings set deleted_at=now()
where id=(select (body->>'listing_id')::uuid from decision_fixtures where name='deleted_listing');
-- A draft can be newer than a public pointer; pending > published > latest is
-- intentional, rather than simply choosing max(revision_number).
insert into public.listing_revisions(listing_id,submitted_by,payload,status,schema_version,attested_at)
select r.listing_id,r.submitted_by,r.payload,'draft',1,now()
from decision_fixtures f join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid
where f.name in ('anchor_published','anchor_latest');
-- Draft-only payload changes are legal. Submit the unavailable proposal again.
update public.listing_revisions r set status='rejected',review_reason='Synthetic replacement',
 reviewed_by=pg_temp.decision_actor(4),reviewed_at=now(),rejected_at=now()
from decision_fixtures f where r.id=(f.body->>'revision_id')::uuid and f.name='approve_unavailable';
-- Match the complete rejected lifecycle state before assembling a replacement
-- draft. The original rejection fixture had changed only the child revision.
update public.listings l set status='rejected' from decision_fixtures f
where l.id=(f.body->>'listing_id')::uuid and f.name='approve_unavailable';
insert into public.listing_revisions(listing_id,submitted_by,payload,status,schema_version,attested_at)
select r.listing_id,r.submitted_by,r.payload||'{"availability":"unavailable"}'::jsonb,'draft',1,now()
from decision_fixtures f join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid
where f.name='approve_unavailable';
insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
select r.listing_id,r.id,r.submitted_by,'synthetic-decision/'||r.id||'.jpg','image/jpeg',100
from public.listing_revisions r join decision_fixtures f on r.listing_id=(f.body->>'listing_id')::uuid
where f.name='approve_unavailable' and r.status='draft';
select pg_temp.attest_media_fixture(m.id) from public.listing_media m
join public.listing_revisions r on r.id=m.revision_id
join decision_fixtures f on r.listing_id=(f.body->>'listing_id')::uuid
where f.name='approve_unavailable' and r.status='draft';
update public.listing_revisions r set status='pending_review',submitted_at=now()
from decision_fixtures f where r.listing_id=(f.body->>'listing_id')::uuid
and f.name='approve_unavailable' and r.status='draft';
-- Complete the submission's parent transition as the real domain writer does.
update public.listings l set status='pending_review' from decision_fixtures f
where l.id=(f.body->>'listing_id')::uuid and f.name='approve_unavailable';
-- Retain a genuine schema-0 fixture without manufacturing canonical evidence.
insert into decision_fixtures(name,body)
select 'schema_zero',jsonb_build_object('listing_id',
 (public.create_listing_draft(pg_temp.decision_actor(1),'decision-legacy-report',r.payload)->>'id')::uuid,
 'revision_id',gen_random_uuid())
from decision_fixtures f join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid where f.name='permission';
insert into public.listing_revisions(id,listing_id,submitted_by,payload,status)
select (body->>'revision_id')::uuid,(body->>'listing_id')::uuid,pg_temp.decision_actor(1),
 '{"legacy":"PRIVATE LEGACY SNAPSHOT"}','pending_review' from decision_fixtures where name='schema_zero';
update public.listings l set status='draft' from decision_fixtures f
where l.id=(f.body->>'listing_id')::uuid and f.name='draft_state';
update public.listing_media m set deleted_at=now() from decision_fixtures f
where m.id=(f.body->>'media_id')::uuid and f.name='no_media';
delete from public.media_variants v using decision_fixtures f
where v.media_id=(f.body->>'media_id')::uuid and f.name='missing_variant' and v.variant='thumbnail';
update public.listing_media m set moderation_state='rejected' from decision_fixtures f
where m.id=(f.body->>'media_id')::uuid and f.name='rejected_media';
insert into public.listing_reports(listing_id,reporter_id,category,explanation)
select (body->>'listing_id')::uuid,pg_temp.decision_actor(case when name='report_self' then 12 else 3 end),
 'other_concern','PRIVATE REPORT BODY CANARY' from decision_fixtures
where name in ('report_resolved','report_dismissed','report_self','permission',
 'archived','deleted_listing','inactive_owner','schema_zero');

-- Store request preconditions as fixture data. The invoker wrapper must not
-- fetch fresh protected rows or silently fix stale caller versions.
update decision_fixtures f set command=jsonb_build_object('listing_id',l.id,'revision_id',r.id,
 'listing_version',l.version,'revision_version',r.version,'expected_state',l.status,
 'reason','  Synthetic safe moderation reason  ',
 'report_id',(select id from public.listing_reports where listing_id=l.id limit 1),
 'report_version',(select version from public.listing_reports where listing_id=l.id limit 1))
from public.listings l,public.listing_revisions r
where l.id=(f.body->>'listing_id')::uuid and r.id=case
 when f.name='schema_zero' then (f.body->>'revision_id')::uuid
 else coalesce((select id from public.listing_revisions where listing_id=l.id and schema_version=1 and status='pending_review'),
 l.published_revision_id,(select id from public.listing_revisions where listing_id=l.id and schema_version=1
 order by revision_number desc limit 1)) end;
create temporary table decision_before as
select f.name,to_jsonb(l) listing,to_jsonb(r) revision,
 (select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.revision_id=r.id) media,
 (select count(*) from public.audit_events a where a.target_id=l.id) audit_count
from decision_fixtures f join public.listings l on l.id=(f.command->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid;
create temporary table decision_reports_before as
select f.name,to_jsonb(r) report from decision_fixtures f
join public.listing_reports r on r.id=(f.command->>'report_id')::uuid;
create temporary table decision_results(name text primary key,body jsonb not null);
grant select on decision_fixtures to authenticated,anon,service_role;
grant select,insert on decision_results to authenticated;
do $$begin execute format('grant usage on schema %I to authenticated,anon,service_role',
 (select nspname from pg_namespace where oid=pg_my_temp_schema())); end$$;

create function pg_temp.decide(p_name text,p_action text,p_patch jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker as $$
declare c jsonb;
begin
 select command||p_patch into strict c from pg_temp.decision_fixtures where name=p_name;
 return public.moderation_decision((c->>'listing_id')::uuid,(c->>'revision_id')::uuid,
 (c->>'listing_version')::bigint,(c->>'revision_version')::bigint,c->>'expected_state',p_action,c->>'reason',
 case when p_action='resolve_report' or p_patch ? 'report_id' then (c->>'report_id')::uuid else null end,
 case when p_action='resolve_report' or p_patch ? 'report_version' then (c->>'report_version')::bigint else null end,
 c->>'report_outcome',(c->>'request_id')::uuid);
end;$$;
-- Always undo a probe, including an unexpected success. This makes negative
-- matrix cases independent, without elevating the caller or masking errors.
create function pg_temp.decision_error(p_name text,p_action text,p_patch jsonb default '{}'::jsonb)
returns text language plpgsql security invoker as $$
declare result text:='00000';
begin
 begin
  perform pg_temp.decide(p_name,p_action,p_patch);
  raise exception using errcode='PZ001',message='ROLLBACK_SUCCESSFUL_TEST_PROBE';
 exception when sqlstate 'PZ001' then null;
 when others then result:=sqlstate||':'||sqlerrm;
 end;
 return result;
end;$$;
create function pg_temp.legacy_approval_error(p_name text) returns text
language plpgsql security invoker as $$
declare c jsonb; result text:='00000';
begin
 select command into strict c from pg_temp.decision_fixtures where name=p_name;
 begin
  perform public.transition_listing(pg_temp.decision_actor(4),(c->>'listing_id')::uuid,
   (c->>'listing_version')::bigint,'approve',null,(c->>'revision_id')::uuid,(c->>'revision_version')::bigint);
  raise exception using errcode='PZ001',message='ROLLBACK_SUCCESSFUL_TEST_PROBE';
 exception when sqlstate 'PZ001' then null;
 when others then result:=sqlstate||':'||sqlerrm;
 end;
 return result;
end;$$;

select ok(has_function_privilege('authenticated',sig,'EXECUTE')
 and not has_function_privilege('anon',sig,'EXECUTE')
 and not has_function_privilege('service_role',sig,'EXECUTE'),'only authenticated can execute caller-bound decisions')
from (values('public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)')) s(sig);
select ok(not has_function_privilege('authenticated',
 'public.transition_listing(uuid,uuid,bigint,text,jsonb,uuid,bigint,text)','EXECUTE'),
 'new staff API does not open arbitrary-actor legacy commands');
select ok(not has_table_privilege('authenticated','public.listing_reports','UPDATE')
 and not has_table_privilege('service_role','public.listing_reports','UPDATE'),
 'report version guard cannot be bypassed by raw application writes');
set local role anon;
select is(split_part(pg_temp.decision_error('permission','approve'),':',1),'42501','anonymous direct RPC is denied');
reset role;
set local role service_role;
select is(split_part(pg_temp.decision_error('permission','approve'),':',1),'42501','service role cannot execute the JWT-only RPC');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','authenticated role without a JWT subject fails closed');

-- Actual caller roles, including owner/admin and a reporter who is also staff.
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(1)::text,true);
select is(pg_temp.decision_error('permission',action),'42501:AUTHORIZATION_DENIED',
 'owner with active admin membership cannot '||action||' own listing')
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable','resolve_report']) action;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(3)::text,true);
select is(pg_temp.decision_error('permission',action),'42501:STAFF_REQUIRED','ordinary student cannot '||action)
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable','resolve_report']) action;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(13)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','unrelated ordinary owner cannot decide');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(6)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','editable admin/staff metadata cannot grant membership');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(7)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','revoked staff subject is denied');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(8)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','suspended staff subject is denied');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(9)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','provider-banned staff subject is denied');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(10)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','deleted profile cannot decide');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(11)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','missing profile never defaults to active staff');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(14)::text,true);
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','provider-deleted staff subject is denied');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);

select is(pg_temp.decision_error('permission',action,jsonb_build_object(field,value)),
 '22023:REQUEST_VERSION_REQUIRED',action||' requires positive/non-null '||field||' ('||value||')')
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable','resolve_report']) action
cross join (values('listing_version','null'::jsonb),('listing_version','0'::jsonb),('listing_version','-1'::jsonb),
 ('revision_version','null'::jsonb),('revision_version','0'::jsonb),('revision_version','-1'::jsonb),
 ('expected_state','null'::jsonb)) invalid(field,value);
select is(pg_temp.decision_error('permission',action,patch),'40001:VERSION_CONFLICT',action||' rejects '||label)
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable','resolve_report']) action
cross join (values
 ('stale parent version','{"listing_version":999999}'::jsonb),
 ('stale revision version','{"revision_version":999999}'::jsonb),
 ('wrong expected state','{"expected_state":"published"}'::jsonb),
 ('unknown expected state','{"expected_state":"invented"}'::jsonb),
 ('missing revision','{"revision_id":null}'::jsonb),
 ('foreign revision',jsonb_build_object('revision_id',(select command->>'revision_id' from decision_fixtures where name='approve_shop')))
 ) bad(label,patch);
select is(pg_temp.decision_error('permission',action),'22023:INVALID_MODERATION_DECISION','unknown/null action fails closed')
from (values(null::text),('publish'),('APPROVE'),('')) bad(action);
select is(pg_temp.decision_error('permission',action,jsonb_build_object('reason',null)),
 '22023:MODERATION_REASON_REQUIRED',action||' requires an explicit reason')
from unnest(array['reject','hide','restore','reopen','keep_unavailable','resolve_report']) action;
select is(pg_temp.decision_error('permission','hide',jsonb_build_object('reason',reason)),
 '22023:INVALID_MODERATION_DECISION','blank or excessive reason rejected: '||label)
from (values('empty',''),('spaces','   '),('over 500',repeat('x',501))) bad(label,reason);
select is(split_part(pg_temp.decision_error('permission','hide',jsonb_build_object('reason',E'\t\n\r')),':',1),
 '22023','direct RPC rejects a whitespace-only reason just like Edge');
select is(pg_temp.decision_error('permission','reject',jsonb_build_object('reason',repeat('x',500))),
 '00000','500-character reason boundary is accepted');
select is(pg_temp.decision_error('permission','hide',patch),'22023:INVALID_MODERATION_DECISION',
 'non-report action rejects report-only input: '||patch::text)
from (values(jsonb_build_object('report_id',gen_random_uuid())),('{"report_version":1}'::jsonb),
 ('{"report_outcome":"dismissed"}'::jsonb)) bad(patch);
select is(pg_temp.decision_error('schema_zero','approve'),'55000:STATE_NOT_ALLOWED','legacy schema-0 revision cannot become canonical by approval');
select is(pg_temp.decision_error('deleted_listing','approve'),'42501:AUTHORIZATION_DENIED','deleted listing is not actionable');
select is(pg_temp.decision_error('archived',action),'55000:STATE_NOT_ALLOWED','archived listing remains terminal for '||action)
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable']) action;
select is(pg_temp.decision_error('draft_state',action),'55000:STATE_NOT_ALLOWED','draft lifecycle rejects '||action)
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable']) action;

-- Anchor ordering must be computed from locked live records, not a caller ID.
select is(pg_temp.decision_error('approve_edit','hide',jsonb_build_object('revision_id',l.published_revision_id,
 'revision_version',r.version)),'40001:VERSION_CONFLICT','pending revision outranks the existing published pointer')
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=l.published_revision_id where f.name='approve_edit';
select is(pg_temp.decision_error('anchor_published','hide',jsonb_build_object('revision_id',r.id,
 'revision_version',r.version)),'40001:VERSION_CONFLICT','published anchor outranks a newer unsubmitted draft')
from decision_fixtures f join public.listing_revisions r on r.listing_id=(f.body->>'listing_id')::uuid
where f.name='anchor_published' and r.status='draft';
select is(pg_temp.decision_error('anchor_published','hide'),'00000','published pointer is accepted when no canonical proposal is pending');
select is(pg_temp.decision_error('anchor_latest','restore',jsonb_build_object('revision_id',r.id,
 'revision_version',r.version)),'40001:VERSION_CONFLICT','without pending/public pointer an older canonical revision is stale')
from decision_fixtures f join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid where f.name='anchor_latest';
select is(pg_temp.decision_error('anchor_latest','restore'),'00000','latest canonical revision is the fallback anchor');

select is(pg_temp.decision_error(name,'approve'),'23514:INVALID_APPROVAL','approval fails closed for '||name)
from unnest(array['no_media','missing_variant','rejected_media']) name;
select is(pg_temp.decision_error(name,'reopen'),'55000:STATE_NOT_ALLOWED','reopen rejects an outstanding pending proposal: '||name)
from unnest(array['pending_paused','pending_unavailable']) name;
-- Required fresh-reopen invariant: a pending edit created before a later pause
-- or unavailability decision must not directly restore public visibility.
select is(pg_temp.decision_error(name,'approve'),'55000:STATE_NOT_ALLOWED',
 'preexisting pending revision cannot bypass fresh reopening: '||name)
from unnest(array['pending_paused','pending_unavailable']) name;

reset role;
set local role service_role;
select is(pg_temp.legacy_approval_error(name),'55000:STATE_NOT_ALLOWED',
 'legacy service RPC cannot approve a pre-pause proposal: '||name)
from unnest(array['pending_paused','pending_unavailable']) name;
reset role;
select ok(to_jsonb(l)=b.listing and to_jsonb(r)=b.revision
 and (select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.revision_id=r.id)=b.media
 and (select count(*) from public.audit_events where target_id=l.id)=b.audit_count,
 'legacy approval guard leaves publication, revision, media and audit unchanged: '||f.name)
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid
where f.name in ('pending_paused','pending_unavailable');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);

-- Positive controls call the actual authenticated RPC and retain its response.
insert into decision_results(name,body) select name,pg_temp.decide(name,action)
from (values('approve_initial','approve'),('approve_shop','approve'),('approve_edit','approve'),
 ('reject_initial','reject'),('reject_edit','reject'),('hide_initial','hide'),('hide_edit','hide'),
 ('keep_initial','keep_unavailable'),('keep_edit','keep_unavailable'),('restore_hidden','restore'),
 ('restore_paused','restore'),('reopen_unavailable','reopen'),('reopen_rejected','reopen'),
 ('approve_unavailable','approve')) commands(name,action);
select is(pg_temp.decision_error('approve_initial','approve'),'40001:VERSION_CONFLICT','replayed preconditions cannot emit a second approval');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(5)::text,true);
select is(pg_temp.decision_error('permission','approve'),'00000','independent active admin has a positive approval control');
reset role;

select is(r.status,'approved','approval commits the exact pending revision') from public.listing_revisions r
join decision_fixtures f on r.id=(f.command->>'revision_id')::uuid where f.name='approve_initial';
select ok(l.published_revision_id=(f.command->>'revision_id')::uuid and l.status='published'
 and l.version=(f.command->>'listing_version')::bigint+1 and r.version=(f.command->>'revision_version')::bigint+1
 and r.reviewed_by=pg_temp.decision_actor(4) and r.approved_at is not null,
 'approval atomically sets publication, reviewer and exactly incremented parent/revision versions')
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=l.published_revision_id where f.name='approve_initial';
select ok(exists(select 1 from public.public_listings p where p.id=(f.body->>'listing_id')::uuid
 and p.title='Changed pending candidate' and p.monthly_rent=8765),'edit approval publishes the submitted snapshot')
from decision_fixtures f where name='approve_edit';
select ok(l.kind='shop' and l.category='shop' and exists(select 1 from public.public_listings p where p.id=l.id),
 'commercial approval retains the separate shop domain') from public.listings l
join decision_fixtures f on l.id=(f.body->>'listing_id')::uuid where f.name='approve_shop';
select ok(l.status='unavailable' and l.published_revision_id=(f.command->>'revision_id')::uuid
 and not exists(select 1 from public.public_listings p where p.id=l.id),
 'approved unavailable snapshot advances the reviewed pointer without becoming public')
from public.listings l join decision_fixtures f on l.id=(f.body->>'listing_id')::uuid where f.name='approve_unavailable';
select ok(l.status=expected and r.status='rejected' and r.review_reason='Synthetic safe moderation reason'
 and r.reviewed_by=pg_temp.decision_actor(4) and r.rejected_at is not null,'reasoned rejection preserves intended lifecycle: '||f.name)
from (values('reject_initial','rejected'),('reject_edit','published'),('hide_initial','hidden'),('hide_edit','hidden'),
 ('keep_initial','unavailable'),('keep_edit','unavailable')) x(name,expected)
join decision_fixtures f using(name) join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid;
select ok(l.published_revision_id::text=b.listing->>'published_revision_id'
 and l.public_updated_at::text=(b.listing->>'public_updated_at')::timestamptz::text,
 'nonapproval preserves historical public pointer/time: '||f.name)
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
where f.name in ('reject_edit','hide_edit','keep_edit','restore_hidden','restore_paused','reopen_unavailable');
select ok(l.status='paused' and not exists(select 1 from public.public_listings p where p.id=l.id)
 and r.status<>'pending_review','restore/reopen only enters private paused state: '||f.name)
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid
where f.name in ('restore_hidden','restore_paused','reopen_unavailable','reopen_rejected');
select ok(not exists(select 1 from public.public_listings p where p.id=(f.body->>'listing_id')::uuid)
 and public.authorized_media_variant(null,(f.body->>'media_id')::uuid,'display') is null
 and public.authorized_media_variant(null,(f.body->>'media_id')::uuid,'thumbnail') is null,
 'nonpublic decision revokes both new public media capabilities: '||f.name)
from decision_fixtures f where name in ('hide_initial','hide_edit','keep_initial','keep_edit','restore_hidden','reopen_unavailable');
select ok((select count(*) from public.audit_events a where a.target_id=(f.body->>'listing_id')::uuid)=b.audit_count+1,
 'successful command emits exactly one listing audit: '||f.name)
from decision_results result join decision_fixtures f using(name) join decision_before b using(name);
select ok(not (result.body ?| array['owner_id','submitted_by','reporter_id','resolved_by','reason','resolution_reason',
 'payload','explanation','storage_path','url','staff_role']) and
 (select array_agg(k order by k) from jsonb_object_keys(result.body) k)=
 array['id','published_revision_id','report_id','report_status','report_version','revision_id','revision_version','status','version'],
 'decision response is an explicit safe pointer/version projection: '||result.name) from decision_results result;
select ok(to_jsonb(l)=b.listing and to_jsonb(r)=b.revision
 and (select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.revision_id=r.id)=b.media,
 'failed media approval leaves listing/revision/photo approval unchanged: '||f.name)
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid
where f.name in ('no_media','missing_variant','rejected_media');

-- Live account checks use the same subject without refreshing its JWT.
update public.profiles set status='suspended' where id=pg_temp.decision_actor(2);
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select is(pg_temp.decision_error('inactive_owner',action),'55000:STATE_NOT_ALLOWED','inactive owner blocks '||action)
from unnest(array['approve','reject','hide','restore','reopen','keep_unavailable']) action;
select lives_ok($$insert into decision_results values('inactive_owner',
 pg_temp.decide('inactive_owner','resolve_report','{"report_outcome":"resolved"}'))$$,
 'independent staff can resolve an existing report while its owner is suspended');
reset role;
update public.profiles set status='active' where id=pg_temp.decision_actor(2);
update auth.users set banned_until=now()+interval '1 hour' where id=pg_temp.decision_actor(2);
set local role authenticated;
select is(pg_temp.decision_error('inactive_owner','approve'),'55000:STATE_NOT_ALLOWED','provider-banned owner cannot be approved');
reset role;
update auth.users set banned_until=null where id=pg_temp.decision_actor(2);
update public.localities set active=false where id=(select locality_id from public.listings
 where id=(select (body->>'listing_id')::uuid from decision_fixtures where name='permission'));
set local role authenticated;
select is(pg_temp.decision_error('permission','approve'),'22023:LOCATION_NOT_ALLOWED','inactive location invalidates approval at decision time');
reset role;
update public.localities set active=true where id=(select locality_id from public.listings
 where id=(select (body->>'listing_id')::uuid from decision_fixtures where name='permission'));

-- Report guards: report version/outcome, relationship, independent resolver,
-- open-only terminal transition, and no implicit listing visibility change.
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select lives_ok(format('insert into decision_results values(%L,pg_temp.decide(%L,''resolve_report'',''{"report_outcome":"resolved"}''::jsonb))',name,name),
 'report resolution remains available for '||name)
from unnest(array['archived','deleted_listing','schema_zero']) name;
select is(pg_temp.decision_error('report_resolved','resolve_report','{"report_outcome":"resolved"}'::jsonb||patch),
 '22023:INVALID_MODERATION_DECISION','report command requires valid '||label)
from (values('id','{"report_id":null}'::jsonb),('version','{"report_version":null}'::jsonb),
 ('positive version','{"report_version":0}'::jsonb),('nonnegative version','{"report_version":-1}'::jsonb),
 ('outcome','{"report_outcome":null}'::jsonb),('allowlisted outcome','{"report_outcome":"hidden"}'::jsonb)) bad(label,patch);
select is(pg_temp.decision_error('report_resolved','resolve_report','{"report_version":999999,"report_outcome":"resolved"}'),
 '40001:VERSION_CONFLICT','stale report version cannot overwrite a resolution');
select is(pg_temp.decision_error('report_resolved','resolve_report',jsonb_build_object('report_id',
 (select command->>'report_id' from decision_fixtures where name='report_dismissed'),'report_outcome','resolved')),
 '42501:AUTHORIZATION_DENIED','report from another listing cannot be resolved through this listing');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(12)::text,true);
select is(pg_temp.decision_error('report_self','resolve_report','{"report_outcome":"dismissed"}'),
 '42501:AUTHORIZATION_DENIED','active moderator cannot resolve or dismiss own report');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
insert into decision_results values('report_resolved',pg_temp.decide('report_resolved','resolve_report',
 '{"report_outcome":"resolved","request_id":"e1529000-0000-4000-8000-000000000001"}')),
 ('report_dismissed',pg_temp.decide('report_dismissed','resolve_report','{"report_outcome":"dismissed"}'));
select is(pg_temp.decision_error('report_resolved','resolve_report','{"report_outcome":"dismissed"}'),
 '40001:VERSION_CONFLICT','old report version cannot reverse a committed outcome');
select is(pg_temp.decision_error('report_resolved','resolve_report','{"report_outcome":"dismissed","report_version":2}'),
 '55000:STATE_NOT_ALLOWED','even current report version cannot re-resolve a closed report');
reset role;
select ok(report.status='resolved' and report.version=(rb.report->>'version')::bigint+1
 and report.resolved_by=pg_temp.decision_actor(4) and report.resolved_at is not null
 and report.resolution_reason='Synthetic safe moderation reason'
 and to_jsonb(l)=b.listing and to_jsonb(r)=b.revision,
 'historical report resolution increments only report version and preserves listing/revision: '||f.name)
from decision_fixtures f join decision_before b using(name) join decision_reports_before rb using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid
join public.listing_reports report on report.id=(f.command->>'report_id')::uuid
where f.name in ('archived','deleted_listing','inactive_owner','schema_zero');
select is((select count(*) from public.audit_events a where a.target_id=(f.command->>'report_id')::uuid
 and a.target_type='report' and a.action='report.resolved'),1::bigint,
 'historical report resolution emits one report audit: '||f.name)
from decision_fixtures f where name in ('archived','deleted_listing','inactive_owner','schema_zero');
select ok(r.status=result.body->>'report_status' and r.version=2 and r.resolved_by=pg_temp.decision_actor(4)
 and r.resolved_at is not null and r.resolution_reason='Synthetic safe moderation reason',
 'report outcome, bounded reason, resolver, timestamp and incremented version commit: '||f.name)
from decision_results result join decision_fixtures f using(name)
join public.listing_reports r on r.id=(f.command->>'report_id')::uuid where f.name like 'report_%';
select ok(to_jsonb(l)=b.listing and to_jsonb(r)=b.revision,
 'report resolution changes neither listing nor revision: '||f.name)
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid where f.name in ('report_resolved','report_dismissed');
select ok((to_jsonb(r)-array['status','resolution_reason','resolved_by','resolved_at','updated_at','version'])=
 (b.report-array['status','resolution_reason','resolved_by','resolved_at','updated_at','version']),
 'resolution preserves original report body, reporter, listing and category: '||f.name)
from decision_fixtures f join decision_reports_before b using(name)
join public.listing_reports r on r.id=(f.command->>'report_id')::uuid
where f.name in ('report_resolved','report_dismissed');
select is(count(*),1::bigint,'report resolution emits exactly one report-targeted correlated audit')
from public.audit_events a join decision_fixtures f on a.target_id=(f.command->>'report_id')::uuid
where f.name='report_resolved' and a.action='report.resolved' and a.target_type='report'
and a.request_id='e1529000-0000-4000-8000-000000000001'
and a.metadata->>'actor_role'='moderator' and a.metadata->>'report_status'='resolved';
select ok(not exists(select 1 from public.audit_events a where a.target_id=(f.command->>'report_id')::uuid
 and (a.metadata::text like '%PRIVATE REPORT BODY CANARY%' or a.metadata ? 'reporter_id')),
 'report audit metadata omits complaint body and reporter identity') from decision_fixtures f where name='report_resolved';
select ok(not (body ?| array['reporter_id','resolved_by','resolution_reason','reason','explanation','payload']),
 'report decision result omits private report/resolver content: '||name) from decision_results where name like 'report_%';
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(1)::text,true);
select ok(public.is_staff(array['admin']),'report privacy denial uses a genuinely active owner/admin');
select is((select count(*) from public.listing_reports where listing_id=(select (command->>'listing_id')::uuid
 from decision_fixtures where name='report_resolved')),0::bigint,
 'active staff cannot read another student complaint about their own listing');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(13)::text,true);
select is((select count(*) from public.listing_reports where id=(select (command->>'report_id')::uuid
 from decision_fixtures where name='report_resolved')),0::bigint,'unrelated owner cannot read report or resolution content');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(6)::text,true);
select is((select count(*) from public.listing_reports where id=(select (command->>'report_id')::uuid
 from decision_fixtures where name='report_resolved')),0::bigint,'unrelated student cannot read report or resolution content');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(3)::text,true);
select is((select count(*) from public.listing_reports where id=(select (command->>'report_id')::uuid
 from decision_fixtures where name='report_resolved')),1::bigint,'existing reporter read access remains compatible');
select is((select resolution_reason from public.listing_reports where id=(select (command->>'report_id')::uuid
 from decision_fixtures where name='report_resolved')),'Synthetic safe moderation reason',
 'existing reporter intentionally retains access to resolution text, not internal notes');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select is((select resolution_reason from public.listing_reports where id=(select (command->>'report_id')::uuid
 from decision_fixtures where name='report_resolved')),'Synthetic safe moderation reason',
 'independent active staff can read report resolution text');
select ok(coalesce((select jsonb_agg(to_jsonb(q))::text not like '%PRIVATE REPORT BODY CANARY%'
 from public.moderation_queue() q),false),'resolved report body never enters the existing staff listing queue');
reset role;

-- Audit RLS must enforce the same staff-owner conflict even when a legacy
-- event has only a report relation, only listing metadata, or a listing target.
-- Add these after the exact-once decision audit assertions above.
create temporary table decision_audit_fixtures(name text primary key,event_id uuid not null,report_related boolean not null);
insert into decision_audit_fixtures
select 'resolved_command',a.id,true from public.audit_events a join decision_fixtures f
 on a.target_id=(f.command->>'report_id')::uuid
where f.name='report_resolved' and a.action='report.resolved' and a.target_type='report';
insert into decision_audit_fixtures
select name,gen_random_uuid(),report_related from (values
 ('relation_only',true),('metadata_only',true),('legacy_reported',true),
 ('staff_unrelated',false),('own_listing_unrelated',false)) cases(name,report_related);
insert into public.audit_events(id,actor_id,action,target_type,target_id,reason,metadata)
select a.event_id,pg_temp.decision_actor(4),
 case a.name when 'legacy_reported' then 'listing.reported' when 'staff_unrelated' then 'staff_membership.granted'
 when 'own_listing_unrelated' then 'listing.created' else 'report.resolved' end,
 case when a.name in ('legacy_reported','own_listing_unrelated') then 'listing'
 when a.name='staff_unrelated' then 'staff_membership' else 'report' end,
 case when a.name='relation_only' then (f.command->>'report_id')::uuid
 when a.name in ('legacy_reported','own_listing_unrelated') then (f.command->>'listing_id')::uuid
 else gen_random_uuid() end,
 'Synthetic audit privacy control',case when a.name='metadata_only'
 then jsonb_build_object('listing_id',f.command->>'listing_id') else '{}'::jsonb end
from decision_audit_fixtures a cross join decision_fixtures f
where a.name<>'resolved_command' and f.name='report_resolved';
grant select on decision_audit_fixtures to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(1)::text,true);
select is((select count(*) from public.audit_events a where a.id=f.event_id),0::bigint,
 'staff owner cannot recover report details through audit RLS: '||f.name)
from decision_audit_fixtures f where f.report_related;
select is((select count(*) from public.audit_events a where a.id=f.event_id),1::bigint,
 'staff owner retains unrelated audit access: '||f.name)
from decision_audit_fixtures f where not f.report_related;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select is((select count(*) from public.audit_events a join decision_audit_fixtures f on f.event_id=a.id),
 6::bigint,'independent active staff can read report-related and unrelated audit events');
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(3)::text,true);
select is((select count(*) from public.audit_events a join decision_audit_fixtures f on f.event_id=a.id),
 0::bigint,'ordinary reporter retains own report access without gaining audit access');
reset role;

-- Audit insertion is part of the same transaction as media/revision/publication.
create function pg_temp.fail_decision_audit() returns trigger language plpgsql security invoker as $$
begin
 if new.request_id='e1529000-0000-4000-8000-000000000099' then
  raise exception using errcode='P0001',message='SYNTHETIC_AUDIT_FAILURE'; end if;
 return new;
end;$$;
create trigger test_decision_audit_failure before insert on public.audit_events
for each row execute function pg_temp.fail_decision_audit();
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select is(pg_temp.decision_error('audit_failure','approve',
 '{"request_id":"e1529000-0000-4000-8000-000000000099"}'),'P0001:SYNTHETIC_AUDIT_FAILURE',
 'audit write failure propagates instead of returning a successful publication');
select is(pg_temp.decision_error('report_self','resolve_report',
 '{"request_id":"e1529000-0000-4000-8000-000000000099","report_outcome":"resolved"}'),
 'P0001:SYNTHETIC_AUDIT_FAILURE','report resolution also propagates audit write failure');
reset role;
drop trigger test_decision_audit_failure on public.audit_events;
select ok(to_jsonb(l)=b.listing and to_jsonb(r)=b.revision
 and (select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.revision_id=r.id)=b.media
 and (select count(*) from public.audit_events where target_id=l.id)=b.audit_count,
 'audit failure rolls back listing version/pointer, revision review, photo approval and audit together')
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid where f.name='audit_failure';
select ok(to_jsonb(report)=rb.report and to_jsonb(l)=b.listing and to_jsonb(r)=b.revision
 and not exists(select 1 from public.audit_events where target_id=report.id),
 'failed audit leaves report status/version/reason/resolver, listing, revision and report audit unchanged')
from decision_fixtures f join decision_before b using(name) join decision_reports_before rb using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.command->>'revision_id')::uuid
join public.listing_reports report on report.id=(f.command->>'report_id')::uuid where f.name='report_self';

-- A restored old pointer remains unusable; only a newly submitted owner
-- revision followed by independent review can make the listing public again.
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select is(pg_temp.decision_error('restore_hidden','approve',jsonb_build_object('listing_version',l.version,'expected_state',l.status)),
 '55000:STATE_NOT_ALLOWED','restored approved pointer cannot itself be approved again')
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid where f.name='restore_hidden';
reset role;
select throws_ok($$update public.listings set status='published' where id=
 (select (body->>'listing_id')::uuid from decision_fixtures where name='restore_hidden')$$,
 '23514','FRESH_REVIEW_REQUIRED','restore cannot reuse an old approved pointer by a direct state flip');
-- Owner commands still use the existing service-only domain contract.
update decision_fixtures f set body=body||public.transition_listing(pg_temp.decision_actor(1),l.id,l.version,
 'save_revision',r.payload)
from public.listings l,public.listing_revisions r
where f.name='restore_hidden' and l.id=(f.body->>'listing_id')::uuid and r.id=l.published_revision_id;
insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
select (f.body->>'listing_id')::uuid,(f.body->>'revision_id')::uuid,pg_temp.decision_actor(1),
 'synthetic-decision/reopen-'||(f.body->>'revision_id')||'.jpg','image/jpeg',100
from decision_fixtures f where name='restore_hidden';
select pg_temp.attest_media_fixture(m.id) from public.listing_media m join decision_fixtures f
on m.revision_id=(f.body->>'revision_id')::uuid where f.name='restore_hidden';
select public.transition_listing(pg_temp.decision_actor(1),l.id,l.version,'submit',null,r.id,r.version)
from decision_fixtures f join public.listings l on l.id=(f.body->>'listing_id')::uuid
join public.listing_revisions r on r.id=(f.body->>'revision_id')::uuid where f.name='restore_hidden';
update decision_fixtures f set command=command||jsonb_build_object('revision_id',r.id,'listing_version',l.version,
 'revision_version',r.version,'expected_state',l.status)
from public.listings l,public.listing_revisions r
where f.name='restore_hidden' and l.id=(f.body->>'listing_id')::uuid and r.id=(f.body->>'revision_id')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(4)::text,true);
select lives_ok($$select pg_temp.decide('restore_hidden','approve')$$,'fresh owner resubmission can be independently approved after restoration');
reset role;
select ok(l.status='published' and l.published_revision_id<>(b.listing->>'published_revision_id')::uuid
 and exists(select 1 from public.public_listings p where p.id=l.id),
 'fresh reopening changes the approved pointer and restores only the new reviewed snapshot')
from decision_fixtures f join decision_before b using(name)
join public.listings l on l.id=(f.body->>'listing_id')::uuid where f.name='restore_hidden';
-- The same JWT subject loses decision authority immediately after revocation.
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(5)::text,true);
select is(pg_temp.decision_error('permission','approve'),'00000','same admin subject can decide before live revocation');
reset role;
select private.revoke_staff_membership((select id from public.staff_memberships
 where user_id=pg_temp.decision_actor(5) and active),null,'Synthetic live decision revocation','TEST-DECISION-LIVE');
set local role authenticated;
select is(pg_temp.decision_error('permission','approve'),'42501:STAFF_REQUIRED','same JWT subject cannot decide after live revocation');
reset role;
-- Test ordinary listing-owner report privacy separately from the deliberate
-- owner/admin dual-role conflict covered above.
select private.revoke_staff_membership((select id from public.staff_memberships
 where user_id=pg_temp.decision_actor(1) and active),null,'Synthetic owner privacy control','TEST-DECISION-PRIVACY');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.decision_actor(1)::text,true);
select is((select count(*) from public.listing_reports where listing_id=(select (command->>'listing_id')::uuid
 from decision_fixtures where name='report_resolved')),0::bigint,'listing ownership alone cannot reveal a complaint or resolution');
select is((select count(*) from public.listing_revisions where id=(select (command->>'revision_id')::uuid
 from decision_fixtures where name='reject_initial') and review_reason='Synthetic safe moderation reason'),
 1::bigint,'authorized owner retains the rejection reason through existing revision RLS');
reset role;
set constraints all immediate;
select * from finish();
rollback;
