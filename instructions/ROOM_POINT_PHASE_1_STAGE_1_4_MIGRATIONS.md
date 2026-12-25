# Room Point Phase 1 Stage 1.4 migration verification

Stage 1.4 is complete for the demo release. The existing migration files were preserved. All database writes in this stage ran in disposable local Supabase instances. Staging and production sign-in and public signup remain disabled.

## Migration sequence

| Version | Purpose |
|---|---|
| `20261223000000` | Creates the application schema, Auth trigger, private bucket, indexes, constraints, and row-level policies. |
| `20261224000000` | Restricts six privileged RPCs to server-side use. |
| `20261225000000` | Adds the explicit service-role table grants needed by the Edge API. |

The migration verifier checks timestamped filenames and rejects duplicate versions, added versions older than the comparison base, and changes to existing migrations in that base. GitHub CI supplies the pull request's base commit or the previous push commit. Use the [migration runbook](../docs/runbooks/migrations.md) for adding migrations, rollout, and forward fixes.

## Rehearsal evidence — 25 December 2026

The verifier used Supabase CLI `3.8.0` and PostgreSQL `17.12`. Each scenario bootstrapped a new database with provider Auth and Storage schemas and verified that the Room Point tables and migration ledger were absent before applying the application's SQL.

| Scenario | Applied versions and result |
|---|---|
| Fresh database | Applied `20261223000000`, `20261224000000`, and `20261225000000` in order without a seed script. |
| Previous version to latest | Applied through `20261224000000`, loaded the synthetic owner and two draft listings, and applied only `20261225000000`. The owner, PG, and shop data survived unchanged. |
| Earlier committed baseline to latest | Started at `20261223000000`, loaded the same fixture, and advanced through `20261224000000` and `20261225000000`. The fixture survived unchanged. |
| Repeat upgrade | The CLI reported zero migrations pending after each upgrade. The migration history and fixture snapshot still matched. |
| Schema checks | Verified 13 RLS-enabled application tables, the private 5 MiB media bucket, 12 required indexes, owner and reply constraints, six server-only RPC boundaries, and service-role access needed by the API. The upgrade cases verified the latest migration restored the listings read grant when it was absent at the baseline. |
| History checks | A disposable Git repository accepted an appended migration and rejected a duplicate version, a backdated migration, a deletion, and an edit already committed on the candidate branch. |
| Hosted Auth | Read-only probes returned HTTP `200` for Auth and the Room Point API in both environments. Both reported public signup, email sign-in, and Google sign-in disabled and denied anonymous access to the protected route. |

The [CI migration job](../.github/workflows/ci.yml) installs the tested CLI version, uses full Git history, and prints the applied migration versions directly from PostgreSQL. Its workflow definition was checked locally, and its verifier passed with the `origin/main` commit as the pull-request comparison base. A final Docker check found zero disposable migration database containers and confirmed the normal local database was healthy. The changes remain in the working tree.

```powershell
pwsh -NoProfile -File scripts/verify-migrations.ps1
```

The [migration history follow-up](ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#migration-integrity-and-lint-follow-up) records the restoration of the locked initial file, the fourth migration, and strict application lint.
