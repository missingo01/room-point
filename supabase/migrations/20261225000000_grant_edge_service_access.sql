-- Hosted projects do not necessarily grant the service role privileges on new tables.
-- Limit direct access to the tables used by the API. Business mutations use the
-- server-only RPCs granted in the preceding migrations.
grant usage on schema public to service_role;
grant select on table
  public.profiles,
  public.staff_members,
  public.cities,
  public.localities,
  public.listings,
  public.listing_media,
  public.enquiries,
  public.enquiry_replies
to service_role;
grant insert on table public.audit_events to service_role;
