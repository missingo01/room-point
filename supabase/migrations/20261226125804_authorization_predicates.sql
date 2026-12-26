-- Stage 2.4: one database authority for API operations and direct Data API reads.
create function private.active_account_type(p_actor uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.account_type from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_actor and p.status = 'active' and p.deleted_at is null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now());
$$;
create function private.active_staff_role(p_actor uuid) returns text
language sql stable security definer set search_path = '' as $$
  select s.role from public.staff_memberships s
  where s.user_id = p_actor and s.active and s.revoked_at is null
    and private.active_account_type(p_actor) is not null;
$$;
create function private.public_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.listings l where l.id = p_listing
    and l.status = 'published' and l.availability <> 'unavailable' and l.deleted_at is null
    and private.active_account_type(l.owner_id) = 'owner');
$$;

alter table public.listings add column version bigint not null default 1 check (version > 0);
alter table public.listing_revisions add column version bigint not null default 1 check (version > 0);
alter table public.enquiries add column version bigint not null default 1 check (version > 0);
create function public.bump_resource_version() returns trigger
language plpgsql set search_path = '' as $$
begin new.version = old.version + 1; return new; end;
$$;
create trigger listings_bump_version before update on public.listings
  for each row execute function public.bump_resource_version();
create trigger listing_revisions_bump_version before update on public.listing_revisions
  for each row execute function public.bump_resource_version();
create trigger enquiries_bump_version before update on public.enquiries
  for each row execute function public.bump_resource_version();
revoke all on function public.bump_resource_version() from public, anon, authenticated, service_role;

create function private.can_access(p_actor uuid, p_action text, p_target uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  account_type text := private.active_account_type(p_actor);
  staff_role text := private.active_staff_role(p_actor);
begin
  if p_action = 'listing.public' then return private.public_listing(p_target); end if;
  if p_action = 'media.read' then
    return exists(select 1 from public.listing_media m join public.listings l on l.id = m.listing_id
      left join public.listing_revisions r on r.id = m.revision_id
      where m.id = p_target and m.deleted_at is null and l.deleted_at is null
        and (m.revision_id is null or r.listing_id = l.id)
        and ((m.approved and private.public_listing(l.id) and (m.revision_id is null or r.status = 'approved'))
          or (account_type = 'owner' and l.owner_id = p_actor)
          or staff_role in ('moderator', 'admin')));
  end if;
  if account_type is null then return false; end if;
  case p_action
    when 'actor.student' then return account_type = 'student';
    when 'profile.read' then return p_target = p_actor or staff_role in ('moderator', 'admin');
    when 'profile.update' then return p_target = p_actor;
    when 'staff.read' then return coalesce(staff_role = 'admin', false);
    when 'audit.read' then return coalesce(staff_role in ('moderator', 'admin'), false);
    when 'storage.upload' then return account_type = 'owner';
    when 'storage.read', 'storage.delete' then
      return exists(select 1 from storage.objects o where o.id = p_target and o.bucket_id = 'listing-media'
        and ((account_type = 'owner' and o.owner_id = p_actor::text
            and (p_action = 'storage.read' or not exists(select 1 from public.listing_media m where m.storage_path = o.name)))
          or (p_action = 'storage.read' and exists(select 1 from public.listing_media m
            where m.storage_path = o.name and private.can_access(p_actor, 'media.read', m.id)))));
    when 'listing.read', 'listing.own', 'listing.edit', 'revision.submit', 'enquiry.create', 'report.create' then
      return exists(select 1 from public.listings l where l.id = p_target and l.deleted_at is null and
        case p_action
          when 'listing.read' then (account_type = 'owner' and l.owner_id = p_actor) or staff_role in ('moderator', 'admin')
          when 'listing.own' then account_type = 'owner' and l.owner_id = p_actor
          when 'listing.edit' then account_type = 'owner' and l.owner_id = p_actor
            and l.status in ('draft', 'rejected') and l.published_at is null
          when 'revision.submit' then account_type = 'owner' and l.owner_id = p_actor
            and l.status in ('draft', 'rejected', 'published', 'paused', 'unavailable')
            and not exists(select 1 from public.listing_revisions r where r.listing_id = l.id and r.status = 'pending_review')
          else account_type = 'student' and l.owner_id <> p_actor and private.public_listing(l.id)
        end);
    when 'revision.read', 'revision.review', 'revision.decide' then
      return exists(select 1 from public.listing_revisions r join public.listings l on l.id = r.listing_id
        where r.id = p_target and l.deleted_at is null and
          case when p_action = 'revision.read' then (account_type = 'owner' and l.owner_id = p_actor)
              or staff_role in ('moderator', 'admin')
          else staff_role in ('moderator', 'admin') and l.owner_id <> p_actor and r.submitted_by <> p_actor
            and (p_action = 'revision.review' or (r.status = 'pending_review'
              and l.status in ('pending_review', 'published', 'paused', 'unavailable'))) end);
    when 'enquiry.read', 'enquiry.reply', 'enquiry.close' then
      return exists(select 1 from public.enquiries e join public.listings l on l.id = e.listing_id
        where e.id = p_target and
          case p_action
            when 'enquiry.read' then (account_type = 'student' and e.student_id = p_actor)
              or (account_type = 'owner' and e.owner_id = p_actor and l.owner_id = p_actor)
            when 'enquiry.close' then account_type = 'student' and e.student_id = p_actor and e.state in ('open', 'replied')
            else account_type = 'owner' and e.owner_id = p_actor and l.owner_id = p_actor
              and e.state = 'open' and l.deleted_at is null
          end);
    when 'reply.read' then
      return exists(select 1 from public.enquiry_replies r where r.id = p_target
        and private.can_access(p_actor, 'enquiry.read', r.enquiry_id));
    when 'report.read' then
      return exists(select 1 from public.listing_reports r where r.id = p_target
        and ((account_type = 'student' and r.reporter_id = p_actor) or staff_role in ('moderator', 'admin')));
    else return false;
  end case;
end;
$$;

create function public.can_access(p_action text, p_target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_access(auth.uid(), p_action, p_target), false);
$$;
revoke all on function public.can_access(text, uuid) from public;
grant execute on function public.can_access(text, uuid) to anon, authenticated, service_role;
create or replace function public.is_staff(required_roles text[] default array['moderator', 'admin']) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.active_staff_role(auth.uid()) = any(required_roles), false);
$$;
create or replace function public.is_listing_owner(target_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_access(auth.uid(), 'listing.own', target_listing), false);
$$;
revoke all on function public.is_listing_owner(uuid) from public, anon;
grant execute on function public.is_listing_owner(uuid) to authenticated, service_role;

