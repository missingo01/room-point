create extension if not exists pg_net with schema extensions;

create function private.media_delete_eligible(p_bucket text,p_path text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare m public.listing_media;l public.listings;r public.listing_revisions;deadline timestamptz;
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
 if m.deleted_at is null and l.published_revision_id=m.revision_id and l.deleted_at is null and l.status<>'archived' then return false; end if;
 deadline:=least(coalesce(m.retire_at,'infinity'),coalesce(m.deleted_at+interval '30 days','infinity'),
  coalesce(l.deleted_at+interval '30 days','infinity'),coalesce(r.rejected_at+interval '30 days','infinity'),
  coalesce((select deleted_at+interval '30 days' from public.profiles where id=m.uploaded_by),'infinity'));
 return deadline<=now()+interval '1 day';
end;$$;

create function public.claim_media_cleanup(p_limit integer default 100) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o record;m uuid;ticket uuid;result jsonb:='[]'::jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception using errcode='22023',message='MEDIA_INPUT_INVALID'; end if;
 update public.media_uploads set status='failed',error_code='MEDIA_TICKET_EXPIRED' where status='reserved'
  and expires_at<=now() and not exists(select 1 from storage.objects where bucket_id='listing-media-quarantine' and name=raw_path);
 for o in select x.bucket_id,x.name from storage.objects x where x.bucket_id in ('listing-media','listing-media-quarantine')
  and private.media_delete_eligible(x.bucket_id,x.name) and not exists(select 1 from public.media_deletions d
    where d.bucket_id=x.bucket_id and d.storage_path=x.name and d.state='claimed' and d.lease_until>now())
  order by x.created_at,x.id limit p_limit for update of x skip locked loop
  select x.id into m from public.listing_media x where x.storage_path=o.name or exists(select 1 from public.media_variants v
    where v.media_id=x.id and v.storage_path=o.name) limit 1 for update;
  -- Same media lock as the protected hold operator. A hold cannot be inserted
  -- once deletion has been claimed; current references were rechecked here.
  if not private.media_delete_eligible(o.bucket_id,o.name) then continue; end if;
  ticket:=gen_random_uuid();
  insert into public.media_deletions(bucket_id,storage_path,ticket,lease_until,state)
   values(o.bucket_id,o.name,ticket,now()+interval '5 minutes','claimed')
   on conflict(bucket_id,storage_path) do update set ticket=excluded.ticket,lease_until=excluded.lease_until,
    state='claimed',attempts=public.media_deletions.attempts+1,last_error=null;
  if o.bucket_id='listing-media' and m is not null then update public.listing_media set deleted_at=coalesce(deleted_at,now()) where id=m; end if;
  result:=result||jsonb_build_array(jsonb_build_object('bucket',o.bucket_id,'path',o.name,'ticket',ticket));
 end loop;
 return result;
end;$$;
create function public.finish_media_cleanup(p_results jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare x jsonb;done integer:=0;failed integer:=0;
begin
 if jsonb_typeof(p_results)<>'array' or jsonb_array_length(p_results)>100 then raise exception using errcode='22023',message='MEDIA_INPUT_INVALID'; end if;
 for x in select * from jsonb_array_elements(p_results) loop
  perform 1 from public.media_deletions where bucket_id=x->>'bucket' and storage_path=x->>'path'
   and ticket=(x->>'ticket')::uuid and state='claimed' for update;
  if not found then continue; end if;
  if x->>'ok'='true' and not exists(select 1 from storage.objects where bucket_id=x->>'bucket' and name=x->>'path') then
   update public.media_deletions set state='deleted',deleted_at=now(),last_error=null where bucket_id=x->>'bucket' and storage_path=x->>'path'; done:=done+1;
  else
   update public.media_deletions set state='retry',last_error='MEDIA_STORAGE_DELETE_FAILED' where bucket_id=x->>'bucket' and storage_path=x->>'path'; failed:=failed+1;
  end if;
 end loop;
 if failed=0 then update public.media_capacity set last_cleanup_at=now() where id; end if;
 insert into public.audit_events(action,target_type,metadata) values('media.cleanup','media',jsonb_build_object('deleted',done,'retry',failed));
 return jsonb_build_object('deleted',done,'retry',failed);
end;$$;

create function private.hold_media(p_media uuid,p_reason text,p_operator uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform 1 from public.listing_media where id=p_media for update;
 if not found or p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
  raise exception using errcode='22023',message='MEDIA_INPUT_INVALID'; end if;
 if exists(select 1 from public.media_deletions d where d.state in ('claimed','retry','deleted') and (d.storage_path=
   (select storage_path from public.listing_media where id=p_media) or d.storage_path in(select storage_path from public.media_variants where media_id=p_media))) then
  raise exception using errcode='55000',message='MEDIA_DELETION_STARTED'; end if;
 insert into public.media_holds(media_id,reason,operator_id) values(p_media,p_reason,p_operator) returning id into result;
 insert into public.audit_events(actor_id,action,target_type,target_id,reason) values(p_operator,'media.held','media',p_media,p_reason);
 return result;
end;$$;

-- Cron reads the existing retention credential from Vault at dispatch time.
-- Dynamic calls keep local databases independent of hosted-only extensions;
-- the protected operator installs/checks pg_cron and pg_net before scheduling.
create function private.dispatch_media_cleanup() returns bigint
language plpgsql security definer set search_path='' as $$
declare project text;secret text;request bigint;
begin
 select project_ref into project from public.media_capacity where id;
 if project is null then return null; end if;
 execute 'select decrypted_secret from vault.decrypted_secrets where name=$1 limit 1' into secret using 'room_point_retention_cron_secret';
 if secret is null then return null; end if;
 execute format('select %I.http_post(url:=$1,headers:=$2,body:=$3)', 'net') into request
 using 'https://'||project||'.supabase.co/functions/v1/retention',jsonb_build_object('Content-Type','application/json','x-retention-secret',secret),'{}'::jsonb;
 return request;
end;$$;
revoke all on all functions in schema private from public,anon,authenticated,service_role;
revoke all on function public.claim_media_cleanup(integer),public.finish_media_cleanup(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.claim_media_cleanup(integer),public.finish_media_cleanup(jsonb) to service_role;
