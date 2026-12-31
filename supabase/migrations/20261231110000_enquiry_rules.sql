-- Stage 7.2–7.5: serialize participant commands, keep retry keys with history,
-- and enforce abuse controls inside the same transaction as the accepted write.
create or replace function public.create_enquiry(p_listing_id uuid,p_student_id uuid,p_message text,p_idempotency_key text,p_request_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; existing public.enquiries;
begin
 perform private.assert_authorized(p_student_id,'actor.student',null);
 if p_message is null or char_length(btrim(p_message)) not between 1 and 1200
  or p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 160
  or p_request_hash is null or char_length(p_request_hash)>128 then raise exception using errcode='22023',message='VALIDATION_ERROR'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_student_id::text||':enquiry.create',0));
 -- After the response cache expires, the immutable creation key still prevents
 -- a new thread. Never recreate a closed thread on a delayed network retry.
 select * into existing from public.enquiries where student_id=p_student_id and idempotency_key=p_idempotency_key;
 if found and not exists(select 1 from public.idempotency_keys where user_id=p_student_id and scope='create_enquiry' and key=p_idempotency_key) then
  if existing.listing_id<>p_listing_id or existing.message is distinct from btrim(p_message) then
   raise exception using errcode='22023',message='IDEMPOTENCY_KEY_REUSED'; end if;
  return jsonb_build_object('status',201,'replayed',true,'data',jsonb_build_object('id',existing.id,'state','open','version',1));
 end if;
 if not exists(select 1 from public.idempotency_keys where user_id=p_student_id and scope='create_enquiry' and key=p_idempotency_key) then
  perform private.assert_authorized(p_student_id,'enquiry.create',p_listing_id);
  if (select count(*) from public.enquiries where student_id=p_student_id and created_at>now()-interval '1 day')>=20 then
   raise exception using errcode='54000',message='RATE_LIMITED'; end if;
 end if;
 result:=private.legacy_create_enquiry(p_listing_id,p_student_id,p_message,p_idempotency_key,p_request_hash);
 result:=jsonb_set(result,'{data}',jsonb_build_object('version',1)||(result->'data'));
 if not(result->>'replayed')::boolean then
  update public.idempotency_keys set response_body=result->'data' where user_id=p_student_id and scope='create_enquiry' and key=p_idempotency_key;
 end if;
 return result;
end;$$;

create or replace function public.create_listing_report(p_listing_id uuid,p_reporter_id uuid,p_category text,
 p_explanation text,p_idempotency_key text,p_request_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform private.assert_authorized(p_reporter_id,'actor.student',null);
 if p_category is null or p_category not in('misleading_description','incorrect_rent_or_deposit','incorrect_availability',
  'misleading_photographs','unsafe_or_discriminatory_rules','duplicate_listing','other_concern')
  or char_length(coalesce(p_explanation,''))>500 or p_idempotency_key is null
  or char_length(p_idempotency_key) not between 8 and 160 or p_request_hash is null or char_length(p_request_hash)>128 then
  raise exception using errcode='22023',message='VALIDATION_ERROR'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_reporter_id::text||':report.create',0));
 if not exists(select 1 from public.idempotency_keys where user_id=p_reporter_id and scope='create_listing_report' and key=p_idempotency_key) then
  perform private.assert_authorized(p_reporter_id,'report.create',p_listing_id);
  if (select count(*) from public.listing_reports where reporter_id=p_reporter_id and created_at>now()-interval '1 day')>=10 then
   raise exception using errcode='54000',message='RATE_LIMITED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_listing_id::text||':reports',0));
  if (select count(*) from public.listing_reports where listing_id=p_listing_id and created_at>now()-interval '1 day')>=100 then
   raise exception using errcode='54000',message='RATE_LIMITED'; end if;
 end if;
 return private.legacy_create_listing_report(p_listing_id,p_reporter_id,p_category,coalesce(p_explanation,''),p_idempotency_key,p_request_hash);
end;$$;
create index reports_actor_recent_idx on public.listing_reports(reporter_id,created_at desc);
create index reports_listing_recent_idx on public.listing_reports(listing_id,created_at desc);
revoke all on function public.create_enquiry(uuid,uuid,text,text,text),public.create_listing_report(uuid,uuid,text,text,text,text)
 from public,anon,authenticated,service_role;
grant execute on function public.create_enquiry(uuid,uuid,text,text,text),public.create_listing_report(uuid,uuid,text,text,text,text) to service_role;