create function public.authorization_context(p_actor_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p_actor_id, 'account_type', account_type, 'status', 'active',
    'staff_role', private.active_staff_role(p_actor_id))
  from (select private.active_account_type(p_actor_id) as account_type) a where account_type is not null;
$$;
create function public.authorized_media_path(p_actor_id uuid, p_media_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.storage_path from public.listing_media m
  where m.id = p_media_id and private.can_access(p_actor_id, 'media.read', m.id);
$$;
revoke all on function public.authorization_context(uuid), public.authorized_media_path(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.authorization_context(uuid), public.authorized_media_path(uuid, uuid) to service_role;

-- Transaction-only writer guard. No API may preflight this and then write in a
-- separate transaction. It is private; future mutation RPCs must call it inside.
create function private.assert_authorized(p_actor uuid, p_action text, p_target uuid,
  p_expected_version bigint default null, p_expected_parent_version bigint default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  account_type text;
  target_version bigint;
  parent_version bigint;
  target_owner uuid;
  target_student uuid;
  target_submitter uuid;
  parent_id uuid;
  base_allowed boolean := false;
begin
  select p.account_type into account_type from public.profiles p join auth.users u on u.id = p.id
    where p.id = p_actor and p.status = 'active' and p.deleted_at is null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now()) for share of p, u;
  if account_type is null then raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
  if p_action = 'actor.student' then
    base_allowed := account_type = 'student';
  elsif p_action in ('enquiry.create', 'report.create') then
    perform 1 from public.listings where id = p_target for share;
    base_allowed := account_type = 'student';
  elsif p_action in ('listing.edit', 'revision.submit') then
    select owner_id, version into target_owner, target_version from public.listings where id = p_target for update;
    base_allowed := account_type = 'owner' and target_owner = p_actor;
  elsif p_action = 'revision.decide' then
    select listing_id into parent_id from public.listing_revisions where id = p_target;
    select owner_id, version into target_owner, parent_version from public.listings where id = parent_id for update;
    select submitted_by, version into target_submitter, target_version from public.listing_revisions where id = p_target for update;
    perform 1 from public.staff_memberships where user_id = p_actor and active and revoked_at is null for share;
    base_allowed := private.active_staff_role(p_actor) in ('moderator', 'admin')
      and target_owner <> p_actor and target_submitter <> p_actor;
  elsif p_action in ('enquiry.reply', 'enquiry.close') then
    select e.owner_id, e.student_id, e.version, e.listing_id into target_owner, target_student, target_version, parent_id
      from public.enquiries e where e.id = p_target for update;
    if p_action = 'enquiry.reply' then
      perform 1 from public.listings where id = parent_id and owner_id = p_actor for share;
      base_allowed := found and account_type = 'owner' and target_owner = p_actor;
    else base_allowed := account_type = 'student' and target_student = p_actor; end if;
  end if;
  if not coalesce(base_allowed, false) then raise exception using errcode = '42501', message = 'AUTHORIZATION_DENIED'; end if;
  if p_action in ('listing.edit', 'revision.submit', 'revision.decide', 'enquiry.reply', 'enquiry.close') then
    if p_expected_version is null or p_expected_version < 1 or
      (p_action = 'revision.decide' and (p_expected_parent_version is null or p_expected_parent_version < 1)) then
      raise exception using errcode = '22023', message = 'REQUEST_VERSION_REQUIRED';
    end if;
    if p_expected_version <> target_version or (p_action = 'revision.decide' and p_expected_parent_version <> parent_version) then
      raise exception using errcode = '40001', message = 'VERSION_CONFLICT';
    end if;
  end if;
  if not coalesce(private.can_access(p_actor, p_action, p_target), false) then
    raise exception using errcode = '55000', message = 'STATE_NOT_ALLOWED';
  end if;
end;
$$;

-- Retain the existing idempotency implementations behind guarded transactions.
alter function public.create_enquiry(uuid, uuid, text, text, text) set schema private;
alter function private.create_enquiry(uuid, uuid, text, text, text) rename to legacy_create_enquiry;
alter function public.reply_to_enquiry(uuid, uuid, text) set schema private;
alter function private.reply_to_enquiry(uuid, uuid, text) rename to legacy_reply_to_enquiry;
alter function public.close_enquiry(uuid, uuid) set schema private;
alter function private.close_enquiry(uuid, uuid) rename to legacy_close_enquiry;
alter function public.create_listing_report(uuid, uuid, text, text, text, text) set schema private;
alter function private.create_listing_report(uuid, uuid, text, text, text, text) rename to legacy_create_listing_report;

create function public.create_enquiry(p_listing_id uuid, p_student_id uuid, p_message text, p_idempotency_key text, p_request_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  -- Auth/role must still be valid on an idempotent replay; original results are
  -- owned by this actor even if the public listing has since been paused.
  perform private.assert_authorized(p_student_id, 'actor.student', null);
  if not exists(select 1 from public.idempotency_keys where user_id = p_student_id
    and scope = 'create_enquiry' and key = p_idempotency_key) then
    perform private.assert_authorized(p_student_id, 'enquiry.create', p_listing_id);
  end if;
  result := private.legacy_create_enquiry(p_listing_id, p_student_id, p_message, p_idempotency_key, p_request_hash);
  result := jsonb_set(result, '{data}', jsonb_build_object('version', 1) || (result->'data'));
  if not (result->>'replayed')::boolean then
    update public.idempotency_keys set response_body = result->'data'
      where user_id = p_student_id and scope = 'create_enquiry' and key = p_idempotency_key;
  end if;
  return result;
end;
$$;
create function public.create_listing_report(p_listing_id uuid, p_reporter_id uuid, p_category text,
  p_explanation text, p_idempotency_key text, p_request_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_authorized(p_reporter_id, 'actor.student', null);
  if not exists(select 1 from public.idempotency_keys where user_id = p_reporter_id
    and scope = 'create_listing_report' and key = p_idempotency_key) then
    perform private.assert_authorized(p_reporter_id, 'report.create', p_listing_id);
  end if;
  return private.legacy_create_listing_report(p_listing_id, p_reporter_id, p_category, p_explanation, p_idempotency_key, p_request_hash);
end;
$$;
create function public.reply_to_enquiry(p_enquiry_id uuid, p_owner_id uuid, p_message text, p_expected_version bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_authorized(p_owner_id, 'enquiry.reply', p_enquiry_id, p_expected_version);
  result := private.legacy_reply_to_enquiry(p_enquiry_id, p_owner_id, p_message);
  return result || jsonb_build_object('version', (select version from public.enquiries where id = p_enquiry_id));
end;
$$;
create function public.reply_to_enquiry(p_enquiry_id uuid, p_owner_id uuid, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin return public.reply_to_enquiry(p_enquiry_id, p_owner_id, p_message, null::bigint); end;
$$;
create function public.close_enquiry(p_enquiry_id uuid, p_student_id uuid, p_expected_version bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_authorized(p_student_id, 'enquiry.close', p_enquiry_id, p_expected_version);
  result := private.legacy_close_enquiry(p_enquiry_id, p_student_id);
  return result || jsonb_build_object('version', (select version from public.enquiries where id = p_enquiry_id));
end;
$$;
create function public.close_enquiry(p_enquiry_id uuid, p_student_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin return public.close_enquiry(p_enquiry_id, p_student_id, null::bigint); end;
$$;
revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke all on function public.create_enquiry(uuid, uuid, text, text, text), public.create_listing_report(uuid, uuid, text, text, text, text),
  public.reply_to_enquiry(uuid, uuid, text), public.reply_to_enquiry(uuid, uuid, text, bigint),
  public.close_enquiry(uuid, uuid), public.close_enquiry(uuid, uuid, bigint) from public, anon, authenticated, service_role;
grant execute on function public.create_enquiry(uuid, uuid, text, text, text), public.create_listing_report(uuid, uuid, text, text, text, text),
  public.reply_to_enquiry(uuid, uuid, text), public.reply_to_enquiry(uuid, uuid, text, bigint),
  public.close_enquiry(uuid, uuid), public.close_enquiry(uuid, uuid, bigint) to service_role;

-- Private reads use the caller's JWT/RLS. Raw writes cannot bypass transactional
-- predicates/CAS, including unimplemented listing/revision/moderation writers.
revoke all on public.listings, public.listing_revisions, public.listing_media, public.enquiries,
  public.enquiry_replies, public.listing_reports from public, anon, authenticated, service_role;
grant select on public.listings to anon, authenticated, service_role;
grant select on public.listing_revisions, public.listing_media, public.enquiries, public.enquiry_replies,
  public.listing_reports to authenticated, service_role;
revoke all on public.idempotency_keys, public.rate_limit_buckets from anon, authenticated;

drop policy profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles for select to authenticated using (public.can_access('profile.read', id));
drop policy profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (public.can_access('profile.update', id)) with check (public.can_access('profile.update', id));
drop policy staff_memberships_admin_select on public.staff_memberships;
create policy staff_memberships_admin_select on public.staff_memberships for select to authenticated using (public.can_access('staff.read', id));
drop policy listings_public_select on public.listings;
create policy listings_public_select on public.listings for select to anon, authenticated using (public.can_access('listing.public', id));
drop policy listings_owner_select on public.listings;
create policy listings_owner_select on public.listings for select to authenticated using (public.can_access('listing.read', id));
drop policy listings_owner_insert on public.listings;
drop policy listings_owner_update on public.listings;
drop policy listings_owner_delete on public.listings;
drop policy revisions_owner_staff on public.listing_revisions;
drop policy revisions_owner_insert on public.listing_revisions;
drop policy revisions_staff_update on public.listing_revisions;
create policy revisions_owner_staff on public.listing_revisions for select to authenticated using (public.can_access('revision.read', id));
drop policy media_owner_staff on public.listing_media;
drop policy media_owner_insert on public.listing_media;
drop policy media_owner_delete on public.listing_media;
create policy media_owner_staff on public.listing_media for select to authenticated using (public.can_access('media.read', id));
drop policy enquiries_student_owner_select on public.enquiries;
create policy enquiries_student_owner_select on public.enquiries for select to authenticated using (public.can_access('enquiry.read', id));
drop policy enquiry_replies_participant_select on public.enquiry_replies;
create policy enquiry_replies_participant_select on public.enquiry_replies for select to authenticated using (public.can_access('reply.read', id));
drop policy reports_reporter_staff_select on public.listing_reports;
drop policy reports_reporter_insert on public.listing_reports;
drop policy reports_staff_update on public.listing_reports;
create policy reports_reporter_staff_select on public.listing_reports for select to authenticated using (public.can_access('report.read', id));
drop policy audit_staff_select on public.audit_events;
create policy audit_staff_select on public.audit_events for select to authenticated using (public.can_access('audit.read', id));

alter policy listing_media_owner_insert on storage.objects to authenticated with check
  (bucket_id = 'listing-media' and owner_id::text = auth.uid()::text and public.can_access('storage.upload', null));
alter policy listing_media_owner_read on storage.objects to authenticated using
  (bucket_id = 'listing-media' and public.can_access('storage.read', id));
alter policy listing_media_owner_delete on storage.objects to authenticated using
  (bucket_id = 'listing-media' and public.can_access('storage.delete', id));
