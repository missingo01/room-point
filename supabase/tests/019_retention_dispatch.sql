begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select ok(exists(select 1 from pg_extension where extname='pg_net'),'provider networking extension is available');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='private.dispatch_media_cleanup()'::regprocedure),'dispatch keeps its private definer and empty search path');
select ok(not has_function_privilege('anon','private.dispatch_media_cleanup()','EXECUTE'),'anonymous role cannot dispatch privileged retention');
select ok(not has_function_privilege('authenticated','private.dispatch_media_cleanup()','EXECUTE'),'browser account cannot dispatch privileged retention');
select ok(not has_function_privilege('service_role','private.dispatch_media_cleanup()','EXECUTE'),'service role cannot read Vault through a raw dispatch RPC');
select ok(not exists(select 1 from pg_roles where rolname in('anon','authenticated') and rolcanlogin),'browser database roles cannot establish direct SQL sessions');
-- All setup, queue inserts and any synthetic Vault row roll back. pg_net sends
-- only committed queue entries; this test never performs an external request.
do $$begin
 if not exists(select 1 from vault.secrets where name='room_point_retention_cron_secret') then
  perform vault.create_secret(repeat('f',64),'room_point_retention_cron_secret','Synthetic rollback-only dispatch acceptance');
 end if;
end;$$;
update public.media_capacity set project_ref='ggoqxphkqmivoikxolgt' where id;
create temp table dispatch_case(id bigint);
insert into dispatch_case select private.dispatch_media_cleanup();
select ok((select id is not null from dispatch_case),'configured dispatch creates an asynchronous request');
select is((select timeout_milliseconds from net.http_request_queue where id=(select id from dispatch_case)),60000,'queued request has its explicit sixty-second deadline');
select is((select method from net.http_request_queue where id=(select id from dispatch_case)),'POST','worker dispatch uses POST');
select is((select url from net.http_request_queue where id=(select id from dispatch_case)),'https://ggoqxphkqmivoikxolgt.supabase.co/functions/v1/retention','dispatch stays within its configured isolated project');
select ok((select headers->>'x-retention-secret'=(select decrypted_secret from vault.decrypted_secrets where name='room_point_retention_cron_secret' limit 1) from net.http_request_queue where id=(select id from dispatch_case)),'credential is taken from Vault without returning its value');
select is((select convert_from(body,'UTF8') from net.http_request_queue where id=(select id from dispatch_case)),'{}','scheduled body contains no account, message or listing data');
select * from finish();
rollback;
