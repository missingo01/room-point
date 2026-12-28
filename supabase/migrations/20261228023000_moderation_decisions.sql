-- Stage 5.2: caller-bound moderation commands. No public login/upload activation.
alter table public.listing_reports add column version bigint not null default 1 check (version > 0);
create trigger listing_reports_bump_version before update on public.listing_reports
  for each row execute function public.bump_resource_version();

-- A pending proposal submitted before pause/takedown must not reopen the parent.
-- Apply the rule to the existing service writer as well as the JWT command.
create function private.guard_reviewable_approval() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.schema_version=1 and old.status='pending_review' and new.status='approved' and
    not exists(select 1 from public.listings where id=new.listing_id
      and deleted_at is null and status in ('pending_review','published')) then
   raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
 return new;
end;$$;
create trigger revision_reviewable_approval before update on public.listing_revisions
 for each row execute function private.guard_reviewable_approval();
revoke all on function private.guard_reviewable_approval() from public,anon,authenticated,service_role;

-- Preserve a student's existing access to their own complaint, but a staff
-- membership must not expose other people's reports about that staff's property.
alter function private.can_access(uuid,text,uuid) rename to pre_decision_can_access;
create function private.can_access(p_actor uuid,p_action text,p_target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select case when p_action='audit.read' then
   private.active_staff_role(p_actor) in ('moderator','admin') and not exists(
     select 1 from public.audit_events a join public.listings l on l.owner_id=p_actor
     where a.id=p_target and (
       (a.target_type='listing' and a.target_id=l.id and a.action='listing.reported') or
       (a.target_type='report' and (a.metadata->>'listing_id'=l.id::text or exists(
         select 1 from public.listing_reports r where r.id=a.target_id and r.listing_id=l.id)))))
 when p_action='report.read' then exists(
   select 1 from public.listing_reports r join public.listings l on l.id=r.listing_id
   where r.id=p_target and ((private.active_account_type(p_actor)='student' and r.reporter_id=p_actor)
     or (private.active_staff_role(p_actor) in ('moderator','admin') and l.owner_id<>p_actor)))
 else private.pre_decision_can_access(p_actor,p_action,p_target) end;
$$;
revoke all on function private.pre_decision_can_access(uuid,text,uuid),private.can_access(uuid,text,uuid)
 from public,anon,authenticated,service_role;

create function public.moderation_decision(p_listing_id uuid,p_revision_id uuid,
 p_expected_listing_version bigint,p_expected_revision_version bigint,p_expected_state text,p_action text,
 p_reason text default null,p_report_id uuid default null,p_expected_report_version bigint default null,
 p_report_outcome text default null,p_request_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); staff text; l public.listings; r public.listing_revisions;
 v public.listings; report public.listing_reports; anchor uuid; prior_state text;
 reason text:=nullif(regexp_replace(p_reason,'^[[:space:]]+|[[:space:]]+$','','g'),''); correlation uuid:=coalesce(p_request_id,gen_random_uuid());
begin
 -- The subject comes exclusively from the verified request JWT. Lock in the same
 -- account -> listing -> revision -> staff order as the existing domain writer.
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=actor for share of p,u;
 if private.active_staff_role(actor) is null then
   raise exception using errcode='42501',message='STAFF_REQUIRED'; end if;
 select * into l from public.listings where id=p_listing_id and (deleted_at is null or p_action='resolve_report') for update;
 if l.id is null or l.owner_id=actor then
   raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
 select * into r from public.listing_revisions where id=p_revision_id and listing_id=l.id for update;
 perform 1 from public.staff_memberships where user_id=actor and active and revoked_at is null for share;
 staff:=private.active_staff_role(actor);
 if staff is null then raise exception using errcode='42501',message='STAFF_REQUIRED'; end if;
 if p_expected_listing_version is null or p_expected_listing_version<1 or
    p_expected_revision_version is null or p_expected_revision_version<1 or
    p_expected_state is null then
   raise exception using errcode='22023',message='REQUEST_VERSION_REQUIRED'; end if;
 if r.id is null or l.version<>p_expected_listing_version or r.version<>p_expected_revision_version or
    l.status is distinct from p_expected_state then
   raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
 if p_action is null or p_action not in ('approve','reject','hide','restore','reopen','keep_unavailable','resolve_report') or
    (p_reason is not null and (reason is null or char_length(reason)>500)) or
    (p_action<>'resolve_report' and (p_report_id is not null or p_expected_report_version is not null or p_report_outcome is not null)) then
   raise exception using errcode='22023',message='INVALID_MODERATION_DECISION'; end if;
 if p_action in ('reject','hide','restore','reopen','keep_unavailable','resolve_report') and reason is null then
   raise exception using errcode='22023',message='MODERATION_REASON_REQUIRED'; end if;
 if p_action<>'resolve_report' and (l.status='archived' or r.schema_version<>1 or
    private.active_account_type(l.owner_id) is distinct from 'owner') then
   raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
 -- Every listing-wide decision names the current pending candidate, otherwise
 -- the public pointer, otherwise its latest canonical revision. No stale target.
 select q.id into anchor from public.listing_revisions q
   where q.listing_id=l.id and q.schema_version=1 and q.status='pending_review';
 anchor:=coalesce(anchor,l.published_revision_id,(select q.id from public.listing_revisions q
   where q.listing_id=l.id and (q.schema_version=1 or p_action='resolve_report') order by q.revision_number desc limit 1));
 if r.id is distinct from anchor then raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
 prior_state:=l.status;
 if p_action in ('approve','reject') then
   if r.submitted_by=actor then raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
   if r.status<>'pending_review' or l.status not in ('pending_review','published','paused','unavailable') then
     raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
   if p_action='approve' then
     if l.status not in ('pending_review','published') then
       raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
     if not private.valid_listing_snapshot(r.payload) or not private.revision_photos_ready(r.id) then
       raise exception using errcode='23514',message='INVALID_APPROVAL'; end if;
     v:=jsonb_populate_record(null::public.listings,r.payload);
     perform 1 from public.localities x join public.cities c on c.id=x.city_id
       where x.id=v.locality_id and c.id=v.city_id and x.active and c.active for share of x,c;
     if not found then raise exception using errcode='22023',message='LOCATION_NOT_ALLOWED'; end if;
     update public.listing_media set approved=true,moderation_state='approved'
       where revision_id=r.id and deleted_at is null and moderation_state<>'rejected';
     if not private.revision_photos_ready(r.id,true) then
       raise exception using errcode='23514',message='INVALID_APPROVAL'; end if;
     update public.listing_revisions set status='approved',reviewed_by=actor,reviewed_at=now(),approved_at=now()
       where id=r.id returning * into r;
     update public.listings set kind=v.kind,category=v.category,title=v.title,description=v.description,
       city_id=v.city_id,locality_id=v.locality_id,monthly_rent=v.monthly_rent,security_deposit=v.security_deposit,
       occupancy=v.occupancy,bedrooms=v.bedrooms,meals=v.meals,furnishing=v.furnishing,amenities=v.amenities,
       house_rules=v.house_rules,availability=v.availability,available_from=v.available_from,
       shop_category=v.shop_category,business_hours=v.business_hours,
       status=case when v.availability='unavailable' then 'unavailable' else 'published' end,
       published_revision_id=r.id,public_updated_at=now(),published_at=coalesce(published_at,now()),
       reviewed_at=now(),reviewed_by=actor where id=l.id returning * into l;
   else
     update public.listing_revisions set status='rejected',review_reason=reason,reviewed_by=actor,
       reviewed_at=now(),rejected_at=now() where id=r.id returning * into r;
     update public.listings set status=case when status='pending_review' then 'rejected' else status end
       where id=l.id returning * into l;
   end if;
 elsif p_action in ('hide','keep_unavailable') then
   if l.status not in ('pending_review','published','paused','unavailable') then
     raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
   -- Reject the current proposal so a pre-takedown approval cannot reopen it.
   if r.status='pending_review' then
     update public.listing_revisions set status='rejected',review_reason=reason,reviewed_by=actor,
       reviewed_at=now(),rejected_at=now() where id=r.id returning * into r;
   end if;
   update public.listings set status=case when p_action='hide' then 'hidden' else 'unavailable' end,
     hidden_at=case when p_action='hide' then now() else hidden_at end where id=l.id returning * into l;
 elsif p_action in ('restore','reopen') then
   if l.status not in ('hidden','paused','unavailable','rejected') or exists(select 1 from public.listing_revisions
       where listing_id=l.id and schema_version=1 and status='pending_review') then
     raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
   -- Reopening authorizes a new owner submission, never reuse of old approval.
   update public.listings set status='paused',paused_at=now() where id=l.id returning * into l;
 else
   if p_report_id is null or p_expected_report_version is null or p_expected_report_version<1 or
      p_report_outcome is null or p_report_outcome not in ('resolved','dismissed') then
     raise exception using errcode='22023',message='INVALID_MODERATION_DECISION'; end if;
   select * into report from public.listing_reports where id=p_report_id and listing_id=l.id for update;
   if report.id is null or report.reporter_id=actor then
     raise exception using errcode='42501',message='AUTHORIZATION_DENIED'; end if;
   if report.version<>p_expected_report_version then
     raise exception using errcode='40001',message='VERSION_CONFLICT'; end if;
   if report.status<>'open' then raise exception using errcode='55000',message='STATE_NOT_ALLOWED'; end if;
   update public.listing_reports set status=p_report_outcome,resolution_reason=reason,resolved_by=actor,resolved_at=now()
     where id=report.id returning * into report;
   -- Resolving a report cannot restore, hide or publish a listing implicitly.
 end if;
 insert into public.audit_events(actor_id,action,target_type,target_id,request_id,reason,metadata)
 values(actor,case when p_action='resolve_report' then 'report.resolved' else 'listing.'||p_action end,
   case when p_action='resolve_report' then 'report' else 'listing' end,
   case when p_action='resolve_report' then report.id else l.id end,correlation,reason,
   jsonb_build_object('actor_role',staff,'listing_id',l.id,'revision_id',r.id,'version',l.version,
     'revision_version',r.version,'from_state',prior_state,'status',l.status,'report_status',report.status));
 return jsonb_build_object('id',l.id,'version',l.version,'status',l.status,'revision_id',r.id,
   'revision_version',r.version,'published_revision_id',l.published_revision_id,
   'report_id',report.id,'report_version',report.version,'report_status',report.status);
end;$$;
revoke all on function public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid) to authenticated;
comment on function public.moderation_decision(uuid,uuid,bigint,bigint,text,text,text,uuid,bigint,text,uuid) is
 'Live JWT staff decisions with locked state/revision/version, independent review and atomic audit. Restore/reopen never publishes.';
