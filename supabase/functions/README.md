# Room Point Edge Functions

The `api` function is the external HTTPS API. The `retention` function is a protected scheduled job that invokes `public.run_retention_jobs()`.

Deploy after applying the migration:

```powershell
npx supabase functions deploy api --project-ref <project-ref>
npx supabase functions deploy retention --project-ref <project-ref>
npx supabase secrets set CORS_ALLOWED_ORIGINS=... SUPABASE_PRIVATE_PHOTO_BUCKET=listing-media RETENTION_CRON_SECRET=... --project-ref <project-ref>
```

The service-role key is injected by Supabase into Edge Functions and is never placed in the browser or repository. Configure the scheduler to call `retention` with `POST` and `x-retention-secret` at least daily. The job is retryable and only removes records past the documented retention windows.

