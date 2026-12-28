-- Stage 5.5. Preserve old events verbatim; do not invent historical actor roles.
alter table public.audit_events
 add column event_version smallint not null default 0,
 add column actor_role text not null default 'legacy_unknown',
 add column revision_id uuid,
 add column conflict_owner_id uuid,
 drop constraint audit_events_actor_id_fkey;
-- Preserve the own-property complaint denial even after the source rows expire.
-- Only this new auxiliary marker is populated; old event fields stay verbatim.
update public.audit_events a set conflict_owner_id=l.owner_id from public.listings l
 where (a.target_type='listing' and a.target_id=l.id and a.action='listing.reported')
 or (a.target_type='report' and (a.metadata->>'listing_id'=l.id::text or exists(
   select 1 from public.listing_reports r where r.id=a.target_id and r.listing_id=l.id)));
alter function private.can_access(uuid,text,uuid) rename to pre_audit_can_access;
create function private.can_access(p_actor uuid,p_action text,p_target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.pre_audit_can_access(p_actor,p_action,p_target) and
  (p_action<>'audit.read' or not exists(select 1 from public.audit_events a
    where a.id=p_target and a.conflict_owner_id=p_actor));
$$;
-- Actor/revision UUIDs are retained pseudonymous references, not cascading FKs.
-- Account/resource deletion must not rewrite immutable retained history.
alter table public.audit_events add constraint audit_events_envelope_check check (
 event_version in (0,1) and actor_role in ('legacy_unknown','unknown','system','operator','student','owner','moderator','admin')
 and (event_version=0 or (request_id is not null and jsonb_typeof(metadata)='object')));
create index audit_events_history_idx on public.audit_events(created_at desc,id desc);
create index audit_events_entity_history_idx on public.audit_events(target_type,target_id,created_at desc,id desc);
create index audit_events_request_idx on public.audit_events(request_id,created_at desc,id desc) where request_id is not null;
-- The compound indexes cover these old prefixes; avoid duplicate index writes
-- and storage on the Free-tier database.
drop index public.audit_events_created_idx;
drop index public.audit_events_target_idx;

create function private.safe_audit_metadata(p_value jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare result jsonb:='{}'::jsonb; k text; v jsonb;
begin
 if jsonb_typeof(p_value) is distinct from 'object' then return result; end if;
 for k,v in select * from jsonb_each(p_value) loop
  if (k in ('listing_id','revision_id','report_id','user_id') and jsonb_typeof(v)='string'
       and v#>>'{}' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')
   or (k in ('version','revision_version','deleted','retry') and jsonb_typeof(v)='number'
       and v::text ~ '^[0-9]{1,15}$')
   or (k in ('replayed','reason_present') and jsonb_typeof(v)='boolean')
   or (k in ('status','from_state') and v#>>'{}' in
       ('draft','pending_review','published','rejected','paused','unavailable','hidden','archived','ready','removed'))
   or (k='report_status' and v#>>'{}' in ('open','resolved','dismissed'))
   or (k in ('role','actor_role') and v#>>'{}' in ('owner','student','moderator','admin','operator','system','unknown'))
   or (k='policy_version' and v='"rp-media-v1"'::jsonb)
   or (k='bucket' and v#>>'{}' in ('listing-media','listing-media-quarantine'))
   or (k='category' and v#>>'{}' in ('misleading_description','incorrect_rent_or_deposit','incorrect_availability',
       'misleading_photographs','unsafe_or_discriminatory_rules','duplicate_listing','other_concern'))
   or (k='operator_context' and v#>>'{}' ~ '^(local:operator|github:run:[0-9]{1,20})$') then
   result:=result||jsonb_build_object(k,v);
  end if;
 end loop;
 return result;
end;$$;

create function private.prepare_audit_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare headers jsonb; correlation text; revision text;
begin
 -- Only bounded identifiers, enums, counters and booleans enter new history.
 -- Free-text reasons remain in their source domain; audit stores presence only.
 new.metadata:=private.safe_audit_metadata(new.metadata)||jsonb_build_object('reason_present',
   nullif(btrim(new.reason),'') is not null or nullif(btrim(new.metadata->>'reason'),'') is not null);
 new.reason:=null;
 new.event_version:=1;
 new.created_at:=clock_timestamp();
 if new.action like 'staff_membership.%' then new.actor_role:='operator';
 elsif new.actor_id is null then new.actor_role:='system';
 else new.actor_role:=coalesce(private.active_staff_role(new.actor_id),private.active_account_type(new.actor_id),'unknown'); end if;
 new.metadata:=jsonb_set(new.metadata,'{actor_role}',to_jsonb(new.actor_role));
 begin headers:=nullif(current_setting('request.headers',true),'')::jsonb;
 exception when invalid_text_representation then headers:='{}'; end;
 correlation:=headers->>'x-request-id';
 if new.request_id is null and correlation ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
  new.request_id:=correlation::uuid; end if;
 new.request_id:=coalesce(new.request_id,gen_random_uuid());
 revision:=new.metadata->>'revision_id';
 new.revision_id:=case when revision is not null then revision::uuid else null end;
 if new.revision_id is null and new.target_type='listing' then
  select coalesce(l.published_revision_id,(select r.id from public.listing_revisions r
    where r.listing_id=l.id order by r.revision_number desc limit 1)) into new.revision_id
    from public.listings l where l.id=new.target_id;
 elsif new.revision_id is null and new.target_type='media' then
  select revision_id into new.revision_id from public.media_uploads where id=new.target_id;
 end if;
 new.conflict_owner_id:=null;
 if new.target_type='listing' and new.action='listing.reported' then
  select owner_id into new.conflict_owner_id from public.listings where id=new.target_id;
 elsif new.target_type='report' then
  select l.owner_id into new.conflict_owner_id from public.listings l where
   l.id::text=new.metadata->>'listing_id' or exists(select 1 from public.listing_reports r
    where r.id=new.target_id and r.listing_id=l.id) limit 1;
 end if;
 return new;
end;$$;
create trigger audit_prepare before insert on public.audit_events for each row execute function private.prepare_audit_event();

create function private.guard_audit_history() returns trigger
language plpgsql set search_path='' as $$
begin
 -- Existing definer retention can delete expired events only. API roles have
 -- no DELETE privilege. No caller-controlled GUC or mutable bypass flag exists.
 if tg_op='DELETE' then
  if old.created_at < now()-interval '24 months' then return old; end if;
 end if;
 raise exception using errcode='42501',message='AUDIT_APPEND_ONLY';
end;$$;
create trigger audit_immutable before update or delete on public.audit_events for each row execute function private.guard_audit_history();
create trigger audit_no_truncate before truncate on public.audit_events for each statement execute function private.guard_audit_history();

create function private.audit_report_submission() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.audit_events(actor_id,action,target_type,target_id,metadata)
 values(new.reporter_id,'listing.reported','listing',new.listing_id,
  jsonb_build_object('listing_id',new.listing_id,'report_id',new.id,'category',new.category));
 return new;
end;$$;
create trigger report_submission_audit after insert on public.listing_reports
 for each row execute function private.audit_report_submission();

create function private.audit_media_deletion() returns trigger
language plpgsql security definer set search_path='' as $$
declare upload public.media_uploads;
begin
 if new.state='deleted' and old.state<>'deleted' then
  if exists(select 1 from storage.objects where bucket_id=new.bucket_id and name=new.storage_path) then
   raise exception using errcode='23514',message='MEDIA_STORAGE_DELETE_UNCONFIRMED'; end if;
  select * into upload from public.media_uploads where new.storage_path in (raw_path,display_path,thumbnail_path) limit 1;
  insert into public.audit_events(action,target_type,target_id,metadata)
  values('media.deleted',case when upload.id is null then 'media_deletion' else 'media' end,
   coalesce(upload.id,new.ticket),jsonb_build_object('listing_id',upload.listing_id,
    'revision_id',upload.revision_id,'bucket',new.bucket_id,'deleted',1));
 end if;
 return new;
end;$$;
create trigger media_deletion_audit after update on public.media_deletions
 for each row execute function private.audit_media_deletion();

create function public.audit_history(p_limit integer default 20,p_target_type text default null,
 p_target_id uuid default null,p_action text default null,p_request_id uuid default null,
 p_before_time timestamptz default null,p_before_id uuid default null)
returns table(id uuid,actor_id uuid,actor_role text,action text,target_type text,target_id uuid,
 revision_id uuid,created_at timestamptz,request_id uuid,event_version smallint,metadata jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if private.active_staff_role(auth.uid()) is null then raise exception using errcode='42501',message='STAFF_REQUIRED'; end if;
 if p_limit is null or p_limit not between 1 and 51 or
  (p_target_type is not null and p_target_type not in ('listing','report','media','media_deletion','staff_membership','enquiry')) or
  (p_target_id is not null and p_target_type is null) or
  (p_action is not null and (char_length(p_action)>80 or p_action !~ '^[a-z_]+\.[a-z_]+$')) or
  ((p_before_time is null)<>(p_before_id is null)) or not coalesce(isfinite(p_before_time),true) then
  raise exception using errcode='22023',message='INVALID_AUDIT_QUERY'; end if;
 return query select a.id,a.actor_id,a.actor_role,a.action,a.target_type,a.target_id,a.revision_id,
  a.created_at,a.request_id,a.event_version,private.safe_audit_metadata(a.metadata)
 from public.audit_events a where private.can_access(auth.uid(),'audit.read',a.id)
  and (p_target_type is null or a.target_type=p_target_type) and (p_target_id is null or a.target_id=p_target_id)
  and (p_action is null or a.action=p_action) and (p_request_id is null or a.request_id=p_request_id)
  and (p_before_time is null or (a.created_at,a.id)<(p_before_time,p_before_id))
 order by a.created_at desc,a.id desc limit p_limit;
end;$$;
revoke all on function private.safe_audit_metadata(jsonb),private.prepare_audit_event(),private.guard_audit_history(),
 private.audit_report_submission(),private.audit_media_deletion(),private.pre_audit_can_access(uuid,text,uuid),
 private.can_access(uuid,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid) to authenticated;
comment on table public.audit_events is 'Append-only pseudonymous history; 24-month expiry only. Version 0 preserves legacy unknown role/correlation; version 1 has safe typed metadata and server role/time/correlation.';
