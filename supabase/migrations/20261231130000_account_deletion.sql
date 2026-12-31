-- Private identity tombstones allow retained records to outlive Auth deletion
-- without reassigning immutable owners, senders or review actors.
create table private.retained_subjects(id uuid primary key);
alter table private.retained_subjects enable row level security;
revoke all on private.retained_subjects from public,anon,authenticated,service_role;
insert into private.retained_subjects select id from auth.users;
create function private.retain_auth_subject() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into private.retained_subjects(id) values(new.id) on conflict do nothing;return new;end;$$;
create trigger aa_retain_auth_subject after insert on auth.users for each row execute function private.retain_auth_subject();
revoke all on function private.retain_auth_subject() from public,anon,authenticated,service_role;
do $$declare r record;begin
 for r in select c.conrelid::regclass target,c.conname,a.attname,c.convalidated
  from pg_constraint c join pg_namespace n on n.oid=c.connamespace
  join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
  where c.contype='f' and c.confrelid='auth.users'::regclass and n.nspname='public'
   and c.conrelid<>'public.profiles'::regclass
   and not(c.conrelid='public.staff_memberships'::regclass and a.attname='user_id')
   and cardinality(c.conkey)=1 loop
  execute format('alter table %s drop constraint %I',r.target,r.conname);
  execute format('alter table %s add constraint %I foreign key(%I) references private.retained_subjects(id) on delete restrict on update restrict not valid',r.target,r.conname,r.attname);
  if r.convalidated then execute format('alter table %s validate constraint %I',r.target,r.conname);end if;
 end loop;
end;$$;

create table private.account_deletion_requests(
 id uuid primary key default gen_random_uuid(),user_id uuid not null unique references private.retained_subjects(id),
 requested_at timestamptz not null default now(),purge_after timestamptz not null default now()+interval '30 days',
 revoked_at timestamptz,completed_at timestamptz,lease_id uuid,lease_until timestamptz,
 on_hold boolean not null default false,hold_reference text check(hold_reference is null or char_length(hold_reference) between 1 and 160),
 check(purge_after>=requested_at+interval '30 days'),check(not on_hold or hold_reference is not null)
);
alter table private.account_deletion_requests enable row level security;
revoke all on private.account_deletion_requests from public,anon,authenticated,service_role;
create index account_deletion_due_idx on private.account_deletion_requests(purge_after) where completed_at is null and not on_hold;
create function public.request_account_deletion(p_actor uuid,p_expected_updated_at timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles;l public.listings;result private.account_deletion_requests;
begin
 select * into p from public.profiles where id=p_actor for update;
 perform 1 from auth.users where id=p_actor for update;
 perform 1 from public.staff_memberships where user_id=p_actor and active and revoked_at is null for share;
 if private.active_account_type(p_actor) is null or exists(select 1 from public.staff_memberships where user_id=p_actor and active and revoked_at is null) then
  raise exception using errcode='42501',message='AUTHORIZATION_DENIED';end if;
 if p_expected_updated_at is null or p.updated_at<>p_expected_updated_at then raise exception using errcode='40001',message='VERSION_CONFLICT';end if;
 insert into private.account_deletion_requests(user_id) values(p_actor) returning * into result;
 -- Keep listing identity/history. Immediate archival/deletion gates all public
 -- projections and schedules media under the existing 30-day cleanup policy.
 for l in select * from public.listings where owner_id=p_actor and status<>'archived' and deleted_at is null order by id for update loop
  perform public.transition_listing(p_actor,l.id,l.version,'archive');
 end loop;
 update public.listings set deleted_at=coalesce(deleted_at,now()) where owner_id=p_actor and deleted_at is null;
 update public.enquiries set state='closed',closed_at=coalesce(closed_at,now()) where (student_id=p_actor or owner_id=p_actor) and state in('open','replied');
 insert into public.audit_events(actor_id,action,target_type,target_id) values(p_actor,'account.deletion_requested','profile',p_actor);
 update public.profiles set status='deleted',deleted_at=now(),display_name='Deleted account',city='' where id=p_actor;
 -- Provider refresh/session rows are private infrastructure. Revocation is in
 -- the request transaction; the worker also bans the identity and later uses
 -- the supported Auth Admin API for the irreversible Auth-user deletion.
 delete from auth.sessions where user_id=p_actor;
 return jsonb_build_object('id',result.id,'status','account_disabled','purge_after',result.purge_after);
end;$$;

create function public.account_deletion_jobs(p_action text,p_request uuid default null,p_lease uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r private.account_deletion_requests;result jsonb:='[]'::jsonb;begin
 if p_action='claim' then
  delete from private.account_deletion_requests where completed_at<now()-interval '24 months';
  for r in select * from private.account_deletion_requests where completed_at is null and not on_hold
    and (revoked_at is null or purge_after<=now()) and (lease_until is null or lease_until<now())
    order by requested_at for update skip locked limit 3 loop
   update private.account_deletion_requests set lease_id=gen_random_uuid(),lease_until=now()+interval '5 minutes' where id=r.id returning * into r;
   result:=result||jsonb_build_array(jsonb_build_object('id',r.id,'user_id',r.user_id,'lease_id',r.lease_id,'purge_due',r.purge_after<=now()));
  end loop;return result;
 end if;
 select * into r from private.account_deletion_requests where id=p_request for update;
 if r.id is null or r.on_hold or r.completed_at is not null or r.lease_id is distinct from p_lease or r.lease_until<now() then
  raise exception using errcode='55000',message='STATE_NOT_ALLOWED';end if;
 if p_action='revoked' then update private.account_deletion_requests set revoked_at=coalesce(revoked_at,now()),lease_id=null,lease_until=null where id=r.id;
 elsif p_action='purged' then
  if r.purge_after>now() or exists(select 1 from auth.users where id=r.user_id) then raise exception using errcode='55000',message='STATE_NOT_ALLOWED';end if;
  update private.account_deletion_requests set revoked_at=coalesce(revoked_at,now()),completed_at=now(),lease_id=null,lease_until=null where id=r.id;
  insert into public.audit_events(action,target_type,target_id) values('account.deletion_completed','profile',r.user_id);
 else raise exception using errcode='22023',message='VALIDATION_ERROR';end if;
 return jsonb_build_object('status','recorded');
end;$$;
revoke all on function public.request_account_deletion(uuid,timestamptz),public.account_deletion_jobs(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.request_account_deletion(uuid,timestamptz),public.account_deletion_jobs(text,uuid,uuid) to service_role;
notify pgrst,'reload schema';
