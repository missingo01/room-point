-- Stage 2.3. Forward-only change; keep the deployed role/staff read contract.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

alter table public.profiles
  add column account_type text generated always as (role) stored,
  add column status text not null default 'active'
    check (status in ('active', 'suspended', 'deleted'));
update public.profiles set status = 'deleted' where deleted_at is not null;
alter table public.profiles add constraint profiles_deletion_status_check
  check ((status = 'deleted') = (deleted_at is not null));
comment on column public.profiles.role is
  'Compatibility backing field for account_type. Student/owner only; client immutable.';

create function private.initial_profile_name(metadata jsonb, email_address text)
returns text language sql immutable set search_path = '' as $$
  select case when char_length(candidate) >= 2 then left(candidate, 80)
    else 'Room Point user' end
  from (select coalesce(
    nullif(btrim(regexp_replace(metadata->>'full_name', '[[:cntrl:]]', '', 'g')), ''),
    nullif(split_part(email_address, '@', 1), ''), 'Room Point user') as candidate) names;
$$;
revoke all on function private.initial_profile_name(jsonb, text) from public, anon, authenticated, service_role;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name, role, status, deleted_at)
  values (new.id, private.initial_profile_name(new.raw_user_meta_data, new.email),
    case when coalesce(new.raw_user_meta_data->>'account_type', new.raw_user_meta_data->>'role') = 'owner'
      then 'owner' else 'student' end,
    case when new.deleted_at is not null then 'deleted' else 'active' end, new.deleted_at)
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;

-- Repair missing legacy profiles without changing existing account choices.
insert into public.profiles(id, display_name, role, status, deleted_at, created_at)
select u.id, private.initial_profile_name(u.raw_user_meta_data, u.email),
  case when coalesce(u.raw_user_meta_data->>'account_type', u.raw_user_meta_data->>'role') = 'owner'
    then 'owner' else 'student' end,
  case when u.deleted_at is not null then 'deleted' else 'active' end,
  u.deleted_at, coalesce(u.created_at, now())
from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id);

create or replace function public.prevent_profile_role_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user not in ('postgres', 'supabase_admin') and (
    new.id is distinct from old.id or new.role is distinct from old.role or
    new.status is distinct from old.status or new.deleted_at is distinct from old.deleted_at or
    new.created_at is distinct from old.created_at or new.updated_at is distinct from old.updated_at
  ) then
    raise exception using errcode = '42501', message = 'PROFILE_PROTECTED_FIELDS_READONLY';
  end if;
  return new;
end;
$$;
revoke all on function public.prevent_profile_role_change() from public, anon, authenticated, service_role;
revoke all on public.profiles from public, anon, authenticated, service_role;
grant select on public.profiles to authenticated, service_role;
grant update (display_name, city) on public.profiles to authenticated;
drop policy profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid() and status = 'active' and deleted_at is null)
  with check (id = auth.uid() and status = 'active' and deleted_at is null);

alter table public.staff_members rename to staff_memberships;
alter table public.staff_memberships rename column created_at to granted_at;
alter table public.staff_memberships rename column created_by to granted_by;
alter table public.staff_memberships drop constraint staff_members_pkey;
alter table public.staff_memberships drop constraint staff_members_created_by_fkey;
alter table public.staff_memberships alter column user_id set not null;
alter table public.staff_memberships
  add column id uuid not null default gen_random_uuid() primary key,
  add column revoked_at timestamptz,
  add column revoked_by uuid references auth.users(id) on delete set null,
  add column reason text not null default 'Legacy membership requires operator review',
  add column operator_reference text not null default 'migration:20261226042054',
  add column revocation_reason text,
  add column revocation_reference text,
  add constraint staff_memberships_granted_by_fkey foreign key (granted_by)
    references auth.users(id) on delete set null;

-- Legacy privilege has no reviewed grant reason. Preserve the row, fail closed.
update public.staff_memberships set active = false, revoked_at = greatest(clock_timestamp(), granted_at),
  revocation_reason = 'Legacy membership requires operator review',
  revocation_reference = 'migration:20261226042054';
alter table public.staff_memberships
  alter column reason drop default,
  alter column operator_reference drop default,
  add constraint staff_memberships_reason_check check (char_length(btrim(reason)) between 3 and 500),
  add constraint staff_memberships_reference_check check (char_length(btrim(operator_reference)) between 3 and 160),
  add constraint staff_memberships_revocation_check check (
    (active and revoked_at is null and revoked_by is null and revocation_reason is null and revocation_reference is null)
    or (not active and revoked_at is not null and revoked_at >= granted_at
      and revocation_reason is not null and revocation_reference is not null
      and char_length(btrim(revocation_reason)) between 3 and 500
      and char_length(btrim(revocation_reference)) between 3 and 160)
  );
create unique index one_active_staff_membership_per_user
  on public.staff_memberships(user_id) where active;
