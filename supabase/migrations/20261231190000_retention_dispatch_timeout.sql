-- Cron enqueue success is not HTTP success. Set a bounded transport deadline
-- explicitly so provider defaults/cold starts cannot cut off retention work.
create or replace function private.dispatch_media_cleanup() returns bigint
language plpgsql security definer set search_path='' as $$
declare project text;secret text;request bigint;
begin
 select project_ref into project from public.media_capacity where id;
 if project is null then return null; end if;
 execute 'select decrypted_secret from vault.decrypted_secrets where name=$1 limit 1' into secret using 'room_point_retention_cron_secret';
 if secret is null then return null; end if;
 execute format('select %I.http_post(url:=$1,headers:=$2,body:=$3,timeout_milliseconds:=$4)', 'net') into request
 using 'https://'||project||'.supabase.co/functions/v1/retention',jsonb_build_object('Content-Type','application/json','x-retention-secret',secret),'{}'::jsonb,60000;
 return request;
end;$$;
revoke all on function private.dispatch_media_cleanup() from public,anon,authenticated,service_role;
comment on function private.dispatch_media_cleanup() is
 'Private Vault-backed retention dispatch with an explicit 60000 ms HTTP deadline. A successful cron enqueue still requires inspection of its HTTP result.';
