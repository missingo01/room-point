-- Full-stack integration: atomic owner creation and protected operational controls.
-- Existing migrations remain append-only. Public signup/upload gates are not opened.
create function public.create_owner_listing(p_actor uuid,p_snapshot jsonb,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare cached public.idempotency_keys; created jsonb; revision jsonb; fingerprint text;
begin
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=p_actor for share of p,u;
 if private.active_account_type(p_actor) is distinct from 'owner' then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if p_key is null or char_length(p_key) not between 8 and 160 or not private.valid_listing_snapshot(p_snapshot) then
  raise exception using errcode='22023',message='INVALID_LISTING_SNAPSHOT'; end if;
 -- Serialize the actor's quota and all creation keys, not only identical retries.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':owner.create',0));
 fingerprint:=encode(extensions.digest(p_snapshot::text,'sha256'),'hex');
 select * into cached from public.idempotency_keys where user_id=p_actor and scope='owner.create' and key=p_key;
 if found then
  if cached.request_hash<>fingerprint then raise exception using errcode='22023',message='IDEMPOTENCY_KEY_REUSED'; end if;
  return cached.response_body;
 end if;
 if (select count(*) from public.listings where owner_id=p_actor and created_at>now()-interval '1 day')>=30 then
  raise exception using errcode='54000',message='RATE_LIMITED'; end if;
 created:=public.create_listing_draft(p_actor,'listing-'||replace(gen_random_uuid()::text,'-',''),p_snapshot);
 revision:=public.transition_listing(p_actor,(created->>'id')::uuid,(created->>'version')::bigint,'save_revision',p_snapshot);
 insert into public.idempotency_keys(user_id,scope,key,request_hash,response_status,response_body)
 values(p_actor,'owner.create',p_key,fingerprint,201,revision);
 return revision;
end;$$;
revoke all on function public.create_owner_listing(uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.create_owner_listing(uuid,jsonb,text) to service_role;

create table public.platform_settings (
 id boolean primary key default true check(id),
 maintenance boolean not null default false,
 version bigint not null default 1 check(version>0),
 updated_at timestamptz not null default now()
);
insert into public.platform_settings(id) values(true);
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public,anon,authenticated,service_role;

create function public.platform_availability() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('maintenance',maintenance) from public.platform_settings where id;
$$;
revoke all on function public.platform_availability() from public,anon,authenticated,service_role;
grant execute on function public.platform_availability() to anon,authenticated,service_role;

create function public.admin_workspace(p_limit integer default 20,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if private.active_staff_role(auth.uid()) is distinct from 'admin' then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 999999 then
  raise exception using errcode='22023',message='VALIDATION_ERROR';end if;
 return jsonb_build_object(
  'settings',(select jsonb_build_object('maintenance',maintenance,'version',version,'updated_at',updated_at) from public.platform_settings where id),
  'counts',jsonb_build_object('owners',(select count(*) from public.profiles where account_type='owner' and deleted_at is null),
   'listings',(select count(*) from public.listings where deleted_at is null),
   'published',(select count(*) from public.listings where status='published' and deleted_at is null),
   'open_reports',(select count(*) from public.listing_reports where status='open')),
  'owners',coalesce((select jsonb_agg(v order by v.created_at desc,v.id desc) from
   (select id,display_name,status,created_at,updated_at from public.profiles
    where account_type='owner' and deleted_at is null order by created_at desc,id desc limit p_limit offset p_offset) v),'[]'::jsonb),
  'owner_page',jsonb_build_object('limit',p_limit,'offset',p_offset,'has_more',exists(select 1 from public.profiles where account_type='owner' and deleted_at is null offset p_offset+p_limit limit 1)));
end;$$;
create function public.set_platform_maintenance(p_enabled boolean,p_expected_version bigint,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result public.platform_settings;
begin
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=auth.uid() for share of p,u;
 perform 1 from public.staff_memberships where user_id=auth.uid() and active and revoked_at is null for share;
 if private.active_staff_role(auth.uid()) is distinct from 'admin' then raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if p_enabled is null or p_expected_version is null or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500 then
  raise exception using errcode='22023',message='VALIDATION_ERROR'; end if;
 select * into result from public.platform_settings where id for update;
 if result.version<>p_expected_version then raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
 update public.platform_settings set maintenance=p_enabled,version=version+1,updated_at=now() where id returning * into result;
 insert into public.audit_events(actor_id,action,target_type,reason,metadata)
 values(auth.uid(),'platform.maintenance_changed','platform',p_reason,jsonb_build_object('version',result.version));
 return jsonb_build_object('maintenance',result.maintenance,'version',result.version,'updated_at',result.updated_at);
end;$$;
create function public.set_owner_account_status(p_target uuid,p_status text,p_expected_updated_at timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target public.profiles;
begin
 -- Account locks use deterministic UUID order to avoid cross-admin deadlocks.
 perform 1 from public.profiles where id in(auth.uid(),p_target) order by id for update;
 perform 1 from auth.users where id in(auth.uid(),p_target) order by id for share;
 perform 1 from public.staff_memberships where user_id in(auth.uid(),p_target) and active and revoked_at is null order by user_id for share;
 if private.active_staff_role(auth.uid()) is distinct from 'admin' or auth.uid()=p_target then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 select * into target from public.profiles where id=p_target and account_type='owner' and deleted_at is null;
 if target.id is null or exists(select 1 from public.staff_memberships where user_id=p_target and active and revoked_at is null) then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 if p_status is null or p_status not in('active','suspended') or p_expected_updated_at is null
  or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500 then raise exception using errcode='22023',message='VALIDATION_ERROR'; end if;
 if target.updated_at<>p_expected_updated_at then raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
 update public.profiles set status=p_status where id=p_target returning * into target;
 insert into public.audit_events(actor_id,action,target_type,target_id,reason)
 values(auth.uid(),'account.'||p_status,'profile',p_target,p_reason);
 return jsonb_build_object('id',target.id,'display_name',target.display_name,'status',target.status,'updated_at',target.updated_at);
end;$$;
revoke all on function public.admin_workspace(integer,integer),public.set_platform_maintenance(boolean,bigint,text),
 public.set_owner_account_status(uuid,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.admin_workspace(integer,integer),public.set_platform_maintenance(boolean,bigint,text),
 public.set_owner_account_status(uuid,text,timestamptz,text) to authenticated;

-- New operational events must not make the existing global history unreadable.
create or replace function public.audit_history(p_limit integer default 20,p_target_type text default null,
 p_target_id uuid default null,p_action text default null,p_request_id uuid default null,
 p_before_time timestamptz default null,p_before_id uuid default null)
returns table(id uuid,actor_id uuid,actor_role text,action text,target_type text,target_id uuid,
 revision_id uuid,created_at timestamptz,request_id uuid,event_version smallint,metadata jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if private.active_staff_role(auth.uid()) is null then raise exception using errcode='42501',message='STAFF_REQUIRED'; end if;
 if p_limit is null or p_limit not between 1 and 51 or
  (p_target_type is not null and p_target_type not in ('listing','report','media','media_deletion','staff_membership','enquiry','platform','profile')) or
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
notify pgrst,'reload schema';