create index staff_memberships_user_history_idx on public.staff_memberships(user_id, granted_at desc);
insert into public.audit_events(action, target_type, target_id, reason, metadata)
select 'staff_membership.legacy_quarantined', 'staff_membership', id, revocation_reason,
  jsonb_build_object('user_id', user_id, 'role', role, 'operator_reference', revocation_reference)
from public.staff_memberships;

create or replace function public.is_staff(required_roles text[] default array['moderator', 'admin'])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_memberships s
    join public.profiles p on p.id = s.user_id
    join auth.users u on u.id = s.user_id
    where s.user_id = auth.uid() and s.active and s.revoked_at is null
      and s.role = any(required_roles) and p.status = 'active' and p.deleted_at is null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  );
$$;
revoke all on function public.is_staff(text[]) from public, anon;
grant execute on function public.is_staff(text[]) to authenticated, service_role;

drop policy staff_members_staff_select on public.staff_memberships;
create policy staff_memberships_admin_select on public.staff_memberships
  for select to authenticated using (public.is_staff(array['admin']));
revoke all on public.staff_memberships from public, anon, authenticated, service_role;
grant select on public.staff_memberships to authenticated, service_role;

-- Old deployed functions can read until the new API is released. Never bypass RLS.
create view public.staff_members with (security_invoker = true) as
select user_id, role, active, granted_at as created_at, granted_by as created_by
from public.staff_memberships;
revoke all on public.staff_members from public, anon, authenticated, service_role;
grant select on public.staff_members to authenticated, service_role;

create function private.grant_staff_membership(
  p_user_id uuid, p_role text, p_granted_by uuid, p_reason text, p_operator_reference text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  membership_id uuid;
begin
  if p_granted_by = p_user_id then
    raise exception using errcode = '42501', message = 'STAFF_SELF_GRANT_FORBIDDEN';
  end if;
  if p_role is null or p_role not in ('moderator', 'admin') or p_reason is null or
     char_length(btrim(p_reason)) not between 3 and 500 or p_operator_reference is null or
     char_length(btrim(p_operator_reference)) not between 3 and 160 then
    raise exception using errcode = '22023', message = 'STAFF_GRANT_INVALID';
  end if;
  -- Lock the identity while checking eligibility and inserting its membership.
  perform 1 from auth.users u join public.profiles p on p.id = u.id
  where u.id = p_user_id and p.status = 'active' and p.deleted_at is null
    and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until <= now()) for update of u, p;
  if not found then
    raise exception using errcode = '22023', message = 'STAFF_TARGET_NOT_ELIGIBLE';
  end if;
  insert into public.staff_memberships(user_id, role, active, granted_by, reason, operator_reference)
  values (p_user_id, p_role, true, p_granted_by, btrim(p_reason), btrim(p_operator_reference))
  returning id into membership_id;
  insert into public.audit_events(actor_id, action, target_type, target_id, reason, metadata)
  values (p_granted_by, 'staff_membership.granted', 'staff_membership', membership_id, btrim(p_reason),
    jsonb_build_object('user_id', p_user_id, 'role', p_role,
      'operator_reference', btrim(p_operator_reference), 'database_actor', session_user,
      'operator_context', current_setting('room_point.operator_context', true)));
  return membership_id;
end;
$$;

create function private.revoke_staff_membership(
  p_membership_id uuid, p_revoked_by uuid, p_reason text, p_operator_reference text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  membership public.staff_memberships;
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 or
     p_operator_reference is null or char_length(btrim(p_operator_reference)) not between 3 and 160 then
    raise exception using errcode = '22023', message = 'STAFF_REVOCATION_INVALID';
  end if;
  select * into membership from public.staff_memberships where id = p_membership_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'STAFF_MEMBERSHIP_NOT_FOUND';
  end if;
  if not membership.active then return membership.id; end if;
  update public.staff_memberships set active = false, revoked_at = clock_timestamp(),
    revoked_by = p_revoked_by, revocation_reason = btrim(p_reason), revocation_reference = btrim(p_operator_reference)
  where id = membership.id;
  insert into public.audit_events(actor_id, action, target_type, target_id, reason, metadata)
  values (p_revoked_by, 'staff_membership.revoked', 'staff_membership', membership.id, btrim(p_reason),
    jsonb_build_object('user_id', membership.user_id, 'role', membership.role,
      'operator_reference', btrim(p_operator_reference), 'database_actor', session_user,
      'operator_context', current_setting('room_point.operator_context', true)));
  return membership.id;
end;
$$;
revoke all on function private.grant_staff_membership(uuid, text, uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function private.revoke_staff_membership(uuid, uuid, text, text)
  from public, anon, authenticated, service_role;

-- Grant/revoke operations are owner-only SQL, never public/service-role RPCs.
comment on table public.staff_memberships is 'Operator-managed staff grants and revocations. No browser or Edge write access.';
