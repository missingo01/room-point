begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
\ir helpers/domain.inc
\ir helpers/discovery.inc
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e1710000-0000-4000-8000-000000000001','stage71-owner@example.test',now(),'{"role":"owner"}'),
 ('e1710000-0000-4000-8000-000000000002','stage71-other-owner@example.test',now(),'{"role":"owner"}'),
 ('e1710000-0000-4000-8000-000000000003','stage71-student@example.test',now(),'{}'),
 ('e1710000-0000-4000-8000-000000000004','stage71-other-student@example.test',now(),'{}'),
 ('e1710000-0000-4000-8000-000000000005','stage71-moderator@example.test',now(),'{}');
select private.grant_staff_membership('e1710000-0000-4000-8000-000000000005','moderator',null,'Synthetic enquiry schema reviewer','TEST-STAGE71');
create temp table stage71_cases(name text primary key,listing_id uuid,enquiry_id uuid,revision_id uuid,reply jsonb,activity timestamptz);
insert into stage71_cases(name,listing_id) values
 ('residential',pg_temp.discovery_fixture('e1710000-0000-4000-8000-000000000001','stage71-residential')),
 ('shop',pg_temp.discovery_fixture('e1710000-0000-4000-8000-000000000001','stage71-shop',
  '{"kind":"shop","category":"shop","shop_category":"Synthetic shop","business_hours":"Daytime"}'));
update stage71_cases c set revision_id=l.published_revision_id from public.listings l where l.id=c.listing_id;
update stage71_cases set enquiry_id=(public.create_enquiry(listing_id,'e1710000-0000-4000-8000-000000000003',
 'PRIVATE_STAGE71_INITIAL_'||name,'stage71-key-'||name,'synthetic-hash-'||name)->'data'->>'id')::uuid;
set constraints all immediate;
set constraints all deferred;

select has_table('public','enquiry_messages','separate durable private message table exists');
select ok((select relrowsecurity from pg_class where oid='public.enquiry_messages'::regclass),'messages enforce RLS');
select ok(not has_table_privilege(actor,'public.enquiry_messages',permission),actor||' cannot directly '||permission||' messages')
from unnest(array['anon','authenticated','service_role'])actor cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'])permission;
select ok(not has_table_privilege('anon','public.enquiry_messages','SELECT'),'anonymous has no message read grant');
select ok(has_table_privilege('authenticated','public.enquiry_messages','SELECT'),'participant reads use JWT/RLS');
select ok(not has_function_privilege(actor,'private.'||signature,'EXECUTE'),actor||' cannot invoke '||signature)
from unnest(array['anon','authenticated','service_role'])actor cross join unnest(array[
 'guard_enquiry_thread()','guard_enquiry_message()','sync_enquiry_messages()','guard_enquiry_reply()',
 'sync_enquiry_redaction()','check_enquiry_message_consistency()','legacy_create_enquiry(uuid,uuid,text,text,text)'])signature;
select ok(e.published_revision_id=c.revision_id and e.revision_snapshot_status='captured',c.name||' captures the approved revision')
from stage71_cases c join public.enquiries e on e.id=c.enquiry_id;
select ok(e.status='open' and e.state=e.status and e.last_activity_at=e.created_at and e.idempotency_key='stage71-key-'||c.name,
 c.name||' initializes generated status, activity and creation key') from stage71_cases c join public.enquiries e on e.id=c.enquiry_id;
select ok(m.id=e.id and m.sender_id=e.student_id and m.sender_role='student' and m.message_type='initial'
 and m.body=e.message and m.created_at=e.created_at and m.redaction_status='visible',c.name||' original message is independent and exact')
