# Full-stack operations and release runbook

Operator: repository owner `missingo01`. Review this assignment and the private support channel before onboarding. Google login is outside the current scope. Public signup and uploads remain closed until SMTP and final launch controls are accepted.

## Availability and incident triage

For scheduled work, inspect both `cron.job_run_details` and its `net._http_response` HTTP status/timeout/error flags. A cron success only proves enqueueing. Staging request 439 timed out at the installed 5000 ms default after the application rollout, despite a direct authenticated worker 200. Forward migration `20261231190000` sets an explicit 60000 ms deadline; hosted acceptance of that correction is still pending. Require a real scheduled HTTP 200 after rollout, including the deletion-worker result. Keep the fifteen-minute schedule and existing leases; never infer worker completion from a queue ID.

Do not print pg_net queue headers, Vault plaintext or full response bodies during diagnosis. Its provider-owned internal ACLs are separate from the public API surface: `net` must stay excluded from the Data API and browser roles must remain NOLOGIN. The direct regression expects 406/PGRST106 for `Accept-Profile: net`; both hosted projects passed this probe without reading a queue body. Keep provider extension objects intact. See [provider networking permissions and request semantics](https://supabase.com/docs/guides/database/extensions/pg_net).

`Backend availability monitoring` runs two credential-free probes per environment every thirty minutes: API liveness and a public database-backed listing read. A failed probe fails the workflow; configure the operator's GitHub Actions failure notifications. Run `node scripts/monitor-backend.mjs` for the same check. Liveness alone does not prove Auth, Storage or private workflows work. Review the redacted `api.request` structured events by correlation ID, status, route group and elapsed time in Supabase logs. Never collect bearer headers, signed URLs, IPs, passwords or message bodies in incident notes.

- **API outage:** compare the exact deployed source and migration ledger with the release record. Inspect redacted error counts/latency. Leave unavailable states visible. Do not switch production to mock data.
- **Database outage:** keep writes closed, check provider health/quota/project pause and the latest verified export. Restore only to a disposable recovery target first. A production restore requires a separate incident decision.
- **Auth or SMTP outage:** keep public onboarding closed and recovery messages neutral. Check provider settings, exact redirects and sender delivery. Do not turn off confirmation or introduce demo login as a workaround.
- **Storage outage:** close `media_capacity.uploads_enabled` through the protected operator path. Preserve upload tickets, leases and retry keys. Do not make a bucket public. Inspect processor and scheduled cleanup health before reopening.
- **Takedown/abuse:** active staff uses the versioned moderation hide/report-resolution actions. Hiding, report resolution and owner suspension are separate audited operations. Staff must not decide their own listing/report.

## Credentials, accounts and staff

Revoke a leaked provider credential at the provider, replace only the affected protected GitHub environment secret, inspect related audit/CI runs and verify the replacement on staging. Never paste credentials into chat, tickets or logs. Membership grants/revocations use the existing protected `Manage staff memberships` workflow and a real confirmed Auth UUID; public registration cannot grant staff roles. Recheck staff access at release and monthly. Revoke access promptly when responsibilities end. Admin UI can suspend/reactivate nonstaff owners with a reason and concurrency token, but cannot grant roles or suspend itself.

Self-service account deletion is available at `/account` in enabled API builds. Password reauthentication and a recent verified password AMR are required. The actor-bound transaction checks the current profile version, rejects active staff, anonymizes/disables the profile, withdraws owned publications, closes open conversations, revokes refresh sessions and records a body-free audit event. Retained immutable history follows the existing retention policy; opaque retained-subject IDs preserve foreign keys after identity deletion. Staff must first be revoked through the protected process.

The existing fifteen-minute retention dispatcher leases up to three account jobs. It bans access through the supported Auth Admin API, and after thirty days deletes the Auth identity only if no protected hold exists. Completion is acknowledged only after the provider confirms the identity is absent. Failed jobs expire their lease and retry; they are never falsely acknowledged. Inspect aggregate retry counts, the private queue, provider audit logs and the request's hold reference through a trusted operator session. Setting or lifting a hold requires a documented operator decision; there is no public hold endpoint. Deletion receipts expire after twenty-four months. Private support and policy approval remain launch controls; do not promise that retained message/audit evidence was erased immediately.

## Backups and actual recovery

Before every hosted migration, create an isolated encrypted export with `scripts/export-stage1-database.ps1`; independently decrypt/hash/inspect it in memory. This existing Windows DPAPI format is account-bound and is not off-site recovery.

For portable exports, prepare the pinned official age tool with `scripts/operations/prepare-age.ps1`. Set an operator-owned **public** recipient in `ROOM_POINT_BACKUP_AGE_RECIPIENT` and an absolute directory outside Git in `ROOM_POINT_BACKUP_DIRECTORY`, then run `node scripts/operations/export-portable-backup.mjs staging` (or the separately approved production target). SQL is streamed directly into standard age encryption. Private object paths are in an encrypted inventory; objects require a protected operator Storage backup key when present. No plaintext SQL/object file or private key is written. Partial exports without a completed manifest are not valid backups.

Keep the decrypting identity under separate protected custody and a tested offline/off-site copy. A public recipient without recoverable private identity is not a recovery strategy. Neither production key custody nor an off-site destination is configured by this code change. Daily automation must not be called operational until its credentials, destination, rotation and successful restore are independently demonstrated.

The synthetic recovery rehearsal uses the disposable Auth harness and `scripts/operations/restore-rehearsal.mjs`. It encrypts/decrypts with standard age, restores schema/ACLs and all public/private/Auth/Storage data into a newly created empty local database using the local provider restore role, compares every table digest, ledger, function/owner/search path, RLS predicate and effective table/column grant. It exports every object in that generated local project, physically removes the complete synthetic object set, then restores/downloads/hash-checks every object, including normalized listing photos. The synthetic fixture is capped at 64 MiB in memory. It does not restore over a hosted database. Provider roles/extension binaries and provider-level secrets are separate infrastructure. Repeat after schema or storage-policy changes and before pilot release.

## Deployment and rollback

Start from green CI. Deploy the immutable tested source through `deploy-backend.yml`, staging first, and record migration/Edge versions, closed gates, backup hashes and private/public smoke checks. Production stays behind the required owner approval. Publish a Pages artifact only after backend compatibility and static boundary/browser checks pass. The build must explicitly select the isolated API project and never silently fall back to mock data. Keep signup/upload gates closed while SMTP or launch decisions are pending.

For a bad Pages deployment, redeploy the previous tested static artifact/commit through the Pages gate. For backend failures, prefer a forward fix or closed feature flag. Do not reverse destructive migrations or overwrite history. Preserve API compatibility for the previous Pages build. A failed check is a stop condition, never a reason to bypass CI.

## Current verification limits

The Stage 7.1 protected staging release and four public hosted probes are verified. Full-stack browser, migration and recovery results belong in the completion handoff/evidence with their actual test date. Public SMTP, private support, durable off-site backup custody, operator approval of privacy/terms and final onboarding approval remain operator launch controls. This document is an operational runbook, not a legal-compliance certification.
