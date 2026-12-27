-- Account deletion revokes public eligibility and starts media retention even
-- while the historical approved-revision pointer remains for audit/history.
create or replace function private.media_delete_eligible(p_bucket text,p_path text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare m public.listing_media;l public.listings;r public.listing_revisions;deadline timestamptz;owner_deleted timestamptz;
begin
 if p_bucket='listing-media-quarantine' then
  return exists(select 1 from public.media_uploads u where u.raw_path=p_path
    and not(u.status='processing' and u.lease_until>now())
    and (u.status in ('ready','failed','removed') or u.created_at<=now()-interval '23 hours'))
   or exists(select 1 from storage.objects o where o.bucket_id=p_bucket and o.name=p_path
     and o.created_at<=now()-interval '23 hours' and not exists(select 1 from public.media_uploads u where u.raw_path=p_path));
 end if;
 if p_bucket<>'listing-media' then return false; end if;
 if exists(select 1 from public.media_uploads where status='processing' and lease_until>now()
   and p_path in (display_path,thumbnail_path)) then return false; end if;
 select x.* into m from public.listing_media x where x.storage_path=p_path or exists
  (select 1 from public.media_variants v where v.media_id=x.id and v.storage_path=p_path) limit 1;
 if not found then return exists(select 1 from storage.objects where bucket_id=p_bucket and name=p_path
  and created_at<=now()-interval '23 hours'); end if;
 if exists(select 1 from public.media_holds where media_id=m.id and released_at is null) then return false; end if;
 select * into l from public.listings where id=m.listing_id;
 select * into r from public.listing_revisions where id=m.revision_id;
 select least((select deleted_at from public.profiles where id=m.uploaded_by),
   (select deleted_at from auth.users where id=m.uploaded_by)) into owner_deleted;
 if m.deleted_at is null and l.published_revision_id=m.revision_id and l.deleted_at is null and l.status<>'archived'
  and owner_deleted is null then return false; end if;
 deadline:=least(coalesce(m.retire_at,'infinity'),coalesce(m.deleted_at+interval '30 days','infinity'),
  coalesce(l.deleted_at+interval '30 days','infinity'),coalesce(r.rejected_at+interval '30 days','infinity'),
  coalesce(owner_deleted+interval '30 days','infinity'));
 return deadline<=now()+interval '1 day';
end;$$;