from stage71_cases c join public.enquiries e on e.id=c.enquiry_id join public.enquiry_messages m on m.enquiry_id=e.id;
select ok((public.create_enquiry(listing_id,'e1710000-0000-4000-8000-000000000003','PRIVATE_STAGE71_INITIAL_'||name,
 'stage71-key-'||name,'synthetic-hash-'||name)->>'replayed')::boolean,name||' existing idempotent create remains compatible') from stage71_cases;
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),2::bigint,'create replay adds no message');
select throws_ok($$update public.enquiries set message='Overwrite original' where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_ORIGINAL_IMMUTABLE','original enquiry cannot be overwritten');
select throws_ok($$update public.enquiries set owner_id='e1710000-0000-4000-8000-000000000002' where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_CREATION_FACTS_IMMUTABLE','owner snapshot cannot be reassigned');
select throws_ok($$update public.enquiries set published_revision_id=(select revision_id from stage71_cases where name='shop') where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_CREATION_FACTS_IMMUTABLE','revision snapshot cannot be rewritten');
select throws_ok($$update public.enquiries set idempotency_key='changed-operation-key' where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_CREATION_FACTS_IMMUTABLE','creation key cannot be changed');
select throws_ok($$update public.enquiries set status='closed' where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '428C9',null,'generated status cannot diverge from state');
select throws_ok($$update public.enquiries set state='closed' where id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514',null,'captured closed status requires a closure timestamp');
select throws_ok($$insert into public.enquiries(listing_id,student_id,owner_id,message,published_revision_id)
 select listing_id,'e1710000-0000-4000-8000-000000000004','e1710000-0000-4000-8000-000000000001','Wrong revision',
 (select revision_id from stage71_cases where name='shop') from stage71_cases where name='residential'$$,
 '23514','ENQUIRY_REVISION_MISMATCH','new enquiry cannot borrow another listing revision');
select throws_ok($$insert into public.enquiry_messages(enquiry_id,sender_id,sender_role,body,message_type)
 select enquiry_id,'e1710000-0000-4000-8000-000000000004','student','Forged sender','initial' from stage71_cases where name='residential'$$,
 '23514','ENQUIRY_MESSAGE_SOURCE_MISMATCH','message cannot forge an initial sender/source');
select throws_ok($$update public.enquiry_messages set body='Edited original' where enquiry_id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_MESSAGE_IMMUTABLE','message body is immutable');
select throws_ok($$delete from public.enquiry_messages where enquiry_id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_MESSAGE_IMMUTABLE','individual message cannot be removed');
set constraints all immediate;
select lives_ok($$select public.create_enquiry((select listing_id from stage71_cases where name='shop'),
 'e1710000-0000-4000-8000-000000000004','Synthetic immediate-constraint enquiry','stage71-immediate-key','synthetic-immediate-hash')$$,
 'valid creation also works with immediate history constraints');
set constraints all deferred;
select throws_ok($$insert into public.enquiry_replies(enquiry_id,owner_id,message)
 select enquiry_id,'e1710000-0000-4000-8000-000000000002','Forged owner' from stage71_cases where name='residential'$$,
 '23514','ENQUIRY_REPLY_SOURCE_MISMATCH','reply sender is the snapshotted owner');
update stage71_cases set reply=public.reply_to_enquiry(enquiry_id,'e1710000-0000-4000-8000-000000000001','PRIVATE_STAGE71_REPLY_'||name,1);
select ok(e.state='replied' and e.status='replied' and e.version=2 and c.reply->>'version'='2',c.name||' reply keeps single version/state transition')
from stage71_cases c join public.enquiries e on e.id=c.enquiry_id;
select ok(m.id=(c.reply->>'id')::uuid and m.sender_id=e.owner_id and m.sender_role='owner' and m.body='PRIVATE_STAGE71_REPLY_'||c.name
 and e.message='PRIVATE_STAGE71_INITIAL_'||c.name and e.last_activity_at>=m.created_at,c.name||' owner reply is separate from immutable original')
from stage71_cases c join public.enquiries e on e.id=c.enquiry_id join public.enquiry_messages m on m.enquiry_id=e.id and m.message_type='owner_reply';
select throws_ok($$select public.reply_to_enquiry((select enquiry_id from stage71_cases where name='residential'),
 'e1710000-0000-4000-8000-000000000001','Second reply',2)$$,'55000','STATE_NOT_ALLOWED','v1 still allows one owner reply');
select throws_ok($$update public.enquiry_replies set message='Changed reply' where enquiry_id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_REPLY_IMMUTABLE','legacy reply read cannot be overwritten');
select throws_ok($$delete from public.enquiry_replies where enquiry_id=(select enquiry_id from stage71_cases where name='residential')$$,
 '23514','ENQUIRY_REPLY_IMMUTABLE','legacy reply cannot be removed independently');
select public.close_enquiry(enquiry_id,'e1710000-0000-4000-8000-000000000003',2) from stage71_cases;
select ok(e.state='closed' and e.status='closed' and e.version=3 and e.closed_at is not null and e.last_activity_at>=e.closed_at,
 c.name||' close preserves history and advances activity') from stage71_cases c join public.enquiries e on e.id=c.enquiry_id;
select pg_temp.publish_fixture(listing_id) from stage71_cases;
select ok(e.published_revision_id=c.revision_id and e.published_revision_id<>l.published_revision_id,
 c.name||' later publication cannot change creation-time revision') from stage71_cases c
join public.enquiries e on e.id=c.enquiry_id join public.listings l on l.id=c.listing_id;
select throws_ok($$insert into public.enquiries(listing_id,student_id,owner_id,message,idempotency_key)
 select listing_id,'e1710000-0000-4000-8000-000000000003','e1710000-0000-4000-8000-000000000001',
 'Duplicate retained creation key','stage71-key-residential' from stage71_cases where name='residential'$$,
 '23505',null,'retained creation key cannot identify another thread after closure');
update public.listings set status='hidden' where id in(select listing_id from stage71_cases);
set constraints all immediate;
set constraints all deferred;

set local role authenticated;
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000003';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),4::bigint,'student retains closed/hidden-listing history');
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000001';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),4::bigint,'current owner retains private history');
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000004';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),0::bigint,'other student cannot read messages');
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000002';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),0::bigint,'other owner cannot read messages');
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000005';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),0::bigint,'moderator has no message override');
reset role;
update public.profiles set status='suspended' where id='e1710000-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claim.sub='e1710000-0000-4000-8000-000000000003';
select is((select count(*) from public.enquiry_messages where body like 'PRIVATE_STAGE71_%'),0::bigint,'suspended participant loses private reads');
reset role;
update public.profiles set status='active' where id='e1710000-0000-4000-8000-000000000003';
update stage71_cases c set activity=e.last_activity_at from public.enquiries e where e.id=c.enquiry_id;
set constraints all immediate;
update public.enquiry_messages set body=null,redaction_status='redacted',redacted_at=clock_timestamp()
 where enquiry_id in(select enquiry_id from stage71_cases where name='residential');
set constraints all deferred;
select ok(e.message is null and r.message is null and e.last_activity_at=c.activity,'redaction clears both compatibility bodies without fabricating conversation activity')
from stage71_cases c join public.enquiries e on e.id=c.enquiry_id join public.enquiry_replies r on r.enquiry_id=e.id where c.name='residential';
select is((select count(*) from public.enquiry_messages where enquiry_id in(select enquiry_id from stage71_cases where name='residential') and body is null and redaction_status='redacted'),2::bigint,'redaction keeps message identity and explicit status');
select throws_ok($$update public.enquiry_messages set body='Restore private body',redaction_status='visible',redacted_at=null
 where enquiry_id=(select enquiry_id from stage71_cases where name='residential')$$,'23514','ENQUIRY_MESSAGE_IMMUTABLE','redaction cannot be reversed');
select is((select count(*) from public.audit_events where action='enquiry.message_redacted' and target_id in(select enquiry_id from stage71_cases)),2::bigint,'SQL-owner redactions append audit records');
select ok(not exists(select 1 from public.audit_events where action='enquiry.message_redacted' and to_jsonb(audit_events)::text like '%PRIVATE_STAGE71%'),'redaction audit contains no enquiry bodies');

-- Only this synthetic SQL fixture is backdated to rehearse existing retention.
insert into public.enquiries(id,listing_id,student_id,owner_id,message,state,created_at,closed_at)
select 'e1713000-0000-4000-8000-000000000001',listing_id,'e1710000-0000-4000-8000-000000000004',
 'e1710000-0000-4000-8000-000000000001','PRIVATE_STAGE71_RETENTION','closed',now()-interval '14 months',now()-interval '13 months'
from stage71_cases where name='shop';
select public.run_retention_jobs();
select is((select count(*) from public.enquiry_messages where enquiry_id='e1713000-0000-4000-8000-000000000001'),0::bigint,'existing twelve-month parent retention cascades message deletion');
select is((select count(*) from public.enquiry_messages where enquiry_id in(select enquiry_id from stage71_cases)),4::bigint,'current histories and redacted records survive retention');
set constraints all immediate;
select * from finish();
rollback;
