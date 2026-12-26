# Room Point Phase 1 — Stage 1.1 environment handoff

**Status** Stage 1.1 is 100% complete for the approved demo-only scope.
**Evidence date** 25 December 2026

The current release is demo-only. The owner will connect Google sign-in when the final release is ready. Public signup, email login, and Google login are disabled in both hosted projects. Auth remains available for service health and protected-route authorization. Production holds no real user records.

## Environments

| Environment | Database, Auth, and Storage | Application API base | Reserved frontend Site URL | Data and logs |
|---|---|---|---|---|
| Local | Docker project `room-point`, PostgreSQL on 54322, private `listing-media` | `http://127.0.0.1:54321/functions/v1/api` | `http://localhost:3000` | Synthetic fixtures. Inspect logs through the project containers. |
| Staging | Supabase Free project `ggoqxphkqmivoikxolgt`, Mumbai | `https://ggoqxphkqmivoikxolgt.supabase.co/functions/v1/api` | `http://localhost:3001` | One synthetic owner and two draft listings. Separate project logs and private `listing-media`. |
| Production | Supabase Free project `xlixjbcuvlpkdjdysqaw`, Mumbai | `https://xlixjbcuvlpkdjdysqaw.supabase.co/functions/v1/api` | `https://missingo01.github.io/room-point` | Bootstrap localities only. Zero Auth users, listings, or Storage objects at database verification. Separate project logs and private `listing-media`. |

Both hosted Site URLs have exactly the callback and recovery paths on their configured frontend. Staging CORS allows `http://localhost:3001`. Production CORS allows `https://missingo01.github.io`. The Pages workflow retains mock mode and verifies that both reserved Auth paths have static export files.

## Database and fixture evidence

- Docker Desktop's Linux engine was restarted. The existing local Edge Runtime container needed a separate start after the CLI brought back the rest of the stack. Local Auth and Room Point API health both returned HTTP `200`.
- Migration versions `20261223000000`, `20261224000000`, and `20261225000000` were verified locally and in both hosted projects. Each hosted database has 13 RLS-enabled application tables, a private 5 MiB media bucket, and zero browser-role execute grants for the six server-only RPCs. The Edge service role has the required listings read grant.
- Staging exposed a difference from local defaults. Its Edge Function service role initially lacked read grants and public listings returned `500`. The third migration grants the table reads used by the API and audit insert. Staging public browse returned an empty list after the fix.
- The hosted staging rehearsal inserted `stage1-synthetic-pg` and `stage1-synthetic-shop` as drafts. Changing only the reserved PG rent to ₹1 and rerunning the fixture script restored ₹5,000 for the PG and ₹8,500 for the shop. Both draft rows were present. Production received no fixture import.
- A full database rebuild was rehearsed earlier on a disposable local stack at port 55322. The hosted rehearsal exercised the scoped fixture reset.

To repeat the scoped staging reset, run the following from the repository root. The SQL checks the synthetic owner and reserved slugs and applies the seed changes in one statement.

```powershell
pwsh -NoProfile -File scripts/restore-stage1-fixtures.ps1 -Environment staging
```

## Credential isolation and functions

