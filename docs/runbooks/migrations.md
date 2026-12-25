# Database migrations

## Add a migration

Place SQL in `supabase/migrations/YYYYMMDDHHMMSS_description.sql`. Choose a UTC timestamp later than the latest migration and use a distinct version. Treat applied migrations as immutable. Correct deployed SQL by appending a new migration. Both staging and production already apply the three baseline versions recorded in the Stage 1.1 handoff.

Review the queries and invariants a schema change serves. The baseline indexes cover public listing lookup, owner lists, review and report queues, enquiry inboxes, approved media, and audit history. Partial unique indexes protect active enquiry and report records. Foreign keys protect ownership and referential integrity, and a unique constraint limits each enquiry to one reply.

For a breaking change, add backward-compatible schema first, backfill in a separate approved operation, and switch callers before removing old fields. A change that deletes data or narrows existing values requires a reviewed migration plan, a verified backup, and a staging rehearsal before production. Keep provider role grants, RLS, and indexes with the schema change they protect.

## Rehearse locally

Run this from the repository root with PowerShell 7.4+, Docker, and Node/npm. The script uses Supabase CLI 3.8.0 and the Postgres major version in `supabase/config.toml`. [Supabase CLI setup action](https://github.com/supabase/setup-cli)

```powershell
pwsh -NoProfile -File scripts/verify-migrations.ps1
pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef origin/main -HistoryOnly
```

The full command allocates a unique project for each scenario, gives it a temporary workspace and local ports, and destroys that disposable instance at the end. It needs no hosted credentials. The upgrade starts at the previous migration filename and also tests an older version from the comparison ref when it differs. Supply `-BaseRef` to match the release or pull request under review. The output lists the applied versions for each scenario.

## Release and recover

1. Review the CI migration output and confirm the target and version history. Back up staging, deploy to staging using the explicit project reference, and verify service and data checks before repeating the approved production rollout.
2. Dispatch **Deploy Supabase backend** from `main`, select the environment, and enable **Apply migrations and deploy** when ready. The approved workflow supplies the matching `-Environment` and `-ProjectRef` to `scripts/deploy-supabase.ps1`. It pushes migrations before deploying Edge Functions.
3. If a rollout fails, pause deployment and inspect the database and its applied migration history. Fix an unapplied change before release if it has never been merged or applied elsewhere. For an applied version, use a reviewed forward migration. Application rollback is safe only while the database change remains compatible with the previous application.
4. Preserve the browser-role RPC revocations when recovering schema or permissions. For a service-role regression, restore only the required grants in a new migration. If data was lost, rehearse recovery from a verified backup in an isolated database, then follow the approved recovery plan.

See the [Stage 1.4 handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_4_MIGRATIONS.md) for verification evidence.
