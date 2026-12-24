# Room Point Phase 1 — Stage 1.1 Environment Matrix

**Status:** Environment foundation complete; hosted application deployment and provider-specific credential injection are separate Stage 1 execution gates.
**Verified:** 24 December 2026
**Rule:** Never commit database passwords, service-role keys, OAuth client secrets, function secrets, signed URLs, or real user data.

## Acceptance matrix

| Environment | Isolation | Database/Auth/Storage | API URL | OAuth redirect target | Logs | Backups | Test data |
|---|---|---|---|---|---|---|---|
| Local | Dedicated Supabase CLI project `room-point` running in Docker | Local PostgreSQL, local Auth, local private `listing-media` bucket | `http://127.0.0.1:54321/functions/v1/api` | `http://localhost:3000/auth/callback` and `http://localhost:3000/reset-password` plus `127.0.0.1` equivalents in `supabase/config.toml` | Local Supabase containers, Studio, and Mailpit | Disposable local database dump before destructive local resets | `supabase/seed.sql` synthetic Meerut/IIMT-area localities |
| Staging | Separate Supabase project `ggoqxphkqmivoikxolgt` in Roommx Free organization | Separate Mumbai PostgreSQL/Auth/Storage project; intended private bucket `listing-media` | `https://ggoqxphkqmivoikxolgt.supabase.co/functions/v1/api` | Pages origin `https://missingo01.github.io/room-point` with `/auth/callback` and `/reset-password` targets | Supabase project Logs/Observability for staging | Manual encrypted export before migrations; no Free automatic backup baseline | Synthetic seed only; never import production records |
| Production | Separate Supabase project `xlixjbcuvlpkdjdysqaw` in Roommx Free organization | Separate Mumbai PostgreSQL/Auth/Storage project; intended private bucket `listing-media` | `https://xlixjbcuvlpkdjdysqaw.supabase.co/functions/v1/api` | Pages origin `https://missingo01.github.io/room-point` with `/auth/callback` and `/reset-password` targets | Supabase project Logs/Observability for production | Manual encrypted export before migrations; no Free automatic backup baseline | No synthetic seed beyond approved locality/bootstrap data; no staging copy |

## Provisioning evidence

- Local Docker services are running for PostgreSQL, Auth, REST, Storage, Edge Runtime, Studio, Mailpit, Realtime, Kong, and analytics.
- Local migration `20261223000000_room_point_initial_schema.sql` applies successfully after the Storage `owner_id` text/UUID policy correction.
- Local verification returned 13 public tables, 1 synthetic city, 4 synthetic localities, and private bucket `listing-media:false`.
- Staging is healthy on Free/Nano/Mumbai (`ap-south-1`) with project URL `https://ggoqxphkqmivoikxolgt.supabase.co`.
- Production is healthy on Free/Nano/Mumbai (`ap-south-1`) with project URL `https://xlixjbcuvlpkdjdysqaw.supabase.co`.
- Each hosted project has its own database, Auth tenant, Storage namespace, project URL, project-scoped default function secrets, logs, and operational controls.
- The hosted dashboards currently show no remote migration, no deployed Edge Function, and no backup. That is intentional evidence for the next deployment stage, not a claim that those services are already live.

## Public configuration by environment

The following values are safe to inject through the frontend hosting environment, but actual publishable keys remain outside Git:

```text
# local
NEXT_PUBLIC_BACKEND_MODE=mock|staging
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:54321/functions/v1/api
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321

# staging
NEXT_PUBLIC_BACKEND_MODE=staging
NEXT_PUBLIC_API_BASE_URL=https://ggoqxphkqmivoikxolgt.supabase.co/functions/v1/api
NEXT_PUBLIC_SUPABASE_URL=https://ggoqxphkqmivoikxolgt.supabase.co

# production
NEXT_PUBLIC_BACKEND_MODE=production
NEXT_PUBLIC_API_BASE_URL=https://xlixjbcuvlpkdjdysqaw.supabase.co/functions/v1/api
NEXT_PUBLIC_SUPABASE_URL=https://xlixjbcuvlpkdjdysqaw.supabase.co
```

## Protected configuration by environment

These values are environment-specific and must be stored only in protected Supabase/CI secret storage:

- Publishable Supabase key for the matching project.
- `SUPABASE_SERVICE_ROLE_KEY` or the current project secret-key equivalent for the matching project.
- `SUPABASE_DB_URL` for protected migration jobs only.
- `SUPABASE_PRIVATE_PHOTO_BUCKET=listing-media`.
- `CORS_ALLOWED_ORIGINS=https://missingo01.github.io` plus explicitly approved local/staging origins when testing.
- A unique `RETENTION_CRON_SECRET` per deployed environment.
- OAuth client secrets, if Google OAuth is enabled.

The Supabase platform supplies project-scoped defaults such as `SUPABASE_URL`, database URL, publishable/secret key dictionaries, JWKS, region, and execution ID. The repository never copies those values into `.env.example` or source files.

## Isolation rules

1. Local uses only synthetic fixtures and disposable local credentials.
2. Staging and production never share database URLs, Auth projects, Storage objects, API URLs, OAuth client secrets, logs, or backup artifacts.
3. Staging may use the same public Pages origin, but it has its own Supabase Auth redirect allowlist and project settings.
4. Production data must never be copied into local or staging. Staging test accounts and listings are synthetic.
5. A missing real-mode public variable fails clearly; it never silently switches a staging/production build to mock writes.

## Stage boundary

Stage 1.1 creates and isolates the three environments. Applying the repository migration, creating the remote bucket through that migration, deploying Edge Functions, setting custom function secrets, enabling Google OAuth, and executing backup/restore rehearsals are subsequent Stage 1 deployment/verification actions. They must not be represented as complete merely because the projects exist.

