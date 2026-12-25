# Supabase workspace

Contains versioned PostgreSQL migrations, synthetic seed data, local configuration, Edge Function source, and database policy tests.

Staging and production have separate Supabase projects and deployed baseline migrations. Use the [migration runbook](../docs/runbooks/migrations.md) for fresh and upgrade verification. The [Stage 1.2 contract](../instructions/ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) identifies the public settings and protected credentials for each environment.

For a fresh local stack, run `pwsh -NoProfile -File scripts/start-local-supabase.ps1` from the repository root. It prepares the locked initial migration for the current Storage column type in a temporary workspace, then starts Supabase against the repository. CI can use `-DatabaseOnly` for policy tests.
