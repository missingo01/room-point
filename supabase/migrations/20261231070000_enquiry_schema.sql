-- Stage 7.1: private enquiry threads, creation-time revision provenance and
-- append-only message history. Keep legacy API fields/read relationships intact.
alter table public.enquiries
 add column published_revision_id uuid,
 add column revision_snapshot_status text not null default 'legacy_unknown',
 add column status text generated always as (state) stored,
 add column last_activity_at timestamptz,
 add column idempotency_key text;
alter table public.enquiries drop constraint enquiries_state_check;
alter table public.enquiries add constraint enquiries_state_check
 check(state in ('open','replied','closed','blocked'));

-- Do not invent a historical revision, close timestamp, missing body or key.
-- Preserve existing timestamps/optimistic versions during this metadata backfill.
alter table public.enquiries disable trigger enquiries_set_updated_at;
alter table public.enquiries disable trigger enquiries_bump_version;
update public.enquiries e set last_activity_at=greatest(e.created_at,e.updated_at,e.closed_at,
 (select max(r.created_at) from public.enquiry_replies r where r.enquiry_id=e.id));
with proven as (
 select e.id,min(k.key) key from public.enquiries e join public.idempotency_keys k
  on k.user_id=e.student_id and k.scope='create_enquiry' and k.response_body->>'id'=e.id::text
 group by e.id having count(*)=1
)
update public.enquiries e set idempotency_key=p.key from proven p where p.id=e.id;
alter table public.enquiries enable trigger enquiries_set_updated_at;
alter table public.enquiries enable trigger enquiries_bump_version;
alter table public.enquiries alter column last_activity_at set not null;
alter table public.enquiries alter column revision_snapshot_status set default 'captured';
alter table public.enquiries add constraint enquiries_revision_snapshot_check check(
 (revision_snapshot_status='captured' and published_revision_id is not null) or
 (revision_snapshot_status='legacy_unknown' and published_revision_id is null)),
 add constraint enquiries_revision_listing_fk foreign key(published_revision_id,listing_id)
  references public.listing_revisions(id,listing_id) on delete restrict,
 add constraint enquiries_activity_check check(last_activity_at>=created_at and (closed_at is null or last_activity_at>=closed_at)),
 add constraint enquiries_closed_state_check check(revision_snapshot_status='legacy_unknown' or
  ((state in ('closed','blocked'))=(closed_at is not null))),
 add constraint enquiries_idempotency_key_check check(idempotency_key is null or char_length(idempotency_key) between 8 and 160);
create unique index enquiries_creation_key_idx on public.enquiries(student_id,idempotency_key) where idempotency_key is not null;
create index enquiries_student_activity_idx on public.enquiries(student_id,last_activity_at desc,id desc);
create index enquiries_owner_activity_idx on public.enquiries(owner_id,last_activity_at desc,id desc);

