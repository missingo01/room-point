-- Function privileges inherited through PUBLIC survive a revoke from individual roles.
revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.create_enquiry(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.reply_to_enquiry(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.close_enquiry(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.create_listing_report(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.run_retention_jobs() from public, anon, authenticated;
