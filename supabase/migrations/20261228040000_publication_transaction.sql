-- Stage 5.3: retain the evidence used by either approval writer until commit.
-- Both callers already lock account -> listing -> revision -> staff and write
-- media approval -> revision decision -> public pointer -> audit in one RPC.
create or replace function private.guard_reviewable_approval() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.listings;
begin
 if new.schema_version=1 and old.status='pending_review' and new.status='approved' then
   select * into l from public.listings where id=new.listing_id for update;
   if l.id is null or l.deleted_at is not null or l.status not in ('pending_review','published')
      or old.submitted_by<>l.owner_id or private.active_account_type(l.owner_id) is distinct from 'owner' then
     raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
   if not private.valid_listing_snapshot(old.payload) then
     raise exception using errcode='23514',message='INVALID_APPROVAL'; end if;

   -- Submission freezes membership/content through the parent/revision locks.
   -- Cleanup/revocation shares the media lock. Lock provenance in stable order
   -- as well: checking a ready upload/two variants alone permits a concurrent
   -- UPDATE/DELETE after the check but before publication commits.
   perform m.id from public.listing_media m where m.revision_id=new.id and m.deleted_at is null
     order by m.id for update;
   perform u.id from public.media_uploads u where exists(select 1 from public.listing_media m
     where m.revision_id=new.id and m.deleted_at is null and m.source_upload_id=u.id)
     order by u.id for share;
   perform v.media_id from public.media_variants v where exists(select 1 from public.listing_media m
     where m.revision_id=new.id and m.deleted_at is null and m.id=v.media_id)
     order by v.media_id,v.variant for share;
   -- A writer that committed before our locks must be observed by this fresh
   -- statement; a writer behind our locks can only revoke after our commit.
   if not private.revision_photos_ready(new.id,true) then
     raise exception using errcode='23514',message='INVALID_APPROVAL'; end if;
 end if;
 return new;
end;$$;
revoke all on function private.guard_reviewable_approval() from public,anon,authenticated,service_role;
comment on function private.guard_reviewable_approval() is
 'Shared approval guard: live reviewable owner, valid snapshot and locked ready media/upload/variant evidence until atomic publication/audit commit.';