- The two publishable keys are distinct and were read for verification from their own Supabase projects. They remain outside Git. A protected deployment may inject the matching browser-safe key together with its API and project URLs. Pages currently stays in mock mode.
- Hosted CORS and retention secret digests were verified independently. Each retention secret has a Windows-user-encrypted operator copy outside Git. Supabase injects each project's service-role credentials into its own functions.
- Both hosted projects list `api` and `retention` as `ACTIVE`, version 1. The `api` handler validates user tokens on protected routes. The `retention` handler requires a project-specific secret on `POST` before invoking the restricted RPC. Both projects returned `404` without the retention secret and `200` with it.
- GitHub's `production` environment allows only `main`, requires the repository owner's review, and disallows administrative bypass. The owner is the configured reviewer and can review their own deployment. The recheck found zero repository-wide and production-environment secrets. Roommx lists only its owner. Supabase Free does not provide project-scoped dashboard roles, so future development access needs a separate boundary. [Supabase access control](https://supabase.com/docs/guides/platform/access-control) · [GitHub deployment protection](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

## Encrypted hosted backups

The operator exported roles, schema, and data before migration and again after deployment and the staging fixture rehearsal. Each file was encrypted to the Windows account before writing, then decrypted to verify a byte-for-byte SHA-256 match. Files are outside the repository under `%LOCALAPPDATA%/RoomPoint/backups/`.

| Environment | Snapshot | Project and UTC path | Encrypted schema SHA-256 |
|---|---|---|---|
| Staging | Before migration | `staging/ggoqxphkqmivoikxolgt/20261225T060635135Z` | `AC0481015FD1BAFA3F044323BDC650331F23F689E394A3DD1F36FE6A0822FE29` |
| Production | Before migration | `production/xlixjbcuvlpkdjdysqaw/20261225T060636888Z` | `EFB032F7FA63DDD8C0BA536B856DF3AACD3483E9DED8A553CA22A71620B2C765` |
| Staging | Deployed baseline | `staging/ggoqxphkqmivoikxolgt/20261225T061847425Z` | `1E73AF2B7455DFBC630635864B5C91ECCD3B4FDD60CF5F784894A84518F9D1C8` |
| Production | Deployed baseline | `production/xlixjbcuvlpkdjdysqaw/20261225T061847329Z` | `D58408FB6BF96D62B0A6447689E815B5DB9CE997442F26CC1485C769F2394902` |

Each snapshot contains `roles.sql.dpapi`, `schema.sql.dpapi`, and `data.sql.dpapi`. An independent in-memory check found the deployed listings schema in both baseline exports and the two synthetic listings only in staging. The database export does not contain object bytes. Both projects held zero Storage objects. The local encrypted snapshot from 24 December is recorded separately in `backups/local`.

Repeat the export with the explicit environment. The command emits each encrypted file's checksum and records successful decryption. These exports are Windows-account-bound. Arrange portable encrypted off-site copies and a full database restore rehearsal before real-user onboarding. [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups)

```powershell
pwsh -NoProfile -File scripts/export-stage1-database.ps1 -Environment staging
pwsh -NoProfile -File scripts/export-stage1-database.ps1 -Environment production
```

## Live verification

| Probe | Local | Staging | Production |
|---|---|---|---|
| Auth gateway health | `200` | `200` | `200` |
| Room Point API health and service identifier | `200` | `200` | `200` |
| Public listings | — | `200`, empty list | `200`, empty list |
| Protected enquiries without a user session | — | `401` | `401` |
| CORS | — | Approved staging origin accepted | Approved Pages origin accepted |
| Hosted signup, email, and Google login | — | Disabled | Disabled |
| Retention without / with the project secret | — | `404` / `200` | `404` / `200` |

The hosted CORS checks also confirmed that an unrelated origin receives no access-control allowance.

Use `scripts/verify-stage1-environments.ps1 -Mode hosted` with the matching browser-safe publishable keys set as `ROOM_POINT_STAGING_HEALTH_KEY` and `ROOM_POINT_PRODUCTION_HEALTH_KEY` for that process. The verifier requires live Auth and API health, disabled hosted sign-in, empty public browse, denial on a protected route, and the environment's CORS behavior. Use `configure-stage1-retention.ps1 -Environment staging -SmokeTest` for the retention credential and invocation check. Run the production retention check only against its own project.

Real login, production onboarding, and real user data remain disabled. Google integration and any activation of real frontend account flows belong to the final launch.

The [Stage 1.2 handoff](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) records the frontend and Edge Function variable contracts and the Pages artifact checks.

The [protected Storage migration release](ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#protected-storage-migration-release--2526-december-2026-utc) advanced both hosted ledgers to `20261225181556` after staging verification and explicit production approval.
