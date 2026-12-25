# Room Point Phase 1 Stage 1.2 environment contract

Stage 1.2 is complete for the demo release. Real login and public signup remain disabled in staging and production. Google sign-in is deferred until final launch. The [Stage 1.1 handoff](ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md) records hosted provisioning, service isolation, and backup evidence.

## Frontend build variables

Use the root [public template](../.env.example) for local Next.js configuration. Use a gitignored `.env.local` or set the values in the build process. Next.js can inline `NEXT_PUBLIC_*` values into the static export. Changing one of those values requires a rebuild. [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)

| Variable | Contract | Local demo | GitHub Pages demo |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public application URL, including the Pages path when applicable. Reserved for links that need an absolute URL. | `http://localhost:3000` | `https://missingo01.github.io/room-point` |
| `NEXT_PUBLIC_BASE_PATH` | Browser asset and navigation prefix. Keep it aligned with the Next.js static export's base path. | Empty | `/room-point` |
| `NEXT_PUBLIC_API_BASE_URL` | External Room Point Edge API base. Ends with `/functions/v1/api`. The client appends `/v1/…`. | Empty | Empty |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project gateway URL matching the API base. | Empty | Empty |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key issued by that same project. | Empty | Empty |
| `NEXT_PUBLIC_BACKEND_MODE` | `mock`, `staging`, or `production`. Missing or unsupported values select mock. Hosted API modes require the preceding three backend fields and leave sign-in disabled. | `mock` | `mock` |

For a separate API-mode build, take the gateway, API base, and publishable key from the same environment. Staging uses `https://ggoqxphkqmivoikxolgt.supabase.co` with browser origin `http://localhost:3001`. Production uses `https://xlixjbcuvlpkdjdysqaw.supabase.co` with browser origin `https://missingo01.github.io`. The disposable local gateway is `http://127.0.0.1:54321`. The Pages build command pins mock mode and clears the three backend fields even when the calling shell has real-mode variables.

## Backend runtime and operator configuration

For local Edge Functions, use the [backend template](../supabase/functions/.env.example) and a gitignored `supabase/functions/.env`. For deployed functions, use the matching project's Edge Function secrets and provider-injected variables. Keep migration credentials with the operator or protected deployment job. The Pages workflows receive public configuration only. [Supabase Edge Function variables](https://supabase.com/docs/guides/functions/secrets)

| Purpose | Configuration | Consumer and location |
|---|---|---|
| Database connection | Supabase project connection. Supabase injects `SUPABASE_DB_URL` for direct Postgres access. | `api` and `retention` normally use the project's gateway with the server-side client. Direct Postgres access is for approved operator tooling. |
| Service access | Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into the Edge Runtime. | `api` and `retention` use these to create their server-side clients. |
| Private media | The private bucket is `listing-media`. The API defaults to it and also reads the optional `SUPABASE_PRIVATE_PHOTO_BUCKET` override in runtimes where that name can be set. | Storage access uses the same server-side credentials. No separate S3 credentials are configured. Photo limits are set by backend code and migrations. |
| JWT verification | Supabase Auth manages signing and verification. The API passes presented bearer tokens to that project's `auth.getUser(token)` before protected operations. | No custom JWT signing or verification secret is set for Room Point. The two function gateway settings are recorded in `supabase/config.toml`. |
| Migrations and exports | Authenticated Supabase CLI session with an explicit project target. Automation can use `SUPABASE_ACCESS_TOKEN` in a protected job and a database connection or password if the command requires it. | `scripts/deploy-supabase.ps1` and `scripts/export-stage1-database.ps1`. `TEST_DATABASE_URL` is reserved for disposable database tests. |
| Browser origin | `CORS_ALLOWED_ORIGINS`, given as comma-separated origins. | Stored per Edge project. Staging uses `http://localhost:3001`. Production uses `https://missingo01.github.io`. Local defaults are listed in the backend template. |
| Retention invocation | `RETENTION_CRON_SECRET`, an independent secret per hosted project. | Supabase Edge secrets and protected operator storage. The function requires it on its POST request. |
| Email | No Room Point SMTP or email API credentials are configured. | Public signup and email sign-in are disabled. Any future approved sender credentials belong to the project Auth settings or the sending service's secret store. |
| Rate limits | The API calls PostgreSQL `consume_rate_limit` with its existing server-side client. | No separate cache or backing-store credentials are configured. |
| Structured logs | Supabase captures Edge Function console logs per project. The hosted runtime supplies `SB_REGION`, `SB_EXECUTION_ID`, and `DENO_DEPLOYMENT_ID` as provider context. The API logs caught errors under `room-point-api` with an error and path and returns a request ID in its response envelope. | Inspect the matching Supabase project logs or local Edge Runtime container. No separate sink, API key, or log-level environment variable is configured. |

## CI and artifact checks

`npm run build:pages` calls `scripts/build-pages.mjs`, which runs Next.js with the demo settings above and writes the static export to `out/`. `npm run check:pages-env` scans the export, including JavaScript, HTML, and static navigation payloads. A missing or incomplete export, a known backend-only variable name, or a recognized credential format produces a nonzero exit code. Diagnostics report the file and a name or type without printing credential values. Coverage is limited to the tracked names and recognized formats.

The [Room Point CI workflow](../.github/workflows/ci.yml) runs the check after its static build. The [Pages deployment workflow](../.github/workflows/deploy-pages.yml) rebuilds the successful CI commit, verifies expected static routes, and runs the same check before uploading the artifact. Both steps fail the job on a nonzero result.

```sh
npm run build:pages
npm run check:pages-env
```

## Acceptance evidence — 25 December 2026

| Requirement | Verified result |
|---|---|
| Build uses the approved demo contract | Static export passed with all 10 required route files. A repeat build inherited a production mode and synthetic project URL and key from the shell. The build command overrode them and neither synthetic values nor real hosted project refs appeared in the export. |
| Pages artifact excludes backend-only configuration | `npm run check:pages-env` passed across 291 exported files. |
| CI rejects backend-only names in client output | Local negative tests returned exit code 1 for private variable names in JavaScript, HTML, and a navigation payload. Synthetic Supabase secret keys, personal access tokens, service-role JWTs, and Postgres connection URIs were rejected without logging the values. Missing and incomplete exports also failed. |
| Deployment blocks upload on a failed scan | Both workflow definitions were parsed and verified to run the blocking check after the static build. The deployment check occurs before artifact upload. Verification used the local working tree. No GitHub Actions run or Pages deployment was triggered from it. |
| Real login stays disabled | Read-only hosted probes returned HTTP `200` for Auth and the Room Point API in both projects. Both reported public signup, email and Google disabled, rejected an anonymous protected request, and allowed only the configured browser origin in the CORS probes. |

Repository verification also passed lint, TypeScript checking, and the Stage 1.1 environment configuration check.

The [Stage 1.3 handoff](ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md) describes the separate module graph verification added to the Pages build.
