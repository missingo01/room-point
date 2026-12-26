# Room Point Edge Functions

The `api` function is the external HTTPS API. The `retention` function accepts a protected `POST` and invokes `public.run_retention_jobs()`.

Release from the protected **Deploy Supabase backend** workflow after verifying the encrypted database export and staging checks. The workflow runs CI and invokes the deployment script for the selected project.

```powershell
pwsh -NoProfile -File scripts/configure-stage1-retention.ps1 -Environment staging -SmokeTest
```

Supabase injects the server-side service-role key. The API verifies bearer tokens on protected routes. Retention requires a separate secret per project in the `x-retention-secret` header. Schedule it with the matching project secret before enabling real-user onboarding. The job is retryable and only removes records past the documented retention windows.

The Stage 2.3 API reads canonical profile account type/status and live `staff_memberships`. Deploy it with migration `20261226042054`. Operator grant/revoke functions are in an unexposed private schema and the Edge service role cannot provision staff. See the [operator runbook](../../docs/runbooks/staff-memberships.md). Public login remains disabled; the new release is currently a locally verified baseline.

