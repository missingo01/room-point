alter table public.listing_reports add column escalated_at timestamptz,
 add column escalated_by uuid references private.retained_subjects(id),
 add column escalation_reason text check(escalation_reason is null or char_length(btrim(escalation_reason)) between 1 and 500),
 add constraint report_escalation_evidence check((escalated_at is null and escalated_by is null and escalation_reason is null)
  or (escalated_at is not null and escalated_by is not null and escalation_reason is not null));
create index reports_escalated_queue_idx on public.listing_reports(created_at desc,id desc) where status='open' and escalated_at is not null;
-- Column grants protect internal escalation notes even through direct PostgREST.
revoke select on public.listing_reports from authenticated;
grant select(id,listing_id,reporter_id,category,explanation,status,resolution_reason,resolved_by,created_at,updated_at,resolved_at,version,escalated_at)
 on public.listing_reports to authenticated;
create function public.staff_reports(p_report uuid default null,p_status text default null,p_escalated boolean default null,p_limit integer default 20,p_offset integer default 0)
returns table(id uuid,listing_id uuid,category text,explanation text,status text,version bigint,resolution_reason text,created_at timestamptz,resolved_at timestamptz,escalated_at timestamptz,escalation_reason text)
language plpgsql stable security definer set search_path='' as $$
begin
 if private.active_staff_role(auth.uid()) is null then raise exception using errcode='42501',message='AUTHORIZATION_DENIED';end if;
 if p_limit is null or p_limit not between 1 and 51 or p_offset is null or p_offset not between 0 and 999999 or
  (p_status is not null and p_status not in('open','resolved','dismissed')) then raise exception using errcode='22023',message='VALIDATION_ERROR';end if;
 return query select r.id,r.listing_id,r.category,r.explanation,r.status,r.version,r.resolution_reason,r.created_at,r.resolved_at,r.escalated_at,r.escalation_reason
 from public.listing_reports r where r.reporter_id<>auth.uid() and private.can_access(auth.uid(),'report.read',r.id) and (p_report is null or r.id=p_report) and (p_status is null or r.status=p_status)
  and (p_escalated is null or (r.escalated_at is not null)=p_escalated)
 order by r.created_at desc,r.id desc limit p_limit offset p_offset;
end;$$;
revoke all on function public.staff_reports(uuid,text,boolean,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.staff_reports(uuid,text,boolean,integer,integer) to authenticated;
create function public.escalate_listing_report(p_report_id uuid,p_expected_version bigint,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.listing_reports;l public.listings;begin
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=auth.uid() for share of p,u;
 perform 1 from public.staff_memberships where user_id=auth.uid() and active and revoked_at is null for share;
 if private.active_staff_role(auth.uid()) is null then raise exception using errcode='42501',message='AUTHORIZATION_DENIED';end if;
 select * into l from public.listings where id=(select listing_id from public.listing_reports where id=p_report_id) for update;
 select * into r from public.listing_reports where id=p_report_id for update;
 if r.id is null or r.listing_id<>l.id or l.owner_id=auth.uid() or r.reporter_id=auth.uid() then raise exception using errcode='42501',message='AUTHORIZATION_DENIED';end if;
 if p_expected_version is null or r.version<>p_expected_version then raise exception using errcode='40001',message='VERSION_CONFLICT';end if;
 if r.status<>'open' or r.escalated_at is not null then raise exception using errcode='55000',message='STATE_NOT_ALLOWED';end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then raise exception using errcode='22023',message='VALIDATION_ERROR';end if;
 update public.listing_reports set escalated_at=now(),escalated_by=auth.uid(),escalation_reason=btrim(p_reason) where id=r.id returning * into r;
 insert into public.audit_events(actor_id,action,target_type,target_id,metadata)
 values(auth.uid(),'report.escalated','report',r.id,jsonb_build_object('listing_id',l.id,'version',r.version));
 return jsonb_build_object('id',r.id,'version',r.version,'status',r.status,'escalated_at',r.escalated_at);
end;$$;
revoke all on function public.escalate_listing_report(uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.escalate_listing_report(uuid,bigint,text) to authenticated;
notify pgrst,'reload schema';
