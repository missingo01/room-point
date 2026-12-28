-- Reproduce audit privileges on hosted and local projects rather than relying
-- on provider defaults. RLS still decides which active staff can read each row.
-- Authenticated callers cannot write or truncate the append-only event stream.
revoke all on table public.audit_events from public,anon,authenticated,service_role;
grant select on table public.audit_events to authenticated;
-- Existing Edge writers insert audit events; trusted definer retention handles
-- expiry. The service role needs neither direct reads nor destructive grants.
grant insert on table public.audit_events to service_role;