create table public.enquiry_messages (
 id uuid primary key default gen_random_uuid(),
 enquiry_id uuid not null references public.enquiries(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete restrict,
 sender_role text not null check(sender_role in ('student','owner')),
 body text,
 message_type text not null check(message_type in ('initial','owner_reply')),
 created_at timestamptz not null default now(),
 redaction_status text not null default 'visible' check(redaction_status in ('visible','legacy_missing','redacted')),
 redacted_at timestamptz,
 constraint enquiry_messages_one_per_type unique(enquiry_id,message_type),
 constraint enquiry_messages_role_type check((message_type='initial' and sender_role='student') or (message_type='owner_reply' and sender_role='owner')),
 constraint enquiry_messages_body_check check(
  (redaction_status='visible' and body is not null and char_length(btrim(body)) between 1 and 1200 and redacted_at is null) or
  (redaction_status='legacy_missing' and body is null and redacted_at is null) or
  (redaction_status='redacted' and body is null and redacted_at is not null and redacted_at>=created_at))
);
create index enquiry_messages_thread_order_idx on public.enquiry_messages(enquiry_id,created_at,id);
do $$begin
 if exists(select 1 from public.enquiry_replies r join public.enquiries e on e.id=r.enquiry_id where r.owner_id<>e.owner_id) then
  raise exception using errcode='23514',message='ENQUIRY_LEGACY_REPLY_PARTICIPANT_MISMATCH';end if;
end;$$;
insert into public.enquiry_messages(id,enquiry_id,sender_id,sender_role,body,message_type,created_at,redaction_status)
 select id,id,student_id,'student',message,'initial',created_at,case when message is null then 'legacy_missing' else 'visible' end
 from public.enquiries;
insert into public.enquiry_messages(id,enquiry_id,sender_id,sender_role,body,message_type,created_at,redaction_status)
 select id,enquiry_id,owner_id,'owner',message,'owner_reply',created_at,case when message is null then 'legacy_missing' else 'visible' end
 from public.enquiry_replies;

create function private.guard_enquiry_thread() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.listings; reply_time timestamptz;
begin
 if tg_op='INSERT' then
  select * into strict l from public.listings where id=new.listing_id for share;
  if new.owner_id<>l.owner_id or new.student_id=new.owner_id then
   raise exception using errcode='23514',message='ENQUIRY_PARTICIPANT_MISMATCH'; end if;
  if l.published_revision_id is null or not exists(select 1 from public.listing_revisions
   where id=l.published_revision_id and listing_id=l.id and status='approved') then
   raise exception using errcode='23514',message='ENQUIRY_APPROVED_REVISION_REQUIRED'; end if;
  if new.published_revision_id is not null and new.published_revision_id<>l.published_revision_id then
   raise exception using errcode='23514',message='ENQUIRY_REVISION_MISMATCH'; end if;
  if new.message is null or char_length(btrim(new.message)) not between 1 and 1200 then
   raise exception using errcode='23514',message='ENQUIRY_MESSAGE_REQUIRED'; end if;
  new.published_revision_id:=l.published_revision_id;
  new.revision_snapshot_status:='captured';new.last_activity_at:=new.created_at;
 else
  if (new.id,new.listing_id,new.student_id,new.owner_id,new.published_revision_id,
      new.revision_snapshot_status,new.created_at,new.idempotency_key) is distinct from
     (old.id,old.listing_id,old.student_id,old.owner_id,old.published_revision_id,
      old.revision_snapshot_status,old.created_at,old.idempotency_key) then
   raise exception using errcode='23514',message='ENQUIRY_CREATION_FACTS_IMMUTABLE'; end if;
  if new.message is distinct from old.message and not(new.message is null and exists(
   select 1 from public.enquiry_messages where id=old.id and enquiry_id=old.id and message_type='initial' and redaction_status='redacted')) then
   raise exception using errcode='23514',message='ENQUIRY_ORIGINAL_IMMUTABLE'; end if;
  select max(created_at) into reply_time from public.enquiry_replies where enquiry_id=old.id;
  new.last_activity_at:=greatest(old.last_activity_at,reply_time,new.closed_at,
   case when new.state is distinct from old.state then clock_timestamp() else old.last_activity_at end);
 end if;
 if tg_op='INSERT' and new.state in ('closed','blocked') then new.closed_at:=coalesce(new.closed_at,new.created_at);end if;
 new.last_activity_at:=greatest(new.last_activity_at,new.closed_at);
 if new.closed_at is not null and new.closed_at<new.created_at then
  raise exception using errcode='23514',message='ENQUIRY_INVALID_CLOSED_AT';end if;
 return new;
end;$$;
create trigger enquiry_thread_guard before insert or update on public.enquiries
 for each row execute function private.guard_enquiry_thread();

create function private.guard_enquiry_message() returns trigger
language plpgsql security definer set search_path='' as $$
declare e public.enquiries; r public.enquiry_replies;
begin
 if tg_op='DELETE' then
  if exists(select 1 from public.enquiries where id=old.enquiry_id) then
   raise exception using errcode='23514',message='ENQUIRY_MESSAGE_IMMUTABLE';end if;
  return old;
 end if;
 if tg_op='UPDATE' then
  if (new.id,new.enquiry_id,new.sender_id,new.sender_role,new.message_type,new.created_at) is distinct from
     (old.id,old.enquiry_id,old.sender_id,old.sender_role,old.message_type,old.created_at) or
     old.redaction_status='redacted' or new.body is not null or new.redaction_status<>'redacted' or new.redacted_at is null then
   raise exception using errcode='23514',message='ENQUIRY_MESSAGE_IMMUTABLE';end if;
  return new;
 end if;
 select * into strict e from public.enquiries where id=new.enquiry_id for update;
 if new.message_type='initial' then
  if new.id<>e.id or new.sender_id<>e.student_id or new.sender_role<>'student' or
     new.created_at<>e.created_at or new.body is distinct from e.message then
   raise exception using errcode='23514',message='ENQUIRY_MESSAGE_SOURCE_MISMATCH';end if;
 else
  select * into r from public.enquiry_replies where id=new.id and enquiry_id=e.id;
  if r.id is null or new.sender_id<>e.owner_id or r.owner_id<>e.owner_id or new.sender_role<>'owner' or
     new.created_at<>r.created_at or new.body is distinct from r.message then
   raise exception using errcode='23514',message='ENQUIRY_MESSAGE_SOURCE_MISMATCH';end if;
 end if;
 if new.redaction_status is distinct from (case when new.body is null then 'legacy_missing' else 'visible' end) then
  raise exception using errcode='23514',message='ENQUIRY_MESSAGE_SOURCE_MISMATCH';end if;
 return new;
end;$$;
create trigger enquiry_message_guard before insert or update or delete on public.enquiry_messages
 for each row execute function private.guard_enquiry_message();

create function private.sync_enquiry_messages() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='enquiries' then
  insert into public.enquiry_messages(id,enquiry_id,sender_id,sender_role,body,message_type,created_at)
   values(new.id,new.id,new.student_id,'student',new.message,'initial',new.created_at);
 else
  insert into public.enquiry_messages(id,enquiry_id,sender_id,sender_role,body,message_type,created_at)
   values(new.id,new.enquiry_id,new.owner_id,'owner',new.message,'owner_reply',new.created_at);
 end if;
 return null;
end;$$;
-- Append/clear mirrors before the deferrable checks even when an operator uses
-- SET CONSTRAINTS ALL IMMEDIATE. Alphabetical trigger order is significant.
create trigger enquiry_00_initial_message after insert on public.enquiries
 for each row execute function private.sync_enquiry_messages();
create trigger enquiry_owner_message after insert on public.enquiry_replies
 for each row execute function private.sync_enquiry_messages();

create function private.guard_enquiry_reply() returns trigger
language plpgsql security definer set search_path='' as $$
declare e public.enquiries;
begin
 if tg_op='DELETE' then
  if exists(select 1 from public.enquiries where id=old.enquiry_id) then
   raise exception using errcode='23514',message='ENQUIRY_REPLY_IMMUTABLE';end if;
  return old;
 end if;
 if tg_op='UPDATE' then
  if (new.id,new.enquiry_id,new.owner_id,new.created_at) is distinct from(old.id,old.enquiry_id,old.owner_id,old.created_at)
    or new.message is not null or not exists(select 1 from public.enquiry_messages where id=old.id
     and enquiry_id=old.enquiry_id and message_type='owner_reply' and redaction_status='redacted') then
   raise exception using errcode='23514',message='ENQUIRY_REPLY_IMMUTABLE';end if;
 else
  select * into strict e from public.enquiries where id=new.enquiry_id for update;
  if new.owner_id<>e.owner_id or new.created_at<e.created_at or new.message is null
    or char_length(btrim(new.message)) not between 1 and 1200 then
   raise exception using errcode='23514',message='ENQUIRY_REPLY_SOURCE_MISMATCH';end if;
 end if;
 return new;
end;$$;
create trigger enquiry_reply_guard before insert or update or delete on public.enquiry_replies
 for each row execute function private.guard_enquiry_reply();

-- SQL-owner-only one-way redaction: canonical body and compatibility reads clear
-- atomically. No API role can update messages or invoke any trigger helper.
create function private.sync_enquiry_redaction() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.message_type='initial' then update public.enquiries set message=null where id=new.enquiry_id;
 else update public.enquiry_replies set message=null where id=new.id;end if;
 insert into public.audit_events(action,target_type,target_id)
  values('enquiry.message_redacted','enquiry',new.enquiry_id);
 return null;
end;$$;
create trigger enquiry_message_00_redaction after update on public.enquiry_messages
 for each row execute function private.sync_enquiry_redaction();

create function private.check_enquiry_message_consistency() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid; e public.enquiries;
begin
 if tg_table_name='enquiries' then target:=coalesce(new.id,old.id);
 else target:=coalesce(new.enquiry_id,old.enquiry_id);end if;
 select * into e from public.enquiries where id=target;
 if not found then return null;end if;
 if (select count(*) from public.enquiry_messages where enquiry_id=e.id and message_type='initial')<>1 or
   exists(select 1 from public.enquiry_messages m where m.enquiry_id=e.id and m.message_type='initial'
    and (m.id<>e.id or m.sender_id<>e.student_id or m.body is distinct from e.message)) or
   (select count(*) from public.enquiry_messages where enquiry_id=e.id and message_type='owner_reply')<>
   (select count(*) from public.enquiry_replies where enquiry_id=e.id) then
  raise exception using errcode='23514',message='ENQUIRY_MESSAGE_HISTORY_INCONSISTENT';end if;
 return null;
end;$$;
create constraint trigger enquiry_history_consistent after insert or update on public.enquiries
 deferrable initially deferred for each row execute function private.check_enquiry_message_consistency();
create constraint trigger enquiry_reply_history_consistent after insert or update or delete on public.enquiry_replies
 deferrable initially deferred for each row execute function private.check_enquiry_message_consistency();
create constraint trigger enquiry_message_history_consistent after insert or update or delete on public.enquiry_messages
 deferrable initially deferred for each row execute function private.check_enquiry_message_consistency();

-- Only this INSERT changes in the existing guarded writer. Retain the current
-- 24-hour idempotency response/status, actor predicates and optimistic contracts.
create or replace function private.legacy_create_enquiry(p_listing_id uuid,p_student_id uuid,p_message text,p_idempotency_key text,p_request_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare existing public.idempotency_keys;new_id uuid;owner uuid;body jsonb;
begin
 select * into existing from public.idempotency_keys where user_id=p_student_id and scope='create_enquiry' and key=p_idempotency_key;
 if existing.id is not null then
  if existing.request_hash<>p_request_hash then raise exception using errcode='22023',message='IDEMPOTENCY_KEY_REUSED';end if;
  return jsonb_build_object('status',coalesce(existing.response_status,202),'replayed',true,'data',existing.response_body);
 end if;
 insert into public.idempotency_keys(user_id,scope,key,request_hash) values(p_student_id,'create_enquiry',p_idempotency_key,p_request_hash);
 select owner_id into owner from public.listings where id=p_listing_id and status='published' and deleted_at is null;
 if owner is null then raise exception using errcode='P0002',message='LISTING_NOT_FOUND';end if;
 if owner=p_student_id then raise exception using errcode='22023',message='OWNER_CANNOT_ENQUIRE';end if;
 insert into public.enquiries(listing_id,student_id,owner_id,message,idempotency_key)
  values(p_listing_id,p_student_id,owner,btrim(p_message),p_idempotency_key) returning id into new_id;
 body:=jsonb_build_object('id',new_id,'state','open');
 update public.idempotency_keys set response_status=201,response_body=body where user_id=p_student_id and scope='create_enquiry' and key=p_idempotency_key;
 return jsonb_build_object('status',201,'replayed',false,'data',body);
exception when unique_violation then raise exception using errcode='23505',message='ACTIVE_ENQUIRY_EXISTS';
end;$$;

alter table public.enquiry_messages enable row level security;
revoke all on public.enquiry_messages from public,anon,authenticated,service_role;
grant select on public.enquiry_messages to authenticated,service_role;
create policy enquiry_messages_participant_select on public.enquiry_messages for select to authenticated
 using(public.can_access('enquiry.read',enquiry_id));
revoke all on function private.guard_enquiry_thread(),private.guard_enquiry_message(),private.sync_enquiry_messages(),
 private.guard_enquiry_reply(),private.sync_enquiry_redaction(),private.check_enquiry_message_consistency(),
 private.legacy_create_enquiry(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
comment on table public.enquiry_messages is 'Private v1 initial/one-reply history; no staff override. Legacy fields are guarded compatibility mirrors. Parent retention deletion cascades.';
comment on column public.enquiries.revision_snapshot_status is 'Existing rows are legacy_unknown; no current revision is falsely attributed to an old enquiry. All new INSERTs capture the same-listing approved pointer.';
comment on column public.enquiries.status is 'Read-only canonical status alias of compatibility state. Blocked is reserved; no public block operation is introduced in Stage 7.1.';
comment on column public.enquiries.idempotency_key is 'Creation key retained with the thread, when provable. Existing 24-hour response-cache/replay policy remains; lifecycle policy is Stage 7.2.';
