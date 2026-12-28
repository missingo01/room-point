-- Stage 5.4: a hidden listing requires explicit staff reopening before a new
-- owner submission. Share the existing revision.submit lifecycle allowlist
-- with every canonical INSERT/UPDATE path, including the service-only writer.
create function private.guard_revision_safety() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.listings;
begin
 if tg_op='UPDATE' and old.schema_version=1 and new.id is distinct from old.id then
   raise exception using errcode='23514',message='REVISION_IDENTITY_IMMUTABLE'; end if;
 if new.schema_version<>1 or new.status<>'pending_review' then return new; end if;
 if tg_op='UPDATE' and old.status<>'draft' then return new; end if;
 -- Normal writers already hold parent -> revision locks. Retain that parent
 -- through the submit transaction; a concurrent hide/version check wins or
 -- loses as one transaction, never as an implicit owner unhide.
 select * into l from public.listings where id=new.listing_id for update;
 if l.id is null or l.deleted_at is not null or
   l.status not in ('draft','rejected','published','paused','unavailable') or
   l.owner_id<>new.submitted_by or private.active_account_type(l.owner_id) is distinct from 'owner' then
   raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
 return new;
end;$$;
create trigger revision_submission_safety before insert or update on public.listing_revisions
 for each row execute function private.guard_revision_safety();
revoke all on function private.guard_revision_safety() from public,anon,authenticated,service_role;
comment on function private.guard_revision_safety() is
 'Canonical revision identity is immutable; hidden/deleted/archived/inactive-owner parents cannot receive a pending submission. Staff reopening authorizes a fresh submit, never old approval reuse.';
